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

  it("accepts a correctly signed optional PNG proof", () => {
      expect(
        parseTransactionInput({
          description: "Belanja",
          amount: "25000",
          category: "Makan & kebutuhan",
          date: "2026-12-17",
          proof: {
            fileName: "struk.png",
            imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
          },
        }),
      ).toEqual({
        success: true,
        data: {
          description: "Belanja",
          amount: "25000",
          category: "Makan & kebutuhan",
          date: "2026-12-17",
          proof: {
            fileName: "struk.png",
            mimeType: "image/png",
            base64: "iVBORw0KGgo=",
          },
        },
      });
  });

  it.each([
      {
        fileName: "struk.png",
        imageDataUrl: "data:image/png;base64,Zm9v",
      },
      {
        fileName: "struk.gif",
        imageDataUrl: "data:image/gif;base64,R0lGODlh",
      },
      {
        fileName: "struk.png",
        imageDataUrl: "data:image/png;base64,%",
      },
  ])("rejects an invalid transaction proof", (proof) => {
      expect(
        parseTransactionInput({
          description: "Belanja",
          amount: "25000",
          category: "Makan & kebutuhan",
          date: "2026-12-17",
          proof,
        }).success,
      ).toBe(false);
  });

  it("rejects a proof larger than 5 MB", () => {
      const bytes = Buffer.alloc(5 * 1024 * 1024 + 1);
      bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
      const imageDataUrl = `data:image/png;base64,${bytes.toString("base64")}`;

      expect(
        parseTransactionInput({
          description: "Belanja",
          amount: "25000",
          category: "Makan & kebutuhan",
          date: "2026-12-17",
          proof: { fileName: "struk.png", imageDataUrl },
        }).success,
      ).toBe(false);
  });
});
