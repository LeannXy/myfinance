import { getActiveAccount, hasTrustedOrigin, isMaintenanceRestricted } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { isTransactionCategoryAvailable } from "@/lib/transactions/category-availability";
import { getPersonalWorkspaceId } from "@/lib/transactions/personal-workspace";
import { parseTransactionInput } from "@/lib/transactions/transaction-validation";

export async function GET(request: Request) {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (isMaintenanceRestricted(account)) {
    return Response.json({ error: "The service is under maintenance." }, { status: 503 });
  }

  const workspaceId = await getPersonalWorkspaceId(account.user.id);
  if (!workspaceId) {
    return Response.json({ error: "Personal workspace not found." }, { status: 404 });
  }

  const records = await prisma.financeTransaction.findMany({
    where: { workspaceId, type: "EXPENSE" },
    orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      amount: true,
      occurredOn: true,
      description: true,
      category: true,
      proofFileName: true,
      proofMimeType: true,
    },
  });

  return Response.json(
    {
      records: records.map((record) => ({
        id: record.id,
        amount: record.amount.toString(),
        date: record.occurredOn.toISOString().slice(0, 10),
        description: record.description,
        category: record.category,
        hasProof: Boolean(record.proofFileName && record.proofMimeType),
        proofFileName: record.proofFileName,
      })),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request)) {
    return Response.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (isMaintenanceRestricted(account)) {
    return Response.json({ error: "The service is under maintenance." }, { status: 503 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = parseTransactionInput(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const workspaceId = await getPersonalWorkspaceId(account.user.id);
  if (!workspaceId) {
    return Response.json({ error: "Personal workspace not found." }, { status: 404 });
  }
  if (
    !(await isTransactionCategoryAvailable(
      workspaceId,
      "expense",
      parsed.data.category,
    ))
  ) {
    return Response.json({ error: "Select an available expense category." }, { status: 400 });
  }

  const record = await prisma.financeTransaction.create({
    data: {
      workspaceId,
      createdByUserId: account.user.id,
      type: "EXPENSE",
      amount: parsed.data.amount,
      occurredOn: new Date(`${parsed.data.date}T00:00:00.000Z`),
      description: parsed.data.description,
      category: parsed.data.category,
      ...(parsed.data.proof
        ? {
            proofFileName: parsed.data.proof.fileName,
            proofMimeType: parsed.data.proof.mimeType,
            proofData: Buffer.from(parsed.data.proof.base64, "base64"),
          }
        : {}),
    },
    select: {
      id: true,
      amount: true,
      occurredOn: true,
      description: true,
      category: true,
      proofFileName: true,
      proofMimeType: true,
    },
  });

  return Response.json(
    {
      record: {
        id: record.id,
        amount: record.amount.toString(),
        date: record.occurredOn.toISOString().slice(0, 10),
        description: record.description,
        category: record.category,
        hasProof: Boolean(record.proofFileName && record.proofMimeType),
        proofFileName: record.proofFileName,
      },
    },
    { status: 201, headers: { "cache-control": "private, no-store" } },
  );
}
