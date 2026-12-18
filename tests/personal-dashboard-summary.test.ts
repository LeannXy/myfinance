import { describe, expect, it } from "vitest";
import { buildPersonalDashboardSummary } from "@/lib/personal-dashboard-summary";

describe("buildPersonalDashboardSummary", () => {
  it("summarizes the selected month, six-month trend, expenses by category, and latest activity", () => {
    const summary = buildPersonalDashboardSummary(
      "2026-12",
      [
        {
          id: "income-jul",
          amount: 1_000_000,
          occurredOn: new Date("2026-07-10T00:00:00.000Z"),
          description: "Gaji Juli",
          category: "Gaji",
          type: "INCOME",
        },
        {
          id: "income-dec",
          amount: 5_000_000,
          occurredOn: new Date("2026-12-05T00:00:00.000Z"),
          description: "Gaji Desember",
          category: "Gaji",
          type: "INCOME",
        },
        {
          id: "expense-food",
          amount: 1_200_000,
          occurredOn: new Date("2026-12-08T00:00:00.000Z"),
          description: "Belanja",
          category: "Makan & kebutuhan",
          type: "EXPENSE",
        },
        {
          id: "expense-bills",
          amount: 800_000,
          occurredOn: new Date("2026-12-09T00:00:00.000Z"),
          description: "Tagihan",
          category: "Tagihan & rutin",
          type: "EXPENSE",
        },
      ],
      [
        {
          id: "recent",
          amount: 800_000,
          occurredOn: new Date("2026-12-09T00:00:00.000Z"),
          description: "Tagihan",
          category: "Tagihan & rutin",
          type: "EXPENSE",
        },
      ],
    );

    expect(summary.period).toBe("2026-12");
    expect(summary.totals).toEqual({
      income: 5_000_000,
      expense: 2_000_000,
      incomeCount: 1,
      expenseCount: 2,
    });
    expect(summary.trends).toHaveLength(6);
    expect(summary.trends[0]).toMatchObject({
      period: "2026-07",
      income: 1_000_000,
      expense: 0,
    });
    expect(summary.trends[5]).toMatchObject({
      period: "2026-12",
      income: 5_000_000,
      expense: 2_000_000,
    });
    expect(summary.categories).toEqual([
      { name: "Makan & kebutuhan", amount: 1_200_000, share: 60 },
      { name: "Tagihan & rutin", amount: 800_000, share: 40 },
    ]);
    expect(summary.recentTransactions[0]).toMatchObject({
      id: "recent",
      type: "expense",
      date: "2026-12-09",
    });
  });
});
