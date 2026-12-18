import type { Cell, Row } from "write-excel-file/node";

function getCellText(cell: Row[number]) {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return cell.toISOString();
  if (typeof cell === "object" && "value" in cell) {
    return cell.value === undefined ? "" : String(cell.value);
  }
  return String(cell);
}

export function autoFitExcelColumns(
  rows: Row[],
  { minWidth = 12, maxWidth = 56, padding = 2 } = {},
) {
  const columnCount = rows.reduce(
    (max, row) => Math.max(max, row.length),
    0,
  );

  return Array.from({ length: columnCount }, (_, columnIndex) => {
    const contentWidth = rows.reduce((max, row) => {
      const lineWidth = getCellText(row[columnIndex])
        .split(/\r?\n/)
        .reduce((longest, line) => Math.max(longest, line.length), 0);
      return Math.max(max, lineWidth + padding);
    }, minWidth);

    return { width: Math.min(maxWidth, contentWidth) };
  });
}

function addCellGridBorder(cell: Cell): Cell {
  const cellStyle = {
    borderColor: "#D5D9DE",
    borderStyle: "thin" as const,
    wrap: true,
    alignVertical: "center" as const,
  };

  if (cell === null || cell === undefined) {
    return { value: "", ...cellStyle };
  }
  if (cell instanceof Date) {
    return { value: cell, ...cellStyle };
  }
  if (typeof cell === "object") {
    return { ...cell, ...cellStyle } as Cell;
  }
  if (typeof cell === "string") {
    return { value: cell, ...cellStyle };
  }
  if (typeof cell === "number") {
    return { value: cell, ...cellStyle };
  }
  return { value: cell, ...cellStyle };
}

export function addExcelGridBorders(rows: Row[]): Row[] {
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 0);

  return rows.map((row) =>
    Array.from({ length: columnCount }, (_, columnIndex) =>
      addCellGridBorder(row[columnIndex]),
    ),
  );
}
