import { describe, expect, it } from "vitest";
import { parseTransactionInput } from "@/lib/transactions/transaction-validation";

describe("parseTransactionInput", () => {
  it("normalizes a valid transaction while preserving decimal precision", () => {
    expect(
      parseTransactionInput({
        description: "  Belanja dapur  ",
        amount: "1250000.50",
        category: "  Makan & kebutuhan ",
        date: "2026-12-17",
      }),
    ).toEqual({
      success: true,
      data: {
        description: "Belanja dapur",
        amount: "1250000.50",
        category: "Makan & kebutuhan",
        date: "2026-12-17",
      },
    });
  });

  it.each([
    { amount: "0", date: "2026-12-17" },
    { amount: "-50", date: "2026-12-17" },
    { amount: "10.999", date: "2026-12-17" },
    { amount: "100000000000000", date: "2026-12-17" },
    { amount: "100", date: "2026-02-30" },
  ])("rejects invalid amount or calendar date: $amount / $date", ({ amount, date }) => {
    expect(
      parseTransactionInput({
        description: "Pengeluaran",
        amount,
        category: "Lainnya",
        date,
      }).success,
    ).toBe(false);
  });
});
