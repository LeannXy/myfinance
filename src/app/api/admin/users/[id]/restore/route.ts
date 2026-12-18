import {
  canAccessPlatformAdmin,
  getActiveAccount,
  hasTrustedOrigin,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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

  const { id } = await context.params;
  const restored = await prisma.$transaction(async (transaction) => {
    const result = await transaction.user.updateMany({
      where: { id, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    if (result.count !== 1) return false;

    await transaction.workspace.updateMany({
      where: {
        type: "PERSONAL",
        deletedAt: { not: null },
        members: { some: { userId: id } },
      },
      data: { deletedAt: null },
    });
    return true;
  });

  if (!restored) {
    return Response.json({ error: "Deleted account not found." }, { status: 404 });
  }

  return Response.json({ restored: true });
}
