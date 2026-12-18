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

import { exportPersonalTransactions } from "@/lib/transactions/personal-transaction-export";

describe("exportPersonalTransactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActiveAccount.mockResolvedValue({ user: { id: "test-user" } });
    mocks.isMaintenanceRestricted.mockReturnValue(false);
    mocks.getPersonalWorkspaceId.mockResolvedValue("personal-workspace");
    mocks.findMany.mockResolvedValue([
      {
        amount: { toString: () => "125000.50" },
        occurredOn: new Date("2026-12-17T00:00:00.000Z"),
        description: "Gaji",
        category: "Gaji",
        proofFileName: "slip.png",
      },
    ]);
  });

  it("returns a monthly Excel workbook scoped to the user's workspace and flow", async () => {
    const response = await exportPersonalTransactions(
      new Request("https://example.test/api/user/income/export?period=2026-12"),
      "income",
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(response.headers.get("content-disposition")).toContain(
      'filename="pemasukan-2026-12.xlsx"',
    );
    expect(
      Array.from(new Uint8Array(await response.arrayBuffer()).slice(0, 2)),
    ).toEqual([0x50, 0x4b]);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: "personal-workspace",
          type: "INCOME",
          occurredOn: {
            gte: new Date("2026-12-01T00:00:00.000Z"),
            lt: new Date("2027-01-01T00:00:00.000Z"),
          },
        },
      }),
    );
  });

  it("rejects malformed monthly periods before querying transactions", async () => {
    const response = await exportPersonalTransactions(
      new Request("https://example.test/api/user/expense/export?period=2026-13"),
      "expense",
    );

    expect(response.status).toBe(400);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
