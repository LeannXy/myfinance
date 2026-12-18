import "server-only";

import {
  getActiveAccount,
  isMaintenanceRestricted,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { buildPersonalDashboardSummary } from "@/lib/personal-dashboard-summary";
import { getPersonalWorkspaceId } from "@/lib/transactions/personal-workspace";

function parsePeriod(value: string | null) {
  const period = value ?? new Date().toISOString().slice(0, 7);
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  const year = match ? Number(match[1]) : 0;
  const month = match ? Number(match[2]) : 0;
  if (!match || year < 1 || month < 1 || month > 12) return null;

  return period;
}

export async function GET(request: Request) {
  const account = await getActiveAccount(request.headers);
  if (!account) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }
  if (isMaintenanceRestricted(account)) {
    return Response.json(
      { error: "The service is under maintenance." },
      { status: 503 },
    );
  }

  const workspaceId = await getPersonalWorkspaceId(account.user.id);
  if (!workspaceId) {
    return Response.json(
      { error: "Personal workspace not found." },
      { status: 404 },
    );
  }

  const period = parsePeriod(new URL(request.url).searchParams.get("period"));
  if (!period) {
    return Response.json(
      { error: "Period must use YYYY-MM format." },
      { status: 400 },
    );
  }

  const selectedMonth = new Date(`${period}-01T00:00:00.000Z`);
  const from = new Date(selectedMonth);
  from.setUTCMonth(selectedMonth.getUTCMonth() - 5);
  const until = new Date(selectedMonth);
  until.setUTCMonth(selectedMonth.getUTCMonth() + 1);
  const select = {
    id: true,
    amount: true,
    occurredOn: true,
    description: true,
    category: true,
    type: true,
  } as const;

  const [periodRecords, recentRecords] = await Promise.all([
    prisma.financeTransaction.findMany({
      where: {
        workspaceId,
        type: { in: ["INCOME", "EXPENSE"] },
        occurredOn: { gte: from, lt: until },
      },
      orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
      select,
    }),
    prisma.financeTransaction.findMany({
      where: { workspaceId, type: { in: ["INCOME", "EXPENSE"] } },
      orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
      take: 6,
      select,
    }),
  ]);

  const toSummaryRecord = (record: (typeof periodRecords)[number]) => ({
    id: record.id,
    amount: Number(record.amount.toString()),
    occurredOn: record.occurredOn,
    description: record.description,
    category: record.category,
    type: record.type,
  });

  const summary = buildPersonalDashboardSummary(
    period,
    periodRecords.map(toSummaryRecord),
    recentRecords.map(toSummaryRecord),
  );

  return Response.json(summary, {
    headers: { "cache-control": "private, no-store" },
  });
}
