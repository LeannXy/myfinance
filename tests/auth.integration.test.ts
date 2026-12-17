import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";

const enabled = process.env.AUTH_INTEGRATION === "1";
const integrationDescribe = enabled ? describe : describe.skip;
const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const mailpitURL = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";
const email = `otw-${randomUUID()}@example.test`;
const password = "test-password-123";

type AuthModules = {
  auth: (typeof import("@/lib/auth"))["auth"];
  prisma: (typeof import("@/lib/db/prisma"))["prisma"];
};

let modules: AuthModules | undefined;
let createdUserId: string | undefined;

async function postAuth(path: string, body: Record<string, string>) {
  if (!modules) {
    throw new Error("Auth integration test modules are not initialized.");
  }

  return modules.auth.handler(
    new Request(`${baseURL}/api/auth/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: baseURL,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function waitForOtp(recipient: string) {
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    try {
      const listResponse = await fetch(`${mailpitURL}/api/v1/messages`);
      if (!listResponse.ok) {
        throw new Error(`Mailpit returned ${listResponse.status}.`);
      }

      const list = (await listResponse.json()) as {
        messages?: Array<{ ID: string; To?: unknown }>;
      };

      for (const message of list.messages ?? []) {
        if (!JSON.stringify(message.To ?? "").includes(recipient)) {
          continue;
        }

        const messageResponse = await fetch(
          `${mailpitURL}/api/v1/message/${encodeURIComponent(message.ID)}`,
        );
        if (!messageResponse.ok) {
          continue;
        }

        const details = (await messageResponse.json()) as {
          Text?: string;
          HTML?: string;
        };
        const otp = `${details.Text ?? ""} ${details.HTML ?? ""}`.match(
          /(?:^|\D)(\d{6})(?:\D|$)/,
        )?.[1];

        if (otp) {
          return otp;
        }
      }
    } catch (error) {
      if (Date.now() >= deadline) {
        throw error;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error("No verification OTP email arrived in Mailpit.");
}

integrationDescribe("database-backed authentication", () => {
  it("requires email verification before signing in and provisions a personal workspace", async () => {
    process.env.DATABASE_URL ??=
      "postgresql://otw_test:otw_test@localhost:5432/otw_test?schema=public";
    process.env.BETTER_AUTH_SECRET ??=
      "integration-test-secret-with-at-least-32-characters";
    process.env.BETTER_AUTH_URL = baseURL;
    process.env.SMTP_HOST ??= "127.0.0.1";
    process.env.SMTP_PORT ??= "1025";
    process.env.SMTP_FROM ??= "OTW <noreply@otw.local>";

    modules = {
      auth: (await import("@/lib/auth")).auth,
      prisma: (await import("@/lib/db/prisma")).prisma,
    };

    const signUpResponse = await postAuth("sign-up/email", {
      name: "Integration Test",
      email,
      password,
    });
    expect(signUpResponse.ok).toBe(true);

    const user = await modules.prisma.user.findUnique({
      where: { email },
      include: { workspaceMemberships: true },
    });
    createdUserId = user?.id;

    expect(user).not.toBeNull();
    expect(user?.emailVerified).toBe(false);
    expect(user?.workspaceMemberships).toHaveLength(1);
    expect(user?.workspaceMemberships[0].role).toBe("OWNER");
    expect(
      await modules.prisma.session.count({ where: { userId: user!.id } }),
    ).toBe(0);

    const otp = await waitForOtp(email);
    const verifyResponse = await postAuth("email-otp/verify-email", {
      email,
      otp,
    });
    expect(verifyResponse.ok).toBe(true);
    expect(
      (await modules.prisma.user.findUnique({ where: { email } }))
        ?.emailVerified,
    ).toBe(true);

    const loginResponse = await postAuth("sign-in/email", {
      email,
      password,
    });
    expect(loginResponse.ok).toBe(true);

    const sessionCount = await modules.prisma.session.count({
      where: { userId: user!.id },
    });
    expect(sessionCount).toBeGreaterThan(0);

    const account = await modules.prisma.account.findFirst({
      where: { userId: user!.id },
    });
    expect(account?.password).not.toBe(password);
  });

  afterAll(async () => {
    if (modules && createdUserId) {
      await modules.prisma.user.delete({
        where: { id: createdUserId },
      });
    }
    await modules?.prisma.$disconnect();
  });
});
