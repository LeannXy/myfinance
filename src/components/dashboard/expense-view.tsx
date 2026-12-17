"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { Icon } from "@/components/ui/icon";
import {
  customCategoriesChangedEvent,
  readCustomCategories,
  type CustomCategory,
} from "@/lib/custom-categories";

type ExpenseRecord = {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
};

const categories = ["Semua", "Makan & kebutuhan", "Tagihan & rutin", "Transportasi", "Lainnya"];

const decemberExpenses: Omit<ExpenseRecord, "id">[] = [
  { date: "2026-12-15", description: "Belanja kebutuhan harian", category: "Makan & kebutuhan", amount: 485_000 },
  { date: "2026-12-14", description: "Sarapan dan kopi", category: "Makan & kebutuhan", amount: 245_000 },
  { date: "2026-12-13", description: "Belanja sayur dan buah", category: "Makan & kebutuhan", amount: 370_000 },
  { date: "2026-12-11", description: "Makan bersama keluarga", category: "Makan & kebutuhan", amount: 620_000 },
  { date: "2026-12-09", description: "Belanja mingguan", category: "Makan & kebutuhan", amount: 450_000 },
  { date: "2026-12-06", description: "Stok kebutuhan dapur", category: "Makan & kebutuhan", amount: 560_000 },
  { date: "2026-12-04", description: "Makan siang kantor", category: "Makan & kebutuhan", amount: 410_000 },
  { date: "2026-12-02", description: "Belanja bahan makanan", category: "Makan & kebutuhan", amount: 776_000 },
  { date: "2026-12-12", description: "Tagihan internet dan listrik", category: "Tagihan & rutin", amount: 920_000 },
  { date: "2026-12-10", description: "Iuran tempat tinggal", category: "Tagihan & rutin", amount: 450_000 },
  { date: "2026-12-08", description: "Paket data dan langganan", category: "Tagihan & rutin", amount: 350_000 },
  { date: "2026-12-05", description: "Tagihan air dan kebersihan", category: "Tagihan & rutin", amount: 520_000 },
  { date: "2026-12-01", description: "Langganan streaming", category: "Tagihan & rutin", amount: 252_000 },
  { date: "2026-12-10", description: "Isi BBM dan tol mingguan", category: "Transportasi", amount: 340_000 },
  { date: "2026-12-08", description: "Parkir dan transportasi", category: "Transportasi", amount: 200_000 },
  { date: "2026-12-07", description: "Ojek online", category: "Transportasi", amount: 260_000 },
  { date: "2026-12-04", description: "Transportasi harian", category: "Transportasi", amount: 300_000 },
  { date: "2026-12-02", description: "Servis ringan kendaraan", category: "Transportasi", amount: 324_000 },
  { date: "2026-12-14", description: "Perlengkapan alat tulis", category: "Lainnya", amount: 118_000 },
  { date: "2026-12-12", description: "Obat dan vitamin", category: "Lainnya", amount: 150_000 },
  { date: "2026-12-09", description: "Hadiah ulang tahun", category: "Lainnya", amount: 200_000 },
  { date: "2026-12-06", description: "Perawatan pribadi", category: "Lainnya", amount: 250_000 },
  { date: "2026-12-03", description: "Laundry", category: "Lainnya", amount: 150_000 },
  { date: "2026-12-01", description: "Kebutuhan rumah lainnya", category: "Lainnya", amount: 200_000 },
];

const otherMonthExpenses: Omit<ExpenseRecord, "id">[] = [
  { date: "2026-11-15", description: "Belanja kebutuhan bulanan", category: "Makan & kebutuhan", amount: 4_300_000 },
  { date: "2026-11-12", description: "Tagihan rutin bulanan", category: "Tagihan & rutin", amount: 2_900_000 },
  { date: "2026-11-08", description: "Transportasi November", category: "Transportasi", amount: 1_450_000 },
  { date: "2026-11-02", description: "Pengeluaran lainnya", category: "Lainnya", amount: 1_130_000 },
  { date: "2026-10-15", description: "Belanja kebutuhan bulanan", category: "Makan & kebutuhan", amount: 4_000_000 },
  { date: "2026-10-12", description: "Tagihan rutin bulanan", category: "Tagihan & rutin", amount: 2_600_000 },
  { date: "2026-10-08", description: "Transportasi Oktober", category: "Transportasi", amount: 1_400_000 },
  { date: "2026-10-02", description: "Pengeluaran lainnya", category: "Lainnya", amount: 1_100_000 },
];

