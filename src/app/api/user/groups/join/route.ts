import { authorizeGroupApi } from "@/lib/groups/api-auth";
import { normalizeInviteCode } from "@/lib/groups/validation";
import { prisma } from "@/lib/db/prisma";

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function POST(request: Request) {
  const authorization = await authorizeGroupApi(request, true);
  if ("response" in authorization) return authorization.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const code =
    typeof payload === "object" && payload !== null && "code" in payload
      ? normalizeInviteCode(payload.code)
      : null;
  if (!code) {
    return Response.json({ error: "Invalid invitation code." }, { status: 400 });
  }

  const group = await prisma.workspace.findFirst({
    where: { type: "GROUP", deletedAt: null, invitationCode: code },
    select: { id: true },
  });
  if (!group) {
    return Response.json({ error: "Invitation code not found." }, { status: 404 });
  }

  const existingMembership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: group.id,
        userId: authorization.account.user.id,
      },
    },
    select: { workspaceId: true },
  });
  if (existingMembership) {
    return Response.json({ error: "You are already a member of this group." }, { status: 409 });
  }

  try {
    await prisma.$transaction([
      prisma.workspaceMember.create({
        data: {
          workspaceId: group.id,
          userId: authorization.account.user.id,
          role: "MEMBER",
        },
      }),
      prisma.auditEvent.create({
        data: {
          actorUserId: authorization.account.user.id,
          workspaceId: group.id,
          action: "GROUP_MEMBER_JOINED",
          targetType: "Workspace",
          targetId: group.id,
        },
      }),
    ]);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return Response.json({ error: "You are already a member of this group." }, { status: 409 });
    }
    throw error;
  }

  return Response.json({ joined: true, groupId: group.id }, { status: 201 });
}
