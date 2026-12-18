import { authorizeGroupApi, getGroupMembership, isGroupAdmin, isUuid } from "@/lib/groups/api-auth";
import { groupDetailsInclude, serializeGroup } from "@/lib/groups/group-dto";
import { parseBillingSchedule } from "@/lib/groups/billing-schedule";
import { parseGroupSettingsInput } from "@/lib/groups/validation";
import { prisma } from "@/lib/db/prisma";

type RouteContext = { params: Promise<{ groupId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const authorization = await authorizeGroupApi(request);
  if ("response" in authorization) return authorization.response;

  const { groupId } = await params;
  if (!isUuid(groupId)) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }
  const membership = await getGroupMembership(groupId, authorization.account.user.id);
  if (!membership) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }
  const group = await prisma.workspace.findUnique({
    where: { id: groupId },
    include: groupDetailsInclude,
  });
  if (!group) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }

  return Response.json(
    {
      group: serializeGroup(group, authorization.account.user.id, authorization.account.user.name),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function PATCH(request: Request, { params }: RouteContext) {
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
    return Response.json({ error: "Only group admins can change group settings." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const input = parseGroupSettingsInput(payload);
  if (!input) {
    return Response.json({ error: "Invalid group settings." }, { status: 400 });
  }

  const existingGroup = await prisma.workspace.findFirst({
    where: { id: groupId, type: "GROUP", deletedAt: null },
    select: { monthlyTarget: true, billingSchedule: true },
  });
  if (!existingGroup) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }
  const effectiveSchedule =
    input.billingSchedule ?? parseBillingSchedule(existingGroup.billingSchedule);
  const effectiveTarget =
    input.monthlyTarget !== undefined
      ? input.monthlyTarget
      : existingGroup.monthlyTarget?.toString() ?? null;
  if (effectiveSchedule && effectiveSchedule.frequency !== "NONE" && !effectiveTarget) {
    return Response.json(
      { error: "Set a monthly contribution target before enabling reminders." },
      { status: 400 },
    );
  }

  const data = {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.monthlyTarget !== undefined ? { monthlyTarget: input.monthlyTarget } : {}),
    ...(input.contributionCycle !== undefined ? { contributionCycle: input.contributionCycle } : {}),
    ...(input.billingSchedule !== undefined ? { billingSchedule: input.billingSchedule } : {}),
    ...(input.qris !== undefined
      ? input.qris === null
        ? { qrisFileName: null, qrisMimeType: null, qrisImage: null }
        : {
            qrisFileName: input.qris.fileName,
            qrisMimeType: input.qris.mimeType,
            qrisImage: Buffer.from(input.qris.base64, "base64"),
          }
      : {}),
  };

  const changedFields = Object.keys(input);
  const group = await prisma.$transaction(async (transaction) => {
    await transaction.workspace.update({ where: { id: groupId }, data });
    if (input.bankAccounts !== undefined) {
      await transaction.workspaceBankAccount.deleteMany({ where: { workspaceId: groupId } });
      if (input.bankAccounts.length) {
        await transaction.workspaceBankAccount.createMany({
          data: input.bankAccounts.map((account) => ({ workspaceId: groupId, ...account })),
        });
      }
    }
    await transaction.auditEvent.create({
      data: {
        actorUserId: authorization.account.user.id,
        workspaceId: groupId,
        action: "GROUP_SETTINGS_UPDATED",
        targetType: "Workspace",
        targetId: groupId,
        metadata: { changedFields },
      },
    });
    return transaction.workspace.findUniqueOrThrow({
      where: { id: groupId },
      include: groupDetailsInclude,
    });
  });

  return Response.json(
    {
      group: serializeGroup(group, authorization.account.user.id, authorization.account.user.name),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
