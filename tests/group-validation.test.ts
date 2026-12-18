import { describe, expect, it } from "vitest";
import {
  normalizeInviteCode,
  parseGroupCreateInput,
  parseGroupTransactionInput,
  parseReviewInput,
} from "@/lib/groups/validation";
import { formatRupiahInput, parseRupiahInput } from "@/lib/groups/money";

describe("shared group input validation", () => {
  it("formats and parses rupiah amount inputs with Indonesian thousand separators", () => {
    expect(formatRupiahInput("1250000")).toBe("1.250.000");
    expect(parseRupiahInput("1.250.000")).toBe("1250000");
    expect(formatRupiahInput("")).toBe("");
  });

  it("normalizes valid invite codes and rejects malformed codes", () => {
    expect(normalizeInviteCode("  ksk-123456 ")).toBe("KSK-123456");
    expect(normalizeInviteCode("KSK-12/456")).toBeNull();
  });

  it("accepts group settings with an optional monthly target", () => {
    expect(
      parseGroupCreateInput({
        name: "  Rumah Bersama ",
        monthlyTarget: "250000.50",
        contributionCycle: "monthly",
      }),
    ).toEqual({
      name: "Rumah Bersama",
      description: "Ruang kas bersama untuk keluarga dan rekan.",
      monthlyTarget: "250000.50",
      contributionCycle: "MONTHLY",
    });
    expect(parseGroupCreateInput({ name: "Rumah", monthlyTarget: "-1" })).toBeNull();
  });

  it("requires a real date and a matching image signature for transaction proofs", () => {
    const transaction = {
      title: "Setoran kas",
      amount: "125000",
      type: "income",
      category: "Iuran keluarga",
      date: "2026-12-18",
      proof: {
        fileName: "proof.png",
        imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
      },
    };

    expect(parseGroupTransactionInput(transaction)).toMatchObject({
      title: "Setoran kas",
      amount: "125000",
      type: "income",
      category: "Iuran keluarga",
      date: "2026-12-18",
      proof: { mimeType: "image/png" },
    });
    expect(parseGroupTransactionInput({ ...transaction, category: " " })).toBeNull();
    expect(parseGroupTransactionInput({ ...transaction, category: undefined })).toMatchObject({
      type: "income",
    });
    expect(parseGroupTransactionInput({ ...transaction, date: "2026-02-30" })).toBeNull();
    expect(
      parseGroupTransactionInput({
        ...transaction,
        proof: { fileName: "proof.png", imageDataUrl: "data:image/png;base64,YWJj" },
      }),
    ).toBeNull();
  });

  it("accepts only explicit approval decisions", () => {
    expect(parseReviewInput({ status: "APPROVED", reviewNote: "Sesuai bukti." })).toEqual({
      status: "APPROVED",
      reviewNote: "Sesuai bukti.",
    });
    expect(parseReviewInput({ status: "PENDING" })).toBeNull();
  });
});
