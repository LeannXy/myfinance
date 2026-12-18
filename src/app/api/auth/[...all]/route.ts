import { createHmac } from "node:crypto";
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { sendFailedLoginAlert } from "@/lib/auth/email";
import { getPlatformSettings } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

async function getSignInEmail(request: Request) {
  try {
    const body: unknown = await request.clone().json();
    if (
      body &&
      typeof body === "object" &&
      "email" in body &&
      typeof body.email === "string"
    ) {
      return body.email.trim().toLowerCase();
    }
  } catch {
    return null;
  }
  return null;
}

function hashEmail(email: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET must be configured.");
  return createHmac("sha256", secret).update(email).digest("hex");
}

async function recordFailedSignIn(email: string) {
  const settings = await getPlatformSettings();
  if (!settings.failedLoginAlerts) return;

  const adminRecipients = await prisma.user.findMany({
    where: { role: "PLATFORM_ADMIN", deletedAt: null },
    select: { email: true },
  });
  if (adminRecipients.length === 0) return;

  const emailDigest = hashEmail(email);
  const now = new Date();
  const windowStartedAt = new Date(now.getTime() - 15 * 60 * 1000);
  const shouldSendAlert = await prisma.$transaction(async (transaction) => {
    const current = await transaction.failedLoginAttempt.findUnique({
      where: { emailDigest },
    });

    const attempt =
      current && current.windowStartedAt >= windowStartedAt
        ? await transaction.failedLoginAttempt.update({
            where: { emailDigest },
            data: { attempts: { increment: 1 } },
          })
        : await transaction.failedLoginAttempt.upsert({
            where: { emailDigest },
            create: { emailDigest, attempts: 1, windowStartedAt: now },
            update: { attempts: 1, windowStartedAt: now, alertSentAt: null },
          });

    if (attempt.attempts < 3 || attempt.alertSentAt) return false;
    const claimed = await transaction.failedLoginAttempt.updateMany({
      where: { emailDigest, alertSentAt: null, attempts: { gte: 3 } },
      data: { alertSentAt: now },
    });
    return claimed.count === 1;
  });

  if (!shouldSendAlert) return;
  try {
    await sendFailedLoginAlert(adminRecipients.map(({ email: recipient }) => recipient));
  } catch {
    await prisma.failedLoginAttempt.updateMany({
      where: { emailDigest, alertSentAt: now },
      data: { alertSentAt: null },
    });
    console.error(
      JSON.stringify({
        level: "error",
        event: "auth.failed_login_alert_delivery_failed",
      }),
    );
  }
}

export async function POST(request: Request) {
  const response = await handlers.POST(request);
  const pathname = new URL(request.url).pathname;
  if (!pathname.endsWith("/sign-in/email")) return response;

  const email = await getSignInEmail(request);
  if (!email) return response;

  if (response.status === 401) {
    await recordFailedSignIn(email);
  } else if (response.ok) {
    await prisma.failedLoginAttempt.deleteMany({
      where: { emailDigest: hashEmail(email) },
    });
  }

  return response;
}
