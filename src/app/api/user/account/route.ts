import { isAPIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import {
  getActiveAccount,
  hasTrustedOrigin,
  isMaintenanceRestricted,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export async function DELETE(request: Request) {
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

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    !("password" in payload) ||
    typeof payload.password !== "string" ||
    !("confirmation" in payload) ||
    typeof payload.confirmation !== "string" ||
    payload.confirmation.trim().toLowerCase() !== account.user.email.toLowerCase()
  ) {
    return Response.json({ error: "Confirmation is invalid." }, { status: 400 });
  }

  try {
    await auth.api.verifyPassword({
      headers: request.headers,
      body: { password: payload.password },
    });
  } catch (error) {
    if (isAPIError(error)) {
      return Response.json({ error: "Current password is incorrect." }, { status: 401 });
    }
    throw error;
  }

  const deletedAt = new Date();
  const deletionResult = await prisma.$transaction(async (transaction) => {
    if (account.user.role === "PLATFORM_ADMIN") {
      await transaction.platformSetting.upsert({
        where: { id: "global" },
        create: { id: "global" },
        update: {},
      });
      await transaction.$queryRaw`SELECT "id" FROM "PlatformSetting" WHERE "id" = 'global' FOR UPDATE`;
      const activeAdminCount = await transaction.user.count({
        where: { role: "PLATFORM_ADMIN", deletedAt: null },
      });
      if (activeAdminCount <= 1) return "last-admin" as const;
    }

    const result = await transaction.user.updateMany({
      where: { id: account.user.id, deletedAt: null },
      data: { deletedAt },
    });
    if (result.count !== 1) return "unavailable" as const;

    await transaction.workspace.updateMany({
      where: {
        type: "PERSONAL",
        deletedAt: null,
        members: { some: { userId: account.user.id } },
      },
      data: { deletedAt },
    });
    await transaction.session.deleteMany({
      where: { userId: account.user.id },
    });

    return "deleted" as const;
  });

  if (deletionResult === "last-admin") {
    return Response.json(
      { error: "The last active platform administrator cannot be deactivated." },
      { status: 409 },
    );
  }

  if (deletionResult === "unavailable") {
    return Response.json({ error: "Account is already unavailable." }, { status: 404 });
  }

  return Response.json({ deleted: true });
}
