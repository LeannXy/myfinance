import { authorizeGroupApi, getGroupMembership, isGroupAdmin, isUuid } from "@/lib/groups/api-auth";
import { prisma } from "@/lib/db/prisma";

type RouteContext = { params: Promise<{ groupId: string; userId: string }> };

export async function DELETE(request: Request, { params }: RouteContext) {
  const authorization = await authorizeGroupApi(request, true);
  if ("response" in authorization) return authorization.response;

  const { groupId, userId } = await params;
  if (!isUuid(groupId) || !userId || userId.length > 128) {
    return Response.json({ error: "Group member not found." }, { status: 404 });
  }
  const membership = await getGroupMembership(groupId, authorization.account.user.id);
  if (!membership) {
    return Response.json({ error: "Group member not found." }, { status: 404 });
  }
  if (!isGroupAdmin(membership.role)) {
    return Response.json({ error: "Only group admins can remove members." }, { status: 403 });
  }
  if (userId === authorization.account.user.id) {
    return Response.json({ error: "You cannot remove yourself from the group." }, { status: 400 });
  }

  const targetMembership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: groupId, userId } },
    select: { role: true },
  });
  if (!targetMembership) {
    return Response.json({ error: "Group member not found." }, { status: 404 });
  }
  if (
    targetMembership.role === "OWNER" ||
    (membership.role !== "OWNER" && targetMembership.role !== "MEMBER")
  ) {
    return Response.json({ error: "You do not have permission to remove this group member." }, { status: 403 });
  }

  await prisma.$transaction([
    prisma.workspaceMember.delete({
      where: { workspaceId_userId: { workspaceId: groupId, userId } },
    }),
    prisma.auditEvent.create({
      data: {
        actorUserId: authorization.account.user.id,
        workspaceId: groupId,
        action: "GROUP_MEMBER_REMOVED",
        targetType: "WorkspaceMember",
        targetId: userId,
        metadata: { role: targetMembership.role },
      },
    }),
  ]);

  return Response.json({ removed: true }, { headers: { "cache-control": "private, no-store" } });
}