const initialRecords: ExpenseRecord[] = [...decemberExpenses, ...otherMonthExpenses].map((record, index) => ({
  ...record,
  id: `expense-${index + 1}`,
}));

const historicalTrend: Record<string, number> = {
  "2026-07": 8_100_000,
  "2026-08": 9_000_000,
  "2026-09": 7_200_000,
};

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatCompactMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(amount);

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function formatPeriod(value: string, options: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat("id-ID", options).format(new Date(`${value}-01T12:00:00`));
}

function getToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getPreviousPeriod(period: string) {
  const [year, month] = period.split("-").map(Number);
  const date = new Date(year, month - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getCategoryColor(category: string) {
  if (category === "Makan & kebutuhan") return "#ba1a1a";
  if (category === "Tagihan & rutin") return "#373a37";
  if (category === "Transportasi") return "#bd9b57";
  return "#9a9b91";
}

export function ExpenseView() {
  const [records, setRecords] = useState(initialRecords);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [categoryStorageError, setCategoryStorageError] = useState("");
  const [period, setPeriod] = useState("2026-12");
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [search, setSearch] = useState("");
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [entryError, setEntryError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function syncCategories() {
      try {
        setCustomCategories(readCustomCategories());
        setCategoryStorageError("");
      } catch (error) {
        setCategoryStorageError(error instanceof Error ? error.message : "Gagal memuat kategori kustom.");
      }
    }

    syncCategories();
    window.addEventListener("storage", syncCategories);
    window.addEventListener(customCategoriesChangedEvent, syncCategories);
    return () => {
      window.removeEventListener("storage", syncCategories);
      window.removeEventListener(customCategoriesChangedEvent, syncCategories);
    };
  }, []);

  const availableCategories = useMemo(
    () => [
      ...new Set([
        ...categories.slice(1),
        ...customCategories.filter((category) => category.type === "expense").map((category) => category.name),
      ]),
    ],
    [customCategories],
  );
  const filterCategories = ["Semua", ...availableCategories];

  const periods = useMemo(
    () => [...new Set(records.map((record) => record.date.slice(0, 7)))].sort((a, b) => b.localeCompare(a)),
    [records],
  );
  const periodRecords = useMemo(
    () =>
      records
        .filter((record) => record.date.startsWith(period))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [period, records],
  );
  const visibleRecords = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("id-ID");
    return periodRecords.filter((record) => {
      const matchesCategory = categoryFilter === "Semua" || record.category === categoryFilter;
      const matchesSearch =
        !normalizedSearch ||
        `${record.description} ${record.category}`.toLocaleLowerCase("id-ID").includes(normalizedSearch);
      return matchesCategory && matchesSearch;
    });
  }, [categoryFilter, periodRecords, search]);

  const totalExpense = periodRecords.reduce((sum, record) => sum + record.amount, 0);
  const categoryTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const record of periodRecords) {
      totals.set(record.category, (totals.get(record.category) ?? 0) + record.amount);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [periodRecords]);
  const biggestCategory = categoryTotals[0];
  const routineBills = categoryTotals.find(([category]) => category === "Tagihan & rutin")?.[1] ?? 0;
  const previousTotal = records
    .filter((record) => record.date.startsWith(getPreviousPeriod(period)))
    .reduce((sum, record) => sum + record.amount, 0);
  const changePercentage = previousTotal
    ? Math.round(((totalExpense - previousTotal) / previousTotal) * 1000) / 10
    : null;
  const periodDate = new Date(`${period}-01T12:00:00`);
  const daysInMonth = new Date(periodDate.getFullYear(), periodDate.getMonth() + 1, 0).getDate();
  const trendPeriods = [...new Set([...Object.keys(historicalTrend), ...periods])]
    .sort((a, b) => a.localeCompare(b))
    .slice(-6);
  const trendData = trendPeriods.map((month) => {
    const periodTotal = records
      .filter((record) => record.date.startsWith(month))
      .reduce((sum, record) => sum + record.amount, 0);
    return {
      key: month,
      label: formatPeriod(month, { month: "short" }),
      amount: periodTotal || historicalTrend[month] || 0,
    };
  });
  const maxTrend = Math.max(...trendData.map((item) => item.amount), 1);
  const maxCategory = Math.max(...categoryTotals.map(([, amount]) => amount), 1);
  const savingsText =
    changePercentage === null
      ? `${periodRecords.length} catatan pada ${formatPeriod(period)}`
      : changePercentage <= 0
        ? `${Math.abs(changePercentage)}% lebih hemat dari bulan sebelumnya`
        : `${changePercentage}% lebih tinggi dari bulan sebelumnya`;

  function addExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const description = String(formData.get("description") ?? "").trim();
    const amount = Number(formData.get("amount"));
    const category = String(formData.get("category") ?? "");
    const date = String(formData.get("date") ?? "");

    if (!description || !Number.isFinite(amount) || amount <= 0 || !category || !date) {
      setEntryError("Lengkapi semua kolom dan masukkan nominal yang valid.");
      return;
    }

    setRecords((current) =>
      [
        { id: crypto.randomUUID(), date, description, category, amount },
        ...current,
      ].sort((a, b) => b.date.localeCompare(a.date)),
    );
    setPeriod(date.slice(0, 7));
    setCategoryFilter("Semua");
    setSearch("");
    setEntryError("");
    setNotice("Pengeluaran berhasil dicatat.");
    setIsEntryOpen(false);
    form.reset();
  }

  function openEntry() {
    setEntryError("");
    setIsEntryOpen(true);
  }

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-[#191a18]">
      <DashboardNavigation active="expense" onAddTransaction={openEntry} />

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 border-b border-[#e7e4dd] bg-[#f7f5f1]/90 backdrop-blur-md">
          <div className="mx-auto flex min-h-[68px] max-w-[1500px] items-center justify-between gap-3 px-5 sm:px-8 lg:px-10">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-[-0.03em] sm:text-xl">Pengeluaran</h1>
              <p className="hidden text-xs text-[#73766e] sm:block">
                Pantau belanja harian, tagihan rutin, dan transportasi
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <label className="flex h-10 items-center gap-2 rounded-full border border-[#d9d7d0] bg-white px-3 text-sm">
                <Icon className="size-4 text-[#73766e]" name="calendar" />
                <span className="sr-only">Pilih periode bulan</span>
                <select
                  aria-label="Pilih periode bulan"
                  className="max-w-[92px] cursor-pointer bg-transparent text-xs font-medium outline-none sm:max-w-none sm:text-sm"
                  onChange={(event) => setPeriod(event.target.value)}
                  value={period}
                >
                  {periods.map((value) => (
                    <option key={value} value={value}>{formatPeriod(value)}</option>
                  ))}
                </select>
              </label>
              <button
                className="hidden h-10 items-center gap-2 rounded-full bg-[#191a18] px-4 text-sm font-semibold text-white transition hover:bg-[#343630] sm:flex"
                onClick={openEntry}
                type="button"
              >
                <Icon className="size-4" name="plus" />
                Catat Pengeluaran
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] space-y-6 px-5 pb-24 pt-6 sm:px-8 sm:pb-10 lg:px-10 lg:pt-8">
          {notice && (
            <div
              className="flex items-center justify-between rounded-2xl border border-[#ecc9c5] bg-[#fff0ee] px-4 py-3 text-sm text-[#8f1d18]"
              role="status"
            >
              <span>{notice}</span>
              <button aria-label="Tutup pemberitahuan" className="p-1" onClick={() => setNotice("")} type="button">
                <Icon className="size-4" name="close" />
              </button>
            </div>
          )}
          {categoryStorageError && (
            <p className="rounded-xl border border-[#ecc9c5] bg-[#fff0ee] px-4 py-3 text-xs text-[#8f1d18]" role="alert">
              {categoryStorageError}
            </p>
          )}

          <section aria-label="Ringkasan pengeluaran" className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
            <article className="col-span-2 flex min-h-[148px] flex-col justify-between rounded-[24px] bg-[#191a18] p-5 text-white sm:col-span-1 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/65">Total pengeluaran</p>
                <Icon className="size-[18px] text-[#f07b70]" name="arrow-up-right" />
              </div>
              <div>
                <p className="text-[26px] font-semibold tracking-[-0.05em] sm:text-2xl">{formatMoney(totalExpense)}</p>
                <p className={`mt-1 text-[11px] ${changePercentage !== null && changePercentage <= 0 ? "text-[#a0f5c1]" : "text-white/60"}`}>
                  {savingsText}
                </p>
              </div>
            </article>

            <article className="flex min-h-[116px] flex-col justify-between rounded-[22px] border border-[#e7e4dd] bg-white p-4 sm:min-h-[148px] sm:p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#73766e]">Pos terbesar</p>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold tracking-[-0.04em] sm:text-2xl">{formatMoney(biggestCategory?.[1] ?? 0)}</p>
                <p className="mt-1 truncate text-[10px] text-[#73766e] sm:text-xs">
                  {biggestCategory
                    ? `${biggestCategory[0]} · ${Math.round((biggestCategory[1] / (totalExpense || 1)) * 100)}%`
                    : "Belum ada pengeluaran"}
                </p>
              </div>
            </article>

            <article className="flex min-h-[116px] flex-col justify-between rounded-[22px] border border-[#e7e4dd] bg-white p-4 sm:min-h-[148px] sm:p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#73766e]">Tagihan rutin</p>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold tracking-[-0.04em] sm:text-2xl">{formatMoney(routineBills)}</p>
                <p className="mt-1 truncate text-[10px] text-[#73766e] sm:text-xs">Listrik, internet, dan rutin</p>
              </div>
            </article>

            <article className="hidden min-h-[148px] flex-col justify-between rounded-[22px] border border-[#e7e4dd] bg-white p-5 xl:flex">
              <p className="text-xs text-[#73766e]">Rata-rata harian</p>
              <div>
                <p className="text-2xl font-semibold tracking-[-0.04em]">{formatMoney(totalExpense / daysInMonth)}</p>
                <p className="mt-1 text-xs text-[#73766e]">{periodRecords.length} transaksi keluar</p>
              </div>
            </article>
          </section>

          <section className="grid gap-4 xl:grid-cols-12">
            <article className="hidden rounded-[24px] border border-[#e7e4dd] bg-white p-5 sm:block sm:p-6 xl:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Tren pengeluaran 6 bulan</h2>
                  <p className="mt-1 text-xs text-[#73766e]">
                    Perbandingan total pengeluaran dalam enam bulan terakhir
                  </p>
                </div>
                {changePercentage !== null && changePercentage <= 0 && (
                  <span className="rounded-full bg-[#e6f4e9] px-3 py-1.5 text-[10px] font-semibold text-[#176b4a]">
                    {Math.abs(changePercentage)}% lebih hemat
                  </span>
                )}
              </div>
              {trendData.length > 0 ? (
                <div className="mt-6 grid h-[190px] grid-cols-6 items-end gap-3 border-b border-[#eeece6] px-2">
                  {trendData.map((item) => (
                    <div className="flex h-full flex-col items-center justify-end gap-2" key={item.key}>
                      <span className="text-[10px] text-[#73766e]">{formatCompactMoney(item.amount)}</span>
                      <div className="flex h-[145px] w-full items-end justify-center">
                        <div
                          aria-label={`${formatPeriod(item.key)}: ${formatMoney(item.amount)}`}
                          className={`w-full max-w-[42px] rounded-t-lg ${
                            item.key === period ? "bg-[#ba1a1a]" : "bg-[#f3d9d6]"
                          }`}
                          style={{ height: `${Math.max((item.amount / maxTrend) * 100, 4)}%` }}
                        />
                      </div>
                      <span className={`pb-2 text-xs ${item.key === period ? "font-semibold text-[#ba1a1a]" : "text-[#73766e]"}`}>
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message="Belum ada data tren pengeluaran." />
              )}
            </article>

            <article className="hidden rounded-[24px] border border-[#e7e4dd] bg-white p-5 xl:col-span-4 xl:flex xl:flex-col">
              <h2 className="text-base font-semibold">Pos pengeluaran</h2>
              <p className="mt-1 text-xs text-[#73766e]">Distribusi kategori {formatPeriod(period)}</p>
              {categoryTotals.length ? (
                <div className="mt-5 space-y-4">
                  {categoryTotals.map(([category, amount]) => (
                    <div key={category}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                        <span className="truncate font-medium">{category}</span>
                        <span className="shrink-0 text-[#73766e]">
                          {Math.round((amount / (totalExpense || 1)) * 100)}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#f0efe9]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: getCategoryColor(category),
                            width: `${(amount / maxCategory) * 100}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#73766e]">{formatMoney(amount)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message="Catat pengeluaran untuk melihat komposisi pos." />
              )}
            </article>
          </section>

          <section className="overflow-hidden rounded-[24px] border border-[#e7e4dd] bg-white">
            <div className="space-y-4 border-b border-[#eeece6] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold sm:text-lg">Riwayat dana keluar</h2>
                  <p className="mt-1 text-xs text-[#73766e]">{periodRecords.length} catatan · {formatPeriod(period)}</p>
                </div>
                <label className="flex h-10 w-full items-center gap-2 rounded-full border border-[#e4e2db] px-3 text-sm sm:w-[230px]">
                  <Icon className="size-4 shrink-0 text-[#85877f]" name="search" />
                  <span className="sr-only">Cari pengeluaran</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#85877f]"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Cari pengeluaran..."
                    value={search}
                  />
                </label>
              </div>
              <div aria-label="Filter kategori pengeluaran" className="flex gap-2 overflow-x-auto pb-1">
                {filterCategories.map((category) => (
                  <button
                    aria-pressed={categoryFilter === category}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-medium transition ${
                      categoryFilter === category
                        ? "bg-[#191a18] text-white"
                        : "border border-[#e4e2db] text-[#64675f] hover:bg-[#f7f5f1]"
                    }`}
                    key={category}
                    onClick={() => setCategoryFilter(category)}
                    type="button"
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#faf9f6] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#85877f]">
                  <tr>
                    <th className="px-6 py-3">Tanggal</th>
                    <th className="px-6 py-3">Keterangan</th>
                    <th className="px-6 py-3">Kategori</th>
                    <th className="px-6 py-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0efe9]">
                  {visibleRecords.map((record) => (
                    <tr className="text-sm" key={record.id}>
                      <td className="whitespace-nowrap px-6 py-4 text-xs text-[#73766e]">{formatDate(record.date)}</td>
                      <td className="px-6 py-4 font-medium">{record.description}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-2 rounded-full bg-[#f5f4ef] px-3 py-1.5 text-xs">
                          <span className="size-1.5 rounded-full" style={{ backgroundColor: getCategoryColor(record.category) }} />
                          {record.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right font-semibold text-[#ba1a1a]">
                        −{formatMoney(record.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleRecords.length === 0 && <EmptyState message="Tidak ada pengeluaran yang cocok dengan pencarian atau filter." />}
            </div>

            <div className="divide-y divide-[#f0efe9] sm:hidden">
              {visibleRecords.map((record) => (
                <article className="flex items-center justify-between gap-3 px-5 py-4" key={record.id}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: `${getCategoryColor(record.category)}18`, color: getCategoryColor(record.category) }}
                    >
                      <Icon className="size-[18px]" name="arrow-up-right" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{record.description}</p>
                      <p className="mt-1 truncate text-[11px] text-[#73766e]">
                        {formatDate(record.date)} · {record.category}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-right text-xs font-semibold text-[#ba1a1a]">−{formatMoney(record.amount)}</p>
                </article>
              ))}
              {visibleRecords.length === 0 && <EmptyState message="Tidak ada pengeluaran yang cocok dengan pencarian atau filter." />}
            </div>
          </section>

          <p className="text-center text-[10px] text-[#85877f]">
            Prototipe · data contoh dan catatan hanya tersedia selama halaman aktif
          </p>
        </main>
      </div>

      {isEntryOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end">
          <button
            aria-label="Tutup form pengeluaran"
            className="absolute inset-0 cursor-default bg-[#171815]/45"
            onClick={() => setIsEntryOpen(false)}
            type="button"
          />
          <section
            aria-labelledby="expense-form-title"
            aria-modal="true"
            className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-[#fbfaf7] p-5 shadow-2xl sm:h-full sm:max-h-none sm:max-w-[480px] sm:rounded-none sm:p-7"
            role="dialog"
          >
            <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-[#d9d7d0] sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#73766e]">Catatan baru</p>
                <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em]" id="expense-form-title">
                  Catat pengeluaran
                </h2>
                <p className="mt-1 text-xs text-[#73766e]">Tambahkan transaksi dana keluar.</p>
              </div>
              <button
                aria-label="Tutup form"
                className="flex size-9 items-center justify-center rounded-full border border-[#e4e2db] bg-white"
                onClick={() => setIsEntryOpen(false)}
                type="button"
              >
                <Icon className="size-4" name="close" />
              </button>
            </div>

            <form className="mt-7 space-y-5" onSubmit={addExpense}>
              <label className="block space-y-2">
                <span className="text-xs font-semibold">Keterangan belanja</span>
                <input
                  autoFocus
                  className="h-12 w-full rounded-xl border border-[#dedcd4] bg-white px-4 text-sm outline-none transition focus:border-[#ba1a1a]"
                  name="description"
                  placeholder="Contoh: Kopi dan makan siang"
                  required
                />
              </label>
              <label className="block space-y-2">
                <span className="text-xs font-semibold">Nominal (Rp)</span>
                <div className="flex h-12 items-center rounded-xl border border-[#dedcd4] bg-white px-4 focus-within:border-[#ba1a1a]">
                  <span className="mr-3 text-sm text-[#73766e]">Rp</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                    min="1"
                    name="amount"
                    placeholder="0"
                    required
                    type="number"
                  />
                </div>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-2">
                  <span className="text-xs font-semibold">Kategori</span>
                  <select
                    className="h-12 w-full rounded-xl border border-[#dedcd4] bg-white px-3 text-sm outline-none focus:border-[#ba1a1a]"
                    name="category"
                    required
                  >
                    {availableCategories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-semibold">Tanggal</span>
                  <input
                    className="h-12 w-full rounded-xl border border-[#dedcd4] bg-white px-3 text-sm outline-none focus:border-[#ba1a1a]"
                    defaultValue={getToday()}
                    name="date"
                    required
                    type="date"
                  />
                </label>
              </div>
              {entryError && <p className="text-xs text-[#b23c31]" role="alert">{entryError}</p>}
              <button
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#ba1a1a] text-sm font-semibold text-white transition hover:bg-[#971712]"
                type="submit"
              >
                <Icon className="size-4" name="check" />
                Simpan pengeluaran
              </button>
              <p className="text-center text-[10px] text-[#85877f]">Catatan hanya tersedia selama halaman ini aktif.</p>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="px-5 py-8 text-center text-xs text-[#85877f]">{message}</p>;
}
