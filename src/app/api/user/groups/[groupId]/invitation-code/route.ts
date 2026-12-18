import { randomInt } from "node:crypto";
import { authorizeGroupApi, getGroupMembership, isGroupAdmin, isUuid } from "@/lib/groups/api-auth";
import { prisma } from "@/lib/db/prisma";

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  const authorization = await authorizeGroupApi(request, true);
  if ("response" in authorization) return authorization.response;

  const { groupId } = await params;
  if (!isUuid(groupId)) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }
  const membership = await getGroupMembership(groupId, authorization.account.user.id);
  if (!membership) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }
  if (!isGroupAdmin(membership.role)) {
    return Response.json({ error: "Only group admins can reset the invitation code." }, { status: 403 });
  }

  const inviteAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix = Array.from({ length: 10 }, () =>
      inviteAlphabet[randomInt(inviteAlphabet.length)],
    ).join("");
    const invitationCode = `KSK-${suffix}`;
    try {
      await prisma.$transaction(async (transaction) => {
        await transaction.workspace.update({
          where: { id: groupId },
          data: { invitationCode },
        });
        await transaction.auditEvent.create({
          data: {
            actorUserId: authorization.account.user.id,
            workspaceId: groupId,
            action: "GROUP_INVITATION_CODE_RESET",
            targetType: "Workspace",
            targetId: groupId,
          },
        });
      });

      return Response.json(
        { joinCode: invitationCode },
        { headers: { "cache-control": "private, no-store" } },
      );
    } catch (error) {
      if (isUniqueConstraintError(error) && attempt < 4) continue;
      if (isUniqueConstraintError(error)) {
        return Response.json({ error: "Unable to generate an invite code. Please try again." }, { status: 503 });
      }
      throw error;
    }
  }

  return Response.json({ error: "Unable to reset the invitation code." }, { status: 503 });
}
