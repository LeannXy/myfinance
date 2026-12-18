import writeExcelFile, { type FileContent, type Row, type Sheet } from "write-excel-file/node";
import { addExcelGridBorders, autoFitExcelColumns } from "@/lib/excel-layout";
import { authorizeGroupApi, getGroupMembership, isUuid } from "@/lib/groups/api-auth";
import { prisma } from "@/lib/db/prisma";

type RouteContext = { params: Promise<{ groupId: string }> };

function formatTransactionDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function statusLabel(status: string) {
  if (status === "APPROVED") return "Disetujui";
  if (status === "REJECTED") return "Ditolak";
  return "Menunggu";
}

export async function GET(request: Request, { params }: RouteContext) {
  const authorization = await authorizeGroupApi(request);
  if ("response" in authorization) return authorization.response;

  const { groupId } = await params;
  if (!isUuid(groupId)) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }
  const membership = await getGroupMembership(groupId, authorization.account.user.id);
  if (!membership) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }

  const group = await prisma.workspace.findFirst({
    where: { id: groupId, type: "GROUP", deletedAt: null },
    select: {
      name: true,
      transactions: {
        orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
        select: {
          type: true,
          amount: true,
          occurredOn: true,
          description: true,
          category: true,
          paymentMethod: true,
          note: true,
          reviewStatus: true,
          reviewNote: true,
          createdBy: { select: { name: true } },
          reviewedBy: { select: { name: true } },
        },
      },
    },
  });
  if (!group) {
    return Response.json({ error: "Group not found." }, { status: 404 });
  }

  const approvedIncome = group.transactions
    .filter((transaction) => transaction.reviewStatus === "APPROVED" && transaction.type === "INCOME")
    .reduce((sum, transaction) => sum + Number(transaction.amount.toString()), 0);
  const approvedExpense = group.transactions
    .filter((transaction) => transaction.reviewStatus === "APPROVED" && transaction.type === "EXPENSE")
    .reduce((sum, transaction) => sum + Number(transaction.amount.toString()), 0);
  const exportedAt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const summaryRows: Row[] = [
    [{ value: "LAPORAN KAS BERSAMA OTW", fontWeight: "bold", fontSize: 16, textColor: "#FFFFFF", backgroundColor: "#1A1C1D" }],
    [{ value: "Nama grup", fontWeight: "bold" }, group.name],
    [{ value: "Diekspor pada", fontWeight: "bold" }, exportedAt],
    [{ value: "Jumlah catatan", fontWeight: "bold" }, group.transactions.length],
    [{ value: "Pemasukan disetujui (Rp)", fontWeight: "bold" }, { value: approvedIncome, format: "#,##0" }],
    [{ value: "Pengeluaran disetujui (Rp)", fontWeight: "bold" }, { value: approvedExpense, format: "#,##0" }],
    [{ value: "Saldo disetujui (Rp)", fontWeight: "bold" }, { value: approvedIncome - approvedExpense, format: "#,##0" }],
    [{ value: "Catatan menunggu", fontWeight: "bold" }, group.transactions.filter((transaction) => transaction.reviewStatus === "PENDING").length],
  ];
  const historyRows: Row[] = [
    [
      { value: "Tanggal", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Catatan", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Kategori", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Jenis", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Nominal (Rp)", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Metode", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Dicatat oleh", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Status", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Dikonfirmasi oleh", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Catatan", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
      { value: "Catatan konfirmasi", fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#1A1C1D" },
    ],
    ...group.transactions.map((transaction) => [
      formatTransactionDate(transaction.occurredOn),
      transaction.description,
      transaction.category,
      transaction.type === "INCOME" ? "Kas masuk" : "Kas keluar",
      { value: Number(transaction.amount.toString()), format: "#,##0" },
      transaction.paymentMethod,
      transaction.createdBy.name,
      statusLabel(transaction.reviewStatus),
      transaction.reviewedBy?.name ?? "",
      transaction.note,
      transaction.reviewNote ?? "",
    ]),
  ];
  const formattedSummaryRows = addExcelGridBorders(summaryRows);
  const formattedHistoryRows = addExcelGridBorders(historyRows);
  const summaryColumns = autoFitExcelColumns(formattedSummaryRows);
  const historyColumns = autoFitExcelColumns(formattedHistoryRows);
  const sheets: Sheet<FileContent>[] = [
      {
        sheet: "Ringkasan",
        data: formattedSummaryRows,
        columns: summaryColumns,
        showGridLines: true,
      },
      {
        sheet: "Riwayat Catatan",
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
    ];
  const workbook = await writeExcelFile(sheets, { fontFamily: "Aptos", fontSize: 10 });
  const buffer = await workbook.toBuffer();
  const fileSlug = group.name
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() || "kas-bersama";
  const filename = `kas-bersama-${fileSlug}-${new Date().toISOString().slice(0, 10)}.xlsx`;

  return new Response(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
