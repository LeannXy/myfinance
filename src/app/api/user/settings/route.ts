import {
  getActiveAccount,
  hasTrustedOrigin,
  isMaintenanceRestricted,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

const currencies = new Set(["IDR", "USD", "SGD"]);
const periodStarts = new Set([1, 25, 28]);

export async function GET(request: Request) {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (isMaintenanceRestricted(account)) {
    return Response.json({ error: "The service is under maintenance." }, { status: 503 });
  }

  const preferences = await prisma.userPreference.upsert({
    where: { userId: account.user.id },
    create: { userId: account.user.id },
    update: {},
  });

  return Response.json({
    user: {
      id: account.user.id,
      name: account.user.name,
      email: account.user.email,
      createdAt: account.user.createdAt,
      twoFactorEnabled: account.user.twoFactorEnabled,
    },
    preferences,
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
  if (isMaintenanceRestricted(account)) {
    return Response.json({ error: "The service is under maintenance." }, { status: 503 });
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
  const preferences = body.preferences;
  if (
    typeof body.name !== "string" ||
    body.name.trim().length < 1 ||
    body.name.trim().length > 80 ||
    !preferences ||
    typeof preferences !== "object" ||
    Array.isArray(preferences)
  ) {
    return Response.json({ error: "Invalid settings values." }, { status: 400 });
  }

  const values = preferences as Record<string, unknown>;
  if (
    typeof values.currency !== "string" ||
    !currencies.has(values.currency) ||
    typeof values.periodStart !== "number" ||
    !periodStarts.has(values.periodStart) ||
    typeof values.quickAmounts !== "boolean" ||
    typeof values.dailyReminder !== "boolean" ||
    typeof values.sharedActivity !== "boolean" ||
    typeof values.weeklySummary !== "boolean"
  ) {
    return Response.json({ error: "Invalid preference values." }, { status: 400 });
  }

  const [user, savedPreferences] = await prisma.$transaction([
    prisma.user.update({
      where: { id: account.user.id },
      data: { name: body.name.trim() },
      select: { id: true, name: true, email: true, createdAt: true },
    }),
    prisma.userPreference.upsert({
      where: { userId: account.user.id },
      create: {
        userId: account.user.id,
        currency: values.currency,
        periodStart: values.periodStart,
        quickAmounts: values.quickAmounts,
        dailyReminder: values.dailyReminder,
        sharedActivity: values.sharedActivity,
        weeklySummary: values.weeklySummary,
      },
      update: {
        currency: values.currency,
        periodStart: values.periodStart,
        quickAmounts: values.quickAmounts,
        dailyReminder: values.dailyReminder,
        sharedActivity: values.sharedActivity,
        weeklySummary: values.weeklySummary,
      },
    }),
  ]);

  return Response.json({ user, preferences: savedPreferences });
}
