import { authorizeGroupApi, getGroupMembership, isGroupAdmin, isUuid } from "@/lib/groups/api-auth";
import { parseGroupTransactionInput } from "@/lib/groups/validation";
import { prisma } from "@/lib/db/prisma";
import { isTransactionCategoryAvailable } from "@/lib/transactions/category-availability";
import { getPersonalWorkspaceId } from "@/lib/transactions/personal-workspace";

type RouteContext = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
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
  if (membership.role === "VIEWER") {
    return Response.json({ error: "View-only members cannot submit transactions." }, { status: 403 });
  }
  const isAdmin = isGroupAdmin(membership.role);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const input = parseGroupTransactionInput(payload);
  if (!input) {
    return Response.json({ error: "Invalid transaction details." }, { status: 400 });
  }
  if (!isAdmin && !input.proof) {
    return Response.json({ error: "A proof of payment is required for member submissions." }, { status: 400 });
  }

  const category = input.category ?? (input.type === "income" ? "Iuran" : "Pengeluaran");
  if (input.category !== undefined) {
    const personalWorkspaceId = await getPersonalWorkspaceId(authorization.account.user.id);
    if (!personalWorkspaceId) {
      return Response.json({ error: "Personal workspace not found." }, { status: 404 });
    }
    if (!(await isTransactionCategoryAvailable(personalWorkspaceId, input.type, category))) {
      return Response.json({ error: "Select an available category for this transaction type." }, { status: 400 });
    }
  }

  const status = isAdmin ? "APPROVED" : "PENDING";
  const record = await prisma.$transaction(async (transaction) => {
    const created = await transaction.financeTransaction.create({
      data: {
        workspaceId: groupId,
        createdByUserId: authorization.account.user.id,
        type: input.type === "income" ? "INCOME" : "EXPENSE",
        amount: input.amount,
        occurredOn: new Date(`${input.date}T00:00:00.000Z`),
        description: input.title,
        category,
        paymentMethod: input.method,
        note: input.note,
        reviewStatus: status,
        ...(input.proof
          ? {
              proofFileName: input.proof.fileName,
              proofMimeType: input.proof.mimeType,
              proofData: Buffer.from(input.proof.base64, "base64"),
            }
          : {}),
        ...(isAdmin
          ? {
              reviewedByUserId: authorization.account.user.id,
              reviewedAt: new Date(),
            }
          : {}),
      },
      select: { id: true },
    });
    await transaction.auditEvent.create({
      data: {
        actorUserId: authorization.account.user.id,
        workspaceId: groupId,
        action: isAdmin ? "GROUP_TRANSACTION_RECORDED" : "GROUP_TRANSACTION_SUBMITTED",
        targetType: "FinanceTransaction",
        targetId: created.id,
        metadata: { type: input.type, status },
      },
    });
    return created;
  });

  return Response.json(
    { transactionId: record.id, status },
    { status: 201, headers: { "cache-control": "private, no-store" } },
  );
}
