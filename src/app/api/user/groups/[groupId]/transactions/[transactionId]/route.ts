import { authorizeGroupApi, getGroupMembership, isGroupAdmin, isUuid } from "@/lib/groups/api-auth";
import { parseReviewInput } from "@/lib/groups/validation";
import { prisma } from "@/lib/db/prisma";

type RouteContext = { params: Promise<{ groupId: string; transactionId: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const authorization = await authorizeGroupApi(request, true);
  if ("response" in authorization) return authorization.response;

  const { groupId, transactionId } = await params;
  if (!isUuid(groupId) || !isUuid(transactionId)) {
    return Response.json({ error: "Transaction not found." }, { status: 404 });
  }
  const membership = await getGroupMembership(groupId, authorization.account.user.id);
  if (!membership) {
    return Response.json({ error: "Transaction not found." }, { status: 404 });
  }
  if (!isGroupAdmin(membership.role)) {
    return Response.json({ error: "Only group admins can review transactions." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const input = parseReviewInput(payload);
  if (!input) {
    return Response.json({ error: "Invalid review decision." }, { status: 400 });
  }

  const reviewedAt = new Date();
  const result = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.financeTransaction.updateMany({
      where: {
        id: transactionId,
        workspaceId: groupId,
        reviewStatus: "PENDING",
      },
      data: {
        reviewStatus: input.status,
        reviewNote: input.reviewNote || null,
        reviewedByUserId: authorization.account.user.id,
        reviewedAt,
      },
    });
    if (updated.count !== 1) return false;

    await transaction.auditEvent.create({
      data: {
        actorUserId: authorization.account.user.id,
        workspaceId: groupId,
        action: input.status === "APPROVED" ? "GROUP_TRANSACTION_APPROVED" : "GROUP_TRANSACTION_REJECTED",
        targetType: "FinanceTransaction",
        targetId: transactionId,
        metadata: { status: input.status },
      },
    });
    return true;
  });

  if (!result) {
    return Response.json({ error: "Transaction is not pending review." }, { status: 409 });
  }
  return Response.json(
    { transactionId, status: input.status },
    { headers: { "cache-control": "private, no-store" } },
  );
}
