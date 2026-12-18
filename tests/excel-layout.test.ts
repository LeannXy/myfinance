import { describe, expect, it } from "vitest";
import {
  addExcelGridBorders,
  autoFitExcelColumns,
} from "@/lib/excel-layout";

describe("Excel layout helpers", () => {
  it("sizes each column to its longest value with a readable width cap", () => {
    expect(
      autoFitExcelColumns([
        ["Tanggal", "Keterangan"],
        ["18 Des 2026", "Belanja harian"],
        ["19 Des 2026", "x".repeat(80)],
      ]),
    ).toEqual([{ width: 13 }, { width: 56 }]);
  });

  it("keeps thin borders on filled cells and fills blank cells in each row", () => {
    const formatted = addExcelGridBorders([
      [{ value: "Tanggal", backgroundColor: "#191A18" }, "Keterangan"],
      ["18 Des 2026"],
    ]);

    expect(formatted[0][0]).toMatchObject({
      value: "Tanggal",
      backgroundColor: "#191A18",
      borderColor: "#D5D9DE",
      borderStyle: "thin",
    });
    expect(formatted[1][1]).toMatchObject({
      value: "",
      borderColor: "#D5D9DE",
      borderStyle: "thin",
    });
  });
});
