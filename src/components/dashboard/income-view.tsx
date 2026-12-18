"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { Icon } from "@/components/ui/icon";
import { useTransactionCategories } from "@/components/dashboard/use-transaction-categories";

type IncomeRecord = {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseIncomeRecord(value: unknown): IncomeRecord {
  if (!isRecord(value)) {
    throw new Error("Respons pemasukan dari server tidak valid.");
  }

  const amount = Number(value.amount);
  if (
    typeof value.id !== "string" ||
    typeof value.date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.date) ||
    typeof value.description !== "string" ||
    typeof value.category !== "string" ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    throw new Error("Respons pemasukan dari server tidak valid.");
  }

  return {
    id: value.id,
    date: value.date,
    description: value.description,
    category: value.category,
    amount,
  };
}

function parseIncomeRecords(value: unknown): IncomeRecord[] {
  if (!isRecord(value) || !Array.isArray(value.records)) {
    throw new Error("Respons pemasukan dari server tidak valid.");
  }
  return value.records.map(parseIncomeRecord);
}

async function getApiError(response: Response, fallback: string) {
  try {
    const payload: unknown = await response.json();
    if (isRecord(payload) && typeof payload.error === "string") {
      return payload.error;
    }
  } catch {
    // Use the status-based message below when the response has no JSON body.
  }
  return `${fallback} (HTTP ${response.status}).`;
}

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatCompactMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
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
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function getPreviousPeriod(period: string) {
  const [year, month] = period.split("-").map(Number);
  const date = new Date(year, month - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getCategoryColor(category: string) {
  if (category === "Gaji") return "#176b4a";
  if (category === "Proyek lepas") return "#c58d42";
  if (category === "Investasi") return "#7a83b8";
  if (category === "Bonus") return "#c66a57";
  return "#9a9b91";
}

export function IncomeView() {
  const [records, setRecords] = useState<IncomeRecord[]>([]);
  const [period, setPeriod] = useState(() => getToday().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [search, setSearch] = useState("");
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [entryError, setEntryError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const { categories: availableCategories, error: categoryStorageError } =
    useTransactionCategories("income");

  useEffect(() => {
    let active = true;

    async function loadIncome() {
      try {
        const response = await fetch("/api/user/income", { cache: "no-store" });
        if (!response.ok) {
          throw new Error(await getApiError(response, "Gagal memuat pemasukan"));
        }
        const loadedRecords = parseIncomeRecords(await response.json());
        if (active) {
          setRecords(loadedRecords);
          setLoadError("");
        }
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : "Gagal memuat pemasukan.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadIncome();
    return () => {
      active = false;
    };
  }, []);

  const filterCategories = ["Semua", ...availableCategories];

  const periods = useMemo(() => {
    const values = new Set([period, ...records.map((record) => record.date.slice(0, 7))]);
    return [...values].sort((a, b) => b.localeCompare(a));
  }, [period, records]);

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

  const totalIncome = periodRecords.reduce((sum, record) => sum + record.amount, 0);
  const categoryTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const record of periodRecords) {
      totals.set(record.category, (totals.get(record.category) ?? 0) + record.amount);
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [periodRecords]);
  const mainSource = categoryTotals[0];
  const previousTotal = records
    .filter((record) => record.date.startsWith(getPreviousPeriod(period)))
    .reduce((sum, record) => sum + record.amount, 0);
  const comparison = previousTotal
    ? Math.round(((totalIncome - previousTotal) / previousTotal) * 1000) / 10
    : null;
  const periodDate = new Date(`${period}-01T12:00:00`);
  const daysInMonth = new Date(periodDate.getFullYear(), periodDate.getMonth() + 1, 0).getDate();
  const trendPeriods = [...periods].sort((a, b) => a.localeCompare(b)).slice(-6);
  const trendData = trendPeriods.map((month) => ({
    key: month,
    label: formatPeriod(month, { month: "short" }),
    amount: records
      .filter((record) => record.date.startsWith(month))
      .reduce((sum, record) => sum + record.amount, 0),
  }));
  const maxTrend = Math.max(...trendData.map((item) => item.amount), 1);
  const maxCategory = Math.max(...categoryTotals.map(([, amount]) => amount), 1);

  async function addIncome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const description = String(formData.get("description") ?? "").trim();
    const amount = String(formData.get("amount") ?? "").trim();
    const category = String(formData.get("category") ?? "");
    const date = String(formData.get("date") ?? "");

    if (!description || !Number.isFinite(Number(amount)) || Number(amount) <= 0 || !category || !date) {
      setEntryError("Lengkapi semua kolom dan masukkan nominal yang valid.");
      return;
    }

    setIsSaving(true);
    setEntryError("");
    try {
      const response = await fetch("/api/user/income", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ description, amount, category, date }),
      });
      if (!response.ok) {
        throw new Error(await getApiError(response, "Gagal menyimpan pemasukan"));
      }

      const payload: unknown = await response.json();
      const record = isRecord(payload) ? parseIncomeRecord(payload.record) : null;
      if (!record) {
        throw new Error("Respons penyimpanan pemasukan dari server tidak valid.");
      }

      setRecords((current) =>
        [record, ...current].sort((a, b) => b.date.localeCompare(a.date)),
      );
      setPeriod(record.date.slice(0, 7));
      setCategoryFilter("Semua");
      setSearch("");
      setNotice("Pemasukan berhasil disimpan.");
      setIsEntryOpen(false);
      form.reset();
    } catch (error) {
      setEntryError(error instanceof Error ? error.message : "Gagal menyimpan pemasukan.");
    } finally {
      setIsSaving(false);
    }
  }

  function openEntry() {
    setEntryError("");
    setIsEntryOpen(true);
  }

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-[#191a18]">
      <DashboardNavigation active="income" onAddTransaction={openEntry} />

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 border-b border-[#e7e4dd] bg-[#f7f5f1]/90 backdrop-blur-md">
          <div className="mx-auto flex h-[68px] max-w-[1500px] items-center justify-between gap-3 px-5 sm:px-8 lg:px-10">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#73766e] sm:text-[11px]">
                Keuangan pribadi
              </p>
              <h1 className="truncate text-lg font-semibold tracking-[-0.03em] sm:text-xl">Pemasukan</h1>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <label className="flex h-10 items-center gap-2 rounded-full border border-[#d9d7d0] bg-white px-3 text-sm">
                <Icon className="size-4 text-[#73766e]" name="calendar" />
                <span className="sr-only">Pilih periode</span>
                <select
                  aria-label="Pilih periode"
                  className="max-w-[108px] cursor-pointer bg-transparent text-xs font-medium outline-none sm:max-w-none sm:text-sm"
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
                Catat pemasukan
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] space-y-6 px-5 pb-24 pt-6 sm:px-8 sm:pb-10 lg:px-10 lg:pt-8">
          {notice && (
            <div
              className="flex items-center justify-between rounded-2xl border border-[#b8d5c3] bg-[#edf6ef] px-4 py-3 text-sm text-[#24543a]"
              role="status"
            >
              <span>{notice}</span>
              <button aria-label="Tutup pemberitahuan" className="p-1" onClick={() => setNotice("")} type="button">
                <Icon className="size-4" name="close" />
              </button>
            </div>
          )}
          {loadError && (
            <p className="rounded-xl border border-[#ecc9c5] bg-[#fff0ee] px-4 py-3 text-xs text-[#8f1d18]" role="alert">
              {loadError}
            </p>
          )}
          {isLoading && <p className="text-xs text-[#73766e]" role="status">Memuat pemasukan...</p>}
          {categoryStorageError && (
            <p className="rounded-xl border border-[#ecc9c5] bg-[#fff0ee] px-4 py-3 text-xs text-[#8f1d18]" role="alert">
              {categoryStorageError}
            </p>
          )}

          <section aria-label="Ringkasan pemasukan" className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
            <article className="col-span-2 flex min-h-[148px] flex-col justify-between rounded-[24px] bg-[#191a18] p-5 text-white sm:p-6 xl:col-span-1">
              <div className="flex items-center justify-between">
                <p className="text-sm text-white/70">Total pemasukan</p>
                <span className="flex size-9 items-center justify-center rounded-full bg-white/10">
                  <Icon className="size-[18px]" name="arrow-down-left" />
                </span>
              </div>
              <div>
                <p className="text-[26px] font-semibold tracking-[-0.05em] sm:text-3xl">{formatMoney(totalIncome)}</p>
                <p className="mt-1 text-xs text-white/60">
                  {comparison === null
                    ? `${periodRecords.length} catatan pada ${formatPeriod(period)}`
                    : `${comparison >= 0 ? "+" : ""}${comparison}% dari bulan sebelumnya`}
                </p>
              </div>
            </article>

            <StatCard
              label="Sumber utama"
              value={formatMoney(mainSource?.[1] ?? 0)}
              detail={mainSource?.[0] ?? (isLoading ? "Memuat data..." : "Belum ada pemasukan")}
              icon="wallet"
            />
            <StatCard
              label="Sumber lainnya"
              value={formatMoney(totalIncome - (mainSource?.[1] ?? 0))}
              detail={`${Math.max(categoryTotals.length - 1, 0)} kategori lainnya`}
              icon="layers"
            />
            <StatCard
              label="Rata-rata per hari"
              value={formatMoney(totalIncome / daysInMonth)}
              detail={`${daysInMonth} hari pada ${formatPeriod(period, { month: "long" })}`}
              icon="chart"
            />
          </section>

          <section className="grid gap-4 xl:grid-cols-12">
            <article className="hidden rounded-[24px] border border-[#e7e4dd] bg-white p-5 sm:block sm:p-6 xl:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-base font-semibold">Tren pemasukan</p>
                  <p className="mt-1 text-xs text-[#73766e]">Pergerakan pemasukan selama enam bulan</p>
                </div>
                <span className="flex items-center gap-2 text-xs text-[#73766e]">
                  <span className="size-2 rounded-full bg-[#176b4a]" />
                  Pemasukan
                </span>
              </div>
              {trendData.length > 0 ? (
                <div className="mt-6 grid h-[190px] grid-cols-6 items-end gap-3 border-b border-[#eeece6] px-2">
                  {trendData.map((item) => (
                    <div className="flex h-full flex-col items-center justify-end gap-2" key={item.key}>
                      <span className="text-[10px] text-[#73766e]">{formatCompactMoney(item.amount)}</span>
                      <div className="flex h-[145px] w-full items-end justify-center">
                        <div
                          aria-label={`${formatPeriod(item.key)}: ${formatMoney(item.amount)}`}
                          className={`w-full max-w-[42px] rounded-t-lg transition-all ${
                            item.key === period ? "bg-[#176b4a]" : "bg-[#d9e7dd]"
                          }`}
                          style={{ height: `${Math.max((item.amount / maxTrend) * 100, 4)}%` }}
                        />
                      </div>
                      <span className={`pb-2 text-xs ${item.key === period ? "font-semibold text-[#176b4a]" : "text-[#73766e]"}`}>
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message="Belum ada data tren pemasukan." />
              )}
            </article>

            <article className="rounded-[24px] border border-[#e7e4dd] bg-white p-5 sm:p-6 xl:col-span-4">
              <div>
                <p className="text-base font-semibold">Komposisi sumber</p>
                <p className="mt-1 text-xs text-[#73766e]">Berdasarkan pemasukan {formatPeriod(period)}</p>
              </div>
              {categoryTotals.length ? (
                <div className="mt-5 space-y-4">
                  {categoryTotals.map(([category, amount]) => (
                    <div key={category}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                        <span className="flex min-w-0 items-center gap-2 font-medium">
                          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: getCategoryColor(category) }} />
                          <span className="truncate">{category}</span>
                        </span>
                        <span className="shrink-0 text-[#73766e]">{formatMoney(amount)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#f0efe9]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: getCategoryColor(category),
                            width: `${(amount / maxCategory) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message="Catat pemasukan untuk melihat komposisi sumber." />
              )}
              {categoryTotals.length > 0 && (
                <div className="mt-5 border-t border-[#eeece6] pt-4 text-xs text-[#73766e]">
                  Total <span className="float-right font-semibold text-[#191a18]">{formatMoney(totalIncome)}</span>
                </div>
              )}
            </article>
          </section>

          <section className="overflow-hidden rounded-[24px] border border-[#e7e4dd] bg-white">
            <div className="space-y-4 border-b border-[#eeece6] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Riwayat pemasukan</h2>
                  <p className="mt-1 text-xs text-[#73766e]">{periodRecords.length} catatan · {formatPeriod(period)}</p>
                </div>
                <label className="flex h-10 w-full items-center gap-2 rounded-full border border-[#e4e2db] px-3 text-sm sm:w-[230px]">
                  <Icon className="size-4 shrink-0 text-[#85877f]" name="search" />
                  <span className="sr-only">Cari pemasukan</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#85877f]"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Cari pemasukan..."
                    value={search}
                  />
                </label>
              </div>
              <div aria-label="Filter kategori" className="flex gap-2 overflow-x-auto pb-1">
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

            <div className="hidden sm:block">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#faf9f6] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#85877f]">
                  <tr>
                    <th className="px-6 py-3">Tanggal</th>
                    <th className="px-6 py-3">Sumber pemasukan</th>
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
                      <td className="whitespace-nowrap px-6 py-4 text-right font-semibold text-[#176b4a]">
                        +{formatMoney(record.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleRecords.length === 0 && (
                <EmptyState
                  message={isLoading ? "Memuat pemasukan..." : "Tidak ada pemasukan yang cocok dengan pencarian atau filter."}
                />
              )}
            </div>

            <div className="divide-y divide-[#f0efe9] sm:hidden">
              {visibleRecords.map((record) => (
                <article className="flex items-center justify-between gap-3 px-5 py-4" key={record.id}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: `${getCategoryColor(record.category)}18`, color: getCategoryColor(record.category) }}
                    >
                      <Icon className="size-[18px]" name="arrow-down-left" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{record.description}</p>
                      <p className="mt-1 text-[11px] text-[#73766e]">{formatDate(record.date)} · {record.category}</p>
                    </div>
                  </div>
                  <p className="shrink-0 text-right text-xs font-semibold text-[#176b4a]">+{formatMoney(record.amount)}</p>
                </article>
              ))}
              {visibleRecords.length === 0 && (
                <EmptyState
                  message={isLoading ? "Memuat pemasukan..." : "Tidak ada pemasukan yang cocok dengan pencarian atau filter."}
                />
              )}
            </div>
          </section>

          <p className="text-center text-[10px] text-[#85877f]">Pemasukan tersimpan di ruang kerja pribadi Anda.</p>
        </main>
      </div>

      {isEntryOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end">
          <button
            aria-label="Tutup form pemasukan"
            className="absolute inset-0 cursor-default bg-[#171815]/45"
            onClick={() => setIsEntryOpen(false)}
            type="button"
          />
          <section
            aria-labelledby="income-form-title"
            aria-modal="true"
            className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-[#fbfaf7] p-5 shadow-2xl sm:h-full sm:max-h-none sm:max-w-[480px] sm:rounded-none sm:p-7"
            role="dialog"
          >
            <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-[#d9d7d0] sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#73766e]">Catatan baru</p>
                <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em]" id="income-form-title">Catat pemasukan</h2>
                <p className="mt-1 text-xs text-[#73766e]">Tambahkan pemasukan ke ruang kerja pribadi Anda.</p>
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

            <form className="mt-7 space-y-5" onSubmit={addIncome}>
              <label className="block space-y-2">
                <span className="text-xs font-semibold">Sumber pemasukan</span>
                <input
                  autoFocus
                  className="h-12 w-full rounded-xl border border-[#dedcd4] bg-white px-4 text-sm outline-none transition focus:border-[#176b4a]"
                  name="description"
                  placeholder="Contoh: Gaji bulanan"
                  required
                />
              </label>
              <label className="block space-y-2">
                <span className="text-xs font-semibold">Nominal</span>
                <div className="flex h-12 items-center rounded-xl border border-[#dedcd4] bg-white px-4 focus-within:border-[#176b4a]">
                  <span className="mr-3 text-sm text-[#73766e]">Rp</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                    min="1"
                    name="amount"
                    placeholder="0"
                    required
                    step="0.01"
                    type="number"
                  />
                </div>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-2">
                  <span className="text-xs font-semibold">Kategori</span>
                  <select
                    className="h-12 w-full rounded-xl border border-[#dedcd4] bg-white px-3 text-sm outline-none focus:border-[#176b4a]"
                    defaultValue="Gaji"
                    name="category"
                    required
                  >
                    {availableCategories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label className="block space-y-2">
                  <span className="text-xs font-semibold">Tanggal</span>
                  <input
                    className="h-12 w-full rounded-xl border border-[#dedcd4] bg-white px-3 text-sm outline-none focus:border-[#176b4a]"
                    defaultValue={getToday()}
                    name="date"
                    required
                    type="date"
                  />
                </label>
              </div>
              {entryError && <p className="text-xs text-[#b23c31]" role="alert">{entryError}</p>}
              <button
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#191a18] text-sm font-semibold text-white transition hover:bg-[#343630] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving}
                type="submit"
              >
                {!isSaving && <Icon className="size-4" name="check" />}
                {isSaving ? "Menyimpan..." : "Simpan pemasukan"}
              </button>
              <p className="text-center text-[10px] text-[#85877f]">Data tersimpan di akun OTW Anda.</p>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: "wallet" | "layers" | "chart";
}) {
  return (
    <article className="flex min-h-[148px] flex-col justify-between rounded-[24px] border border-[#e7e4dd] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[#73766e] sm:text-sm">{label}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f4f3ee] text-[#4f554d]">
          <Icon className="size-4" name={icon} />
        </span>
      </div>
      <div className="min-w-0">
        <p className="truncate text-lg font-semibold tracking-[-0.04em] sm:text-2xl">{value}</p>
        <p className="mt-1 truncate text-[10px] text-[#73766e] sm:text-xs">{detail}</p>
      </div>
    </article>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="px-5 py-8 text-center text-xs text-[#85877f]">{message}</p>;
}
