import "server-only";

import { prisma } from "@/lib/db/prisma";

export async function getPersonalWorkspaceId(userId: string) {
  const membership = await prisma.workspaceMember.findFirst({
    where: {
      userId,
      role: "OWNER",
      workspace: { type: "PERSONAL", deletedAt: null },
    },
    orderBy: { joinedAt: "asc" },
    select: { workspaceId: true },
  });
  return membership?.workspaceId ?? null;
}
