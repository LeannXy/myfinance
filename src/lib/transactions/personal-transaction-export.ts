import "server-only";

import writeExcelFile, {
  type FileContent,
  type Row,
  type Sheet,
} from "write-excel-file/node";
import {
  getActiveAccount,
  isMaintenanceRestricted,
} from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";
import { addExcelGridBorders, autoFitExcelColumns } from "@/lib/excel-layout";
import { getPersonalWorkspaceId } from "@/lib/transactions/personal-workspace";

type PersonalTransactionFlow = "income" | "expense";

function formatTransactionDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function formatPeriod(period: string) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${period}-01T00:00:00.000Z`));
}

export async function exportPersonalTransactions(
  request: Request,
  flow: PersonalTransactionFlow,
) {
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

  const period = new URL(request.url).searchParams.get("period") ?? "";
  const monthMatch = /^(\d{4})-(\d{2})$/.exec(period);
  const year = monthMatch ? Number(monthMatch[1]) : 0;
  const month = monthMatch ? Number(monthMatch[2]) : 0;
  if (!monthMatch || month < 1 || month > 12 || year < 1) {
    return Response.json({ error: "Period must use YYYY-MM format." }, { status: 400 });
  }

  const start = new Date(`${period}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const records = await prisma.financeTransaction.findMany({
    where: {
      workspaceId,
      type: flow === "income" ? "INCOME" : "EXPENSE",
      occurredOn: { gte: start, lt: end },
    },
    orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
    select: {
      amount: true,
      occurredOn: true,
      description: true,
      category: true,
      proofFileName: true,
    },
  });

  const total = records.reduce(
    (sum, record) => sum + Number(record.amount.toString()),
    0,
  );
  const exportedAt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const title =
    flow === "income" ? "LAPORAN PEMASUKAN PRIBADI" : "LAPORAN PENGELUARAN PRIBADI";
  const summaryRows: Row[] = [
    [
      {
        value: title,
        fontWeight: "bold",
        fontSize: 16,
        textColor: "#FFFFFF",
        backgroundColor: "#191A18",
      },
    ],
    [{ value: "Periode", fontWeight: "bold" }, formatPeriod(period)],
    [{ value: "Jumlah catatan", fontWeight: "bold" }, records.length],
    [
      { value: "Total (Rp)", fontWeight: "bold" },
      { value: total, format: "#,##0.00" },
    ],
    [{ value: "Diekspor pada", fontWeight: "bold" }, exportedAt],
  ];

  const headerStyle = {
    fontWeight: "bold" as const,
    textColor: "#FFFFFF",
    backgroundColor: "#191A18",
  };
  const historyRows: Row[] = [
    [
      { value: "Tanggal", ...headerStyle },
      { value: "Keterangan", ...headerStyle },
      { value: "Kategori", ...headerStyle },
      { value: "Nominal (Rp)", ...headerStyle },
      { value: "Foto bukti", ...headerStyle },
    ],
    ...records.map((record) => [
      formatTransactionDate(record.occurredOn),
      record.description,
      record.category,
      { value: Number(record.amount.toString()), format: "#,##0.00" },
      record.proofFileName ?? "",
    ]),
  ];
  const formattedSummaryRows = addExcelGridBorders(summaryRows);
  const formattedHistoryRows = addExcelGridBorders(historyRows);
  const summaryColumns = autoFitExcelColumns(formattedSummaryRows);
  const historyColumns = autoFitExcelColumns(formattedHistoryRows);

  const workbook = await writeExcelFile(
    [
      {
        sheet: "Ringkasan",
        data: formattedSummaryRows,
        columns: summaryColumns,
        showGridLines: true,
      },
      {
        sheet: "Riwayat",
        data: formattedHistoryRows,
        columns: historyColumns,
        autoFilter: {
          from: { row: 1, column: 1 },
          to: { row: formattedHistoryRows.length, column: historyColumns.length },
        },
        stickyRowsCount: 1,
        orientation: "landscape",
        showGridLines: true,
      },
    ] satisfies Sheet<FileContent>[],
    { fontFamily: "Aptos", fontSize: 10 },
  );
  const buffer = await workbook.toBuffer();
  const fileName = `${flow === "income" ? "pemasukan" : "pengeluaran"}-${period}.xlsx`;

  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "private, no-store",
    },
  });
}
