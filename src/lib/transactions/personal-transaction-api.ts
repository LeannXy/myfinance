import "server-only";

import { getActiveAccount, hasTrustedOrigin, isMaintenanceRestricted } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { isTransactionCategoryAvailable } from "@/lib/transactions/category-availability";
import { getPersonalWorkspaceId } from "@/lib/transactions/personal-workspace";
import { parseTransactionInput } from "@/lib/transactions/transaction-validation";

type PersonalTransactionFlow = "income" | "expense";
type TransactionType = "INCOME" | "EXPENSE";
type RouteContext = { params: Promise<{ id: string }> };

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function transactionType(flow: PersonalTransactionFlow): TransactionType {
  return flow === "income" ? "INCOME" : "EXPENSE";
}

function transactionRecord(record: {
  id: string;
  amount: { toString(): string };
  occurredOn: Date;
  description: string;
  category: string;
  proofFileName: string | null;
  proofMimeType: string | null;
  proofData: Uint8Array | null;
}, includeProof: boolean) {
  const proof =
    includeProof &&
    record.proofFileName &&
    record.proofMimeType &&
    record.proofData
      ? {
          fileName: record.proofFileName,
          mimeType: record.proofMimeType,
          imageDataUrl: `data:${record.proofMimeType};base64,${Buffer.from(record.proofData).toString("base64")}`,
        }
      : null;

  return {
    id: record.id,
    amount: record.amount.toString(),
    date: record.occurredOn.toISOString().slice(0, 10),
    description: record.description,
    category: record.category,
    hasProof: Boolean(record.proofFileName && record.proofMimeType),
    proofFileName: record.proofFileName,
    ...(includeProof ? { proof } : {}),
  };
}

async function authorize(request: Request) {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return {
      response: Response.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }
  if (isMaintenanceRestricted(account)) {
    return {
      response: Response.json(
        { error: "The service is under maintenance." },
        { status: 503 },
      ),
    };
  }

  const workspaceId = await getPersonalWorkspaceId(account.user.id);
  if (!workspaceId) {
    return {
      response: Response.json(
        { error: "Personal workspace not found." },
        { status: 404 },
      ),
    };
  }
  return { account, workspaceId };
}

export async function getPersonalTransaction(
  request: Request,
  context: RouteContext,
  flow: PersonalTransactionFlow,
) {
  const authorization = await authorize(request);
  if ("response" in authorization) return authorization.response;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return Response.json({ error: "Transaction not found." }, { status: 404 });
  }

  const record = await prisma.financeTransaction.findFirst({
    where: {
      id,
      workspaceId: authorization.workspaceId,
      type: transactionType(flow),
    },
    select: {
      id: true,
      amount: true,
      occurredOn: true,
      description: true,
      category: true,
      proofFileName: true,
      proofMimeType: true,
      proofData: true,
    },
  });
  if (!record) {
    return Response.json({ error: "Transaction not found." }, { status: 404 });
  }

  return Response.json(
    { record: transactionRecord(record, true) },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function updatePersonalTransaction(
  request: Request,
  context: RouteContext,
  flow: PersonalTransactionFlow,
) {
  if (!hasTrustedOrigin(request)) {
    return Response.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  const authorization = await authorize(request);
  if ("response" in authorization) return authorization.response;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return Response.json({ error: "Transaction not found." }, { status: 404 });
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

  if (
    !(await isTransactionCategoryAvailable(
      authorization.workspaceId,
      flow,
      parsed.data.category,
    ))
  ) {
    return Response.json(
      { error: `Select an available ${flow} category.` },
      { status: 400 },
    );
  }

  const proofUpdate =
    parsed.data.proof === undefined
      ? {}
      : parsed.data.proof === null
        ? { proofFileName: null, proofMimeType: null, proofData: null }
        : {
            proofFileName: parsed.data.proof.fileName,
            proofMimeType: parsed.data.proof.mimeType,
            proofData: Buffer.from(parsed.data.proof.base64, "base64"),
          };

  const updated = await prisma.financeTransaction.updateMany({
    where: {
      id,
      workspaceId: authorization.workspaceId,
      type: transactionType(flow),
    },
    data: {
      amount: parsed.data.amount,
      occurredOn: new Date(`${parsed.data.date}T00:00:00.000Z`),
      description: parsed.data.description,
      category: parsed.data.category,
      ...proofUpdate,
    },
  });
  if (updated.count !== 1) {
    return Response.json({ error: "Transaction not found." }, { status: 404 });
  }

  const record = await prisma.financeTransaction.findFirst({
    where: {
      id,
      workspaceId: authorization.workspaceId,
      type: transactionType(flow),
    },
    select: {
      id: true,
      amount: true,
      occurredOn: true,
      description: true,
      category: true,
      proofFileName: true,
      proofMimeType: true,
      proofData: true,
    },
  });
  if (!record) {
    return Response.json({ error: "Transaction not found." }, { status: 404 });
  }

  return Response.json(
    { record: transactionRecord(record, false) },
    { headers: { "cache-control": "private, no-store" } },
  );
}
