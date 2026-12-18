import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getActiveAccount: vi.fn(),
  isMaintenanceRestricted: vi.fn(),
  getPersonalWorkspaceId: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/guards", () => ({
  getActiveAccount: mocks.getActiveAccount,
  isMaintenanceRestricted: mocks.isMaintenanceRestricted,
}));
vi.mock("@/lib/transactions/personal-workspace", () => ({
  getPersonalWorkspaceId: mocks.getPersonalWorkspaceId,
}));
vi.mock("@/lib/db/prisma", () => ({
  prisma: { financeTransaction: { findMany: mocks.findMany } },
}));

import { GET } from "@/app/api/user/dashboard/summary/route";

describe("GET /api/user/dashboard/summary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActiveAccount.mockResolvedValue({ user: { id: "test-user" } });
    mocks.isMaintenanceRestricted.mockReturnValue(false);
    mocks.getPersonalWorkspaceId.mockResolvedValue("personal-workspace");
    const income = {
      id: "income-id",
      amount: { toString: () => "4000" },
      occurredOn: new Date("2026-12-10T00:00:00.000Z"),
      description: "Gaji",
      category: "Gaji",
      type: "INCOME",
    };
    const expense = {
      id: "expense-id",
      amount: { toString: () => "1500" },
      occurredOn: new Date("2026-12-11T00:00:00.000Z"),
      description: "Belanja",
      category: "Makan & kebutuhan",
      type: "EXPENSE",
    };
    mocks.findMany
      .mockResolvedValueOnce([income, expense])
      .mockResolvedValueOnce([expense, income]);
  });

  it("returns workspace-scoped totals and bounds the trend query to six months", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/user/dashboard/summary?period=2026-12",
      ),
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.totals).toEqual({
      income: 4000,
      expense: 1500,
      incomeCount: 1,
      expenseCount: 1,
    });
    expect(result.recentTransactions[0]).toMatchObject({
      id: "expense-id",
      type: "expense",
    });
    expect(mocks.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          workspaceId: "personal-workspace",
          type: { in: ["INCOME", "EXPENSE"] },
          occurredOn: {
            gte: new Date("2026-07-01T00:00:00.000Z"),
            lt: new Date("2027-01-01T00:00:00.000Z"),
          },
        },
      }),
    );
  });

  it("rejects invalid periods before querying transactions", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/user/dashboard/summary?period=2026-13",
      ),
    );

    expect(response.status).toBe(400);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
