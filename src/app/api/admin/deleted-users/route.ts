import { canAccessPlatformAdmin, getActiveAccount } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!canAccessPlatformAdmin(account)) {
    return Response.json({ error: "Administrator access required." }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    where: { deletedAt: { not: null } },
    orderBy: { deletedAt: "desc" },
    select: { id: true, name: true, email: true, deletedAt: true },
  });

  return Response.json({ users });
}
