import { getActiveAccount, hasTrustedOrigin, isMaintenanceRestricted } from "@/lib/auth/guards";
import { defaultCategories, isCategoryIcon, normalizeCategoryName } from "@/lib/category-options";
import { prisma } from "@/lib/db/prisma";
import { getPersonalWorkspaceId } from "@/lib/transactions/personal-workspace";

type RouteContext = { params: Promise<{ id: string }> };
type AccountWorkspaceResult =
  | { response: Response; account?: never; workspaceId?: never }
  | {
      response?: never;
      account: NonNullable<Awaited<ReturnType<typeof getActiveAccount>>>;
      workspaceId: string;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function getAccountWorkspace(request: Request): Promise<AccountWorkspaceResult> {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return { response: Response.json({ error: "Authentication required." }, { status: 401 }) };
  }
  if (isMaintenanceRestricted(account)) {
    return { response: Response.json({ error: "The service is under maintenance." }, { status: 503 }) };
  }
  const workspaceId = await getPersonalWorkspaceId(account.user.id);
  if (!workspaceId) {
    return { response: Response.json({ error: "Personal workspace not found." }, { status: 404 }) };
  }
  return { account, workspaceId };
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!hasTrustedOrigin(request)) {
    return Response.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  const access = await getAccountWorkspace(request);
  if (access.response) return access.response;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return Response.json({ error: "Category not found." }, { status: 404 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!isRecord(payload)) {
    return Response.json({ error: "Invalid category payload." }, { status: 400 });
  }

  const name = typeof payload.name === "string" ? payload.name.normalize("NFC").trim() : "";
  const icon = payload.icon;
  if (name.length < 1 || name.length > 80 || !isCategoryIcon(icon)) {
    return Response.json({ error: "Invalid category values." }, { status: 400 });
  }

  const category = await prisma.category.findFirst({
    where: { id, workspaceId: access.workspaceId },
    select: { id: true, name: true, normalizedName: true, type: true },
  });
  if (!category) {
    return Response.json({ error: "Category not found." }, { status: 404 });
  }

  const nameKey = normalizeCategoryName(name);
  const duplicate = await prisma.category.findFirst({
    where: {
      workspaceId: access.workspaceId,
      type: category.type,
      normalizedName: nameKey,
      id: { not: id },
    },
    select: { id: true },
  });
  if (duplicate) {
    return Response.json({ error: "Category name is already in use." }, { status: 409 });
  }

  const type = category.type === "INCOME" ? "income" : "expense";
  if (category.normalizedName !== nameKey) {
    const isDefault = defaultCategories.some(
      (defaultCategory) =>
        defaultCategory.type === type &&
        normalizeCategoryName(defaultCategory.name) === nameKey,
    );
    if (isDefault) {
      return Response.json({ error: "Category name is already in use." }, { status: 409 });
    }
  }

  try {
    const updated = await prisma.$transaction(async (transaction) => {
      if (category.name !== name) {
        await transaction.financeTransaction.updateMany({
          where: {
            workspaceId: access.workspaceId,
            type: category.type,
            category: category.name,
          },
          data: { category: name },
        });
      }
      return transaction.category.update({
        where: { id },
        data: { name, normalizedName: nameKey, icon },
        select: { id: true, name: true, type: true, icon: true },
      });
    });

    return Response.json(
      {
        category: {
          ...updated,
          type: updated.type === "INCOME" ? "income" : "expense",
          origin: "Kustom",
        },
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return Response.json({ error: "Category name is already in use." }, { status: 409 });
    }
    throw error;
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!hasTrustedOrigin(request)) {
    return Response.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  const access = await getAccountWorkspace(request);
  if (access.response) return access.response;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return Response.json({ error: "Category not found." }, { status: 404 });
  }

  const category = await prisma.category.findFirst({
    where: { id, workspaceId: access.workspaceId },
    select: { id: true, name: true, type: true },
  });
  if (!category) {
    return Response.json({ error: "Category not found." }, { status: 404 });
  }

  const usageCount = await prisma.financeTransaction.count({
    where: {
      workspaceId: access.workspaceId,
      type: category.type,
      category: category.name,
    },
  });
  if (usageCount > 0) {
    return Response.json(
      { error: "This category is used by saved transactions. Rename it instead of deleting it." },
      { status: 409 },
    );
  }

  await prisma.category.delete({ where: { id } });
  return new Response(null, { status: 204 });
}
