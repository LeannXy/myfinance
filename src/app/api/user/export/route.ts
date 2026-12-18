import { getActiveAccount, isMaintenanceRestricted } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (isMaintenanceRestricted(account)) {
    return Response.json({ error: "The service is under maintenance." }, { status: 503 });
  }

  const [preferences, memberships] = await Promise.all([
    prisma.userPreference.findUnique({
      where: { userId: account.user.id },
      select: {
        currency: true,
        periodStart: true,
        quickAmounts: true,
        dailyReminder: true,
        sharedActivity: true,
        weeklySummary: true,
      },
    }),
    prisma.workspaceMember.findMany({
      where: { userId: account.user.id, workspace: { deletedAt: null } },
      select: {
        workspaceId: true,
        role: true,
        joinedAt: true,
        workspace: {
          select: { id: true, name: true, type: true, currency: true, createdAt: true },
        },
      },
    }),
  ]);

  const personalWorkspaceIds = memberships
    .filter((membership) => membership.workspace.type === "PERSONAL")
    .map((membership) => membership.workspaceId);
  const [financialTransactions, customCategories] = personalWorkspaceIds.length
    ? await Promise.all([
      prisma.financeTransaction.findMany({
        where: { workspaceId: { in: personalWorkspaceIds } },
        orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
        select: {
          type: true,
          amount: true,
          occurredOn: true,
          description: true,
          category: true,
          createdAt: true,
        },
        }),
        prisma.category.findMany({
          where: { workspaceId: { in: personalWorkspaceIds } },
          orderBy: [{ type: "asc" }, { name: "asc" }],
          select: { name: true, type: true, icon: true, createdAt: true },
        }),
      ])
    : [[], []];

  const exportedAt = new Date().toISOString();
  return Response.json(
    {
      exportedAt,
      account: {
        name: account.user.name,
        email: account.user.email,
        createdAt: account.user.createdAt,
      },
      preferences,
      workspaces: memberships,
      customCategories: customCategories.map((category) => ({
        name: category.name,
        type: category.type === "INCOME" ? "income" : "expense",
        icon: category.icon,
        createdAt: category.createdAt,
      })),
      incomeTransactions: financialTransactions
        .filter((transaction) => transaction.type === "INCOME")
        .map((transaction) => ({
          amount: transaction.amount.toString(),
          date: transaction.occurredOn.toISOString().slice(0, 10),
          description: transaction.description,
          category: transaction.category,
          createdAt: transaction.createdAt,
        })),
      expenseTransactions: financialTransactions
        .filter((transaction) => transaction.type === "EXPENSE")
        .map((transaction) => ({
          amount: transaction.amount.toString(),
          date: transaction.occurredOn.toISOString().slice(0, 10),
          description: transaction.description,
          category: transaction.category,
          createdAt: transaction.createdAt,
        })),
    },
    {
      headers: {
        "content-disposition": `attachment; filename="otw-account-${account.user.id}.json"`,
        "cache-control": "private, no-store",
      },
    },
  );
}
