import {
  canAccessPlatformAdmin,
  getActiveAccount,
  getPlatformSettings,
  hasTrustedOrigin,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

const settingKeys = [
  "requireTwoFactor",
  "autoLockSession",
  "failedLoginAlerts",
  "maintenanceMode",
] as const;

export async function GET(request: Request) {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!canAccessPlatformAdmin(account)) {
    return Response.json({ error: "Administrator access required." }, { status: 403 });
  }

  const settings = await getPlatformSettings();
  return Response.json({
    settings: Object.fromEntries(
      settingKeys.map((key) => [key, settings[key]]),
    ),
  });
}

export async function PATCH(request: Request) {
  if (!hasTrustedOrigin(request)) {
    return Response.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!canAccessPlatformAdmin(account)) {
    return Response.json({ error: "Administrator access required." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return Response.json({ error: "Invalid settings payload." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const requireTwoFactor = body.requireTwoFactor;
  const autoLockSession = body.autoLockSession;
  const failedLoginAlerts = body.failedLoginAlerts;
  const maintenanceMode = body.maintenanceMode;
  if (
    typeof requireTwoFactor !== "boolean" ||
    typeof autoLockSession !== "boolean" ||
    typeof failedLoginAlerts !== "boolean" ||
    typeof maintenanceMode !== "boolean"
  ) {
    return Response.json({ error: "All settings must be boolean values." }, { status: 400 });
  }

  const settings = await prisma.platformSetting.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      requireTwoFactor,
      autoLockSession,
      failedLoginAlerts,
      maintenanceMode,
      updatedBy: account.user.id,
    },
    update: {
      requireTwoFactor,
      autoLockSession,
      failedLoginAlerts,
      maintenanceMode,
      updatedBy: account.user.id,
    },
  });

  return Response.json({
    settings: Object.fromEntries(
      settingKeys.map((key) => [key, settings[key]]),
    ),
  });
}
