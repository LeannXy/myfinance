import "server-only";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

const PLATFORM_SETTING_ID = "global";
const IDLE_SESSION_LIMIT_MS = 15 * 60 * 1000;

export async function getPlatformSettings() {
  return prisma.platformSetting.upsert({
    where: { id: PLATFORM_SETTING_ID },
    create: { id: PLATFORM_SETTING_ID },
    update: {},
  });
}

export async function getActiveAccount(requestHeaders: Headers) {
  const sessionResult = await auth.api.getSession({ headers: requestHeaders });
  if (!sessionResult) return null;

  const [user, settings, storedSession] = await Promise.all([
    prisma.user.findUnique({ where: { id: sessionResult.user.id } }),
    getPlatformSettings(),
    prisma.session.findUnique({
      where: { id: sessionResult.session.id },
      select: { id: true, lastActiveAt: true },
    }),
  ]);

  if (!user || user.deletedAt || !storedSession) return null;

  const now = new Date();
  if (
    settings.autoLockSession &&
    now.getTime() - storedSession.lastActiveAt.getTime() > IDLE_SESSION_LIMIT_MS
  ) {
    await prisma.session.deleteMany({
      where: { id: storedSession.id, userId: user.id },
    });
    return null;
  }

  if (now.getTime() - storedSession.lastActiveAt.getTime() >= 60_000) {
    await prisma.session.updateMany({
      where: { id: storedSession.id, userId: user.id },
      data: { lastActiveAt: now },
    });
  }

  return { user, session: sessionResult.session, settings };
}

export function canAccessPlatformAdmin(
  account: Awaited<ReturnType<typeof getActiveAccount>>,
) {
  return Boolean(
    account &&
      account.user.role === "PLATFORM_ADMIN" &&
      (!account.settings.requireTwoFactor || account.user.twoFactorEnabled),
  );
}

export function isMaintenanceRestricted(
  account: NonNullable<Awaited<ReturnType<typeof getActiveAccount>>>,
) {
  return account.settings.maintenanceMode && account.user.role !== "PLATFORM_ADMIN";
}

export function hasTrustedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const baseURL = process.env.BETTER_AUTH_URL;
  return Boolean(origin && baseURL && origin === new URL(baseURL).origin);
}
