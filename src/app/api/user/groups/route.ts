import { randomInt } from "node:crypto";
import { authorizeGroupApi } from "@/lib/groups/api-auth";
import { groupDetailsInclude, serializeGroup } from "@/lib/groups/group-dto";
import { parseGroupCreateInput } from "@/lib/groups/validation";
import { prisma } from "@/lib/db/prisma";

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function GET(request: Request) {
  const authorization = await authorizeGroupApi(request);
  if ("response" in authorization) return authorization.response;

  const memberships = await prisma.workspaceMember.findMany({
    where: {
      userId: authorization.account.user.id,
      workspace: { type: "GROUP", deletedAt: null },
    },
    include: { workspace: { include: groupDetailsInclude } },
    orderBy: { joinedAt: "desc" },
  });

  return Response.json(
    {
      groups: memberships.map(({ workspace }) =>
        serializeGroup(workspace, authorization.account.user.id, authorization.account.user.name),
      ),
      currentUser: {
        name: authorization.account.user.name,
        email: authorization.account.user.email,
      },
    },
    { headers: { "cache-control": "private, no-store" } },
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
  const input = parseGroupCreateInput(payload);
  if (!input) {
    return Response.json({ error: "Invalid group details." }, { status: 400 });
  }

  const inviteAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix = Array.from({ length: 10 }, () => inviteAlphabet[randomInt(inviteAlphabet.length)]).join("");
    const invitationCode = `KSK-${suffix}`;
    try {
      const group = await prisma.$transaction(async (transaction) => {
        const workspace = await transaction.workspace.create({
          data: {
            name: input.name,
            description: input.description,
            type: "GROUP",
            invitationCode,
            monthlyTarget: input.monthlyTarget,
            contributionCycle: input.contributionCycle,
          },
        });
        await transaction.workspaceMember.create({
          data: {
            workspaceId: workspace.id,
            userId: authorization.account.user.id,
            role: "OWNER",
          },
        });
        await transaction.auditEvent.create({
          data: {
            actorUserId: authorization.account.user.id,
            workspaceId: workspace.id,
            action: "GROUP_CREATED",
            targetType: "Workspace",
            targetId: workspace.id,
          },
        });
        return transaction.workspace.findUniqueOrThrow({
          where: { id: workspace.id },
          include: groupDetailsInclude,
        });
      });

      return Response.json(
        {
          group: serializeGroup(group, authorization.account.user.id, authorization.account.user.name),
        },
        { status: 201, headers: { "cache-control": "private, no-store" } },
      );
    } catch (error) {
      if (isUniqueConstraintError(error) && attempt < 4) continue;
      if (isUniqueConstraintError(error)) {
        return Response.json({ error: "Unable to generate an invite code. Please try again." }, { status: 503 });
      }
      throw error;
    }
  }

  return Response.json({ error: "Unable to create group." }, { status: 503 });
}
