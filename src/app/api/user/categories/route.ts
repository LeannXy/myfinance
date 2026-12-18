import { getActiveAccount, hasTrustedOrigin, isMaintenanceRestricted } from "@/lib/auth/guards";
import { defaultCategories, isCategoryFlow, isCategoryIcon, normalizeCategoryName } from "@/lib/category-options";
import { prisma } from "@/lib/db/prisma";
import { getPersonalWorkspaceId } from "@/lib/transactions/personal-workspace";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

  const [customCategories, usage] = await Promise.all([
    prisma.category.findMany({
      where: { workspaceId },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true, icon: true },
    }),
    prisma.financeTransaction.groupBy({
      by: ["type", "category"],
      where: { workspaceId },
      _count: { _all: true },
      _sum: { amount: true },
    }),
  ]);
  const usageByCategory = new Map(
    usage.map((item) => [
      `${item.type}:${normalizeCategoryName(item.category)}`,
      {
        transactionCount: item._count._all,
        totalAmount: Number(item._sum.amount?.toString() ?? "0"),
      },
    ]),
  );
  const withUsage = (
    category: { id: string; name: string; type: "income" | "expense"; icon: string; origin: "Bawaan" | "Kustom" },
  ) => ({
    ...category,
    transactionCount:
      usageByCategory.get(
        `${category.type === "income" ? "INCOME" : "EXPENSE"}:${normalizeCategoryName(category.name)}`,
      )?.transactionCount ?? 0,
    totalAmount:
      usageByCategory.get(
        `${category.type === "income" ? "INCOME" : "EXPENSE"}:${normalizeCategoryName(category.name)}`,
      )?.totalAmount ?? 0,
  });

  return Response.json(
    {
      categories: [
        ...defaultCategories.map((category, index) =>
          withUsage({
            ...category,
            id: `builtin-${category.type}-${index}`,
            origin: "Bawaan",
          }),
        ),
        ...customCategories.map((category) =>
          withUsage({
            id: category.id,
            name: category.name,
            type: category.type === "INCOME" ? "income" : "expense",
            icon: category.icon,
            origin: "Kustom",
          }),
        ),
      ],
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
  if (!isRecord(payload)) {
    return Response.json({ error: "Invalid category payload." }, { status: 400 });
  }

  const name = typeof payload.name === "string" ? payload.name.normalize("NFC").trim() : "";
  const type = payload.type;
  const icon = payload.icon;
  if (
    name.length < 1 ||
    name.length > 80 ||
    !isCategoryFlow(type) ||
    !isCategoryIcon(icon)
  ) {
    return Response.json({ error: "Invalid category values." }, { status: 400 });
  }

  const nameKey = normalizeCategoryName(name);
  const transactionType = type === "income" ? "INCOME" : "EXPENSE";
  if (
    defaultCategories.some(
      (category) =>
        category.type === type && normalizeCategoryName(category.name) === nameKey,
    )
  ) {
    return Response.json({ error: "Category name is already in use." }, { status: 409 });
  }

  const workspaceId = await getPersonalWorkspaceId(account.user.id);
  if (!workspaceId) {
    return Response.json({ error: "Personal workspace not found." }, { status: 404 });
  }

  const duplicate = await prisma.category.findFirst({
    where: { workspaceId, type: transactionType, normalizedName: nameKey },
    select: { id: true },
  });
  if (duplicate) {
    return Response.json({ error: "Category name is already in use." }, { status: 409 });
  }

  try {
    const category = await prisma.category.create({
      data: { workspaceId, name, normalizedName: nameKey, type: transactionType, icon },
      select: { id: true, name: true, type: true, icon: true },
    });
    return Response.json(
      {
        category: {
          ...category,
          type: category.type === "INCOME" ? "income" : "expense",
          origin: "Kustom",
          transactionCount: 0,
          totalAmount: 0,
        },
      },
      { status: 201, headers: { "cache-control": "private, no-store" } },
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
