"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { useTransactionCategories } from "@/components/dashboard/use-transaction-categories";
import type { PersonalDashboardSummary } from "@/lib/personal-dashboard-summary";

type TransactionType = "income" | "expense";
type FilterType = "all" | TransactionType;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

async function getApiError(response: Response, fallback: string) {
  try {
    const payload: unknown = await response.json();
    if (isRecord(payload) && typeof payload.error === "string") {
      return payload.error;
    }
  } catch {
    // Keep the status-based message for responses without JSON.
  }
  return `${fallback} (HTTP ${response.status}).`;
}

function parseDashboardSummary(value: unknown): PersonalDashboardSummary {
  if (
    !isRecord(value) ||
    typeof value.period !== "string" ||
    !/^\d{4}-\d{2}$/.test(value.period) ||
    !isRecord(value.totals) ||
    !Array.isArray(value.trends) ||
    !Array.isArray(value.categories) ||
    !Array.isArray(value.recentTransactions)
  ) {
    throw new Error("Respons ringkasan dashboard dari server tidak valid.");
  }

  const { totals } = value;
  if (
    !isFiniteNumber(totals.income) ||
    !isFiniteNumber(totals.expense) ||
    !isFiniteNumber(totals.incomeCount) ||
    !isFiniteNumber(totals.expenseCount)
  ) {
    throw new Error("Respons ringkasan dashboard dari server tidak valid.");
  }

  const trends = value.trends.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.period !== "string" ||
      typeof item.label !== "string" ||
      !isFiniteNumber(item.income) ||
      !isFiniteNumber(item.expense)
    ) {
      throw new Error("Data tren dashboard dari server tidak valid.");
    }
    return {
      period: item.period,
      label: item.label,
      income: item.income,
      expense: item.expense,
    };
  });
  const categories = value.categories.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.name !== "string" ||
      !isFiniteNumber(item.amount) ||
      !isFiniteNumber(item.share)
    ) {
      throw new Error("Data kategori dashboard dari server tidak valid.");
    }
    return { name: item.name, amount: item.amount, share: item.share };
  });
  const recentTransactions = value.recentTransactions.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
      typeof item.description !== "string" ||
      typeof item.category !== "string" ||
      (item.type !== "income" && item.type !== "expense") ||
      !isFiniteNumber(item.amount)
    ) {
      throw new Error("Data transaksi terbaru dari server tidak valid.");
    }
    const type: TransactionType =
      item.type === "income" ? "income" : "expense";
    return {
      id: item.id,
      date: item.date,
      description: item.description,
      category: item.category,
      type,
      amount: item.amount,
    };
  });

  return {
    period: value.period,
    totals: {
      income: totals.income,
      expense: totals.expense,
      incomeCount: totals.incomeCount,
      expenseCount: totals.expenseCount,
    },
    trends,
    categories,
    recentTransactions,
  };
}

async function fetchDashboardSummary(
  period: string,
  signal?: AbortSignal,
): Promise<PersonalDashboardSummary> {
  const response = await fetch(
    `/api/user/dashboard/summary?period=${encodeURIComponent(period)}`,
    { cache: "no-store", signal },
  );
  if (!response.ok) {
    throw new Error(await getApiError(response, "Gagal memuat ringkasan"));
  }
  return parseDashboardSummary(await response.json());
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

function getToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getCurrentPeriod() {
  return getToday().slice(0, 7);
}

function getRecentPeriods(period: string) {
  const selected = new Date(`${period}-01T12:00:00`);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(selected.getFullYear(), selected.getMonth() - index, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function formatPeriod(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}-01T12:00:00`));
}

function getCategoryColor(category: string, index: number) {
  if (category === "Makan & kebutuhan") return "#0d6c44";
  if (category === "Tagihan & rutin") return "#d85b42";
  if (category === "Transportasi") return "#c5a35b";
  return ["#7a83b8", "#b9b9ae", "#6f8f9b", "#c58d42"][index % 4];
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toLocaleUpperCase("id-ID") || "U";
}

export function DashboardView({ userName }: { userName: string }) {
  const [period, setPeriod] = useState(getCurrentPeriod);
  const [summary, setSummary] = useState<PersonalDashboardSummary | null>(null);
  const [loadedPeriod, setLoadedPeriod] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [chartFilter, setChartFilter] = useState<FilterType>("all");
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [entryType, setEntryType] = useState<TransactionType>("expense");
  const [entryError, setEntryError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const { categories: entryCategories, error: categoryStorageError } =
    useTransactionCategories(entryType);

  useEffect(() => {
    const controller = new AbortController();

    void fetchDashboardSummary(period, controller.signal)
      .then((loadedSummary) => {
        setSummary(loadedSummary);
        setLoadError("");
        setLoadedPeriod(period);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(
          error instanceof Error ? error.message : "Gagal memuat ringkasan.",
        );
        setLoadedPeriod(period);
      });

    return () => controller.abort();
  }, [period]);

  const dashboard =
    summary?.period === period ? summary : null;
  const isLoading = loadedPeriod !== period;
  const totals = dashboard?.totals ?? {
    income: 0,
    expense: 0,
    incomeCount: 0,
    expenseCount: 0,
  };
  const net = totals.income - totals.expense;
  const expenseRatio =
    totals.income > 0 ? Math.round((totals.expense / totals.income) * 100) : 0;
  const visibleTransactions = useMemo(
    () =>
      (dashboard?.recentTransactions ?? []).filter(
        (transaction) => filter === "all" || transaction.type === filter,
      ),
    [dashboard, filter],
  );
  const periods = useMemo(
    () => [...new Set([...getRecentPeriods(getCurrentPeriod()), period])].sort((a, b) => b.localeCompare(a)),
    [period],
  );
  const trends = dashboard?.trends ?? [];
  const maxTrend = Math.max(
    1,
    ...trends.flatMap((item) => [item.income, item.expense]),
  );
  const trendAxis = [
    maxTrend,
    Math.round(maxTrend * 0.66),
    Math.round(maxTrend * 0.33),
    0,
  ];
  const categoryBreakdown = dashboard?.categories ?? [];
  const statusLabel = loadError
    ? "Data tidak tersedia"
    : isLoading
      ? "Memuat data"
      : "Data tersinkron";

  async function addTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const amount = String(formData.get("amount") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const category = String(formData.get("category") ?? "");
    const date = String(formData.get("date") ?? "");

    if (
      !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0 ||
      !description ||
      !category ||
      !date
    ) {
      setEntryError("Lengkapi semua kolom dan masukkan nominal yang valid.");
      return;
    }

    setIsSaving(true);
    setEntryError("");
    try {
      const response = await fetch(`/api/user/${entryType}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount, description, category, date }),
      });
      if (!response.ok) {
        throw new Error(
          await getApiError(response, "Gagal menyimpan transaksi"),
        );
      }

      const savedPeriod = date.slice(0, 7);
      setIsEntryOpen(false);
      setNotice(
        entryType === "income"
          ? "Pemasukan berhasil disimpan."
          : "Pengeluaran berhasil disimpan.",
      );
      form.reset();

      if (savedPeriod !== period) {
        setPeriod(savedPeriod);
      } else {
        try {
          setSummary(await fetchDashboardSummary(savedPeriod));
          setLoadError("");
        } catch (error) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Transaksi tersimpan, tetapi ringkasan gagal dimuat ulang.",
          );
        }
      }
    } catch (error) {
      setEntryError(
        error instanceof Error ? error.message : "Gagal menyimpan transaksi.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function openEntry() {
    setEntryError("");
    setEntryType("expense");
    setIsEntryOpen(true);
  }

  function closeEntry() {
    setIsEntryOpen(false);
    setEntryError("");
  }

  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
  }).format(new Date());

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-[#191a18]">
      <DashboardNavigation
        active="overview"
        onAddTransaction={openEntry}
        onIncomeClick={() => setFilter("income")}
        onExpenseClick={() => setFilter("expense")}
        userName={userName}
      />

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 border-b border-[#e7e4dd] bg-[#f7f5f1]/90 backdrop-blur-md">
          <div className="mx-auto flex h-[68px] max-w-[1500px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
            <Link className="flex items-center gap-2 lg:hidden" href="/dashboard#ringkasan">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#191a18] text-xs font-bold text-white">O</span>
              <span className="text-lg font-semibold tracking-[-0.06em]">OTW</span>
            </Link>
            <div className="hidden items-center gap-2 text-xs text-[#8b8d85] sm:flex">
              <span>Ruang pribadi</span>
              <span>/</span>
              <span className="font-medium text-[#383a36]">Ringkasan</span>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <span className="hidden items-center gap-1.5 rounded-full border border-[#e1ded7] bg-white px-3 py-2 text-[10px] font-medium text-[#777a71] sm:inline-flex">
                <Icon className="size-3.5" name="shield" />
                {statusLabel}
              </span>
              <Link
                href="/dashboard/pengaturan"
                aria-label="Pengaturan akun"
                className="flex size-9 items-center justify-center rounded-full border border-[#e4e0d9] bg-white text-xs font-semibold text-[#0d6c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                {getInitials(userName)}
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-5 pb-24 pt-7 sm:px-8 sm:pt-9 lg:px-10 lg:pb-12">
          {notice && (
            <div
              className="mb-5 flex items-center justify-between rounded-xl border border-[#b8d5c3] bg-[#edf6ef] px-4 py-3 text-xs text-[#24543a]"
              role="status"
            >
              <span>{notice}</span>
              <button
                aria-label="Tutup pemberitahuan"
                className="p-1"
                onClick={() => setNotice("")}
                type="button"
              >
                <Icon className="size-4" name="close" />
              </button>
            </div>
          )}
          {loadError && (
            <p
              className="mb-5 rounded-xl border border-[#ecc9c5] bg-[#fff0ee] px-4 py-3 text-xs text-[#8f1d18]"
              role="alert"
            >
              {loadError}
            </p>
          )}

          <section id="ringkasan" className="scroll-mt-24">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0d6c44]">
                  {todayLabel}
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-[-0.065em] sm:text-[38px]">
                  Ringkasan arus kas
                </h1>
                <p className="mt-2 text-sm text-[#74776f]">
                  Pantau keseimbangan pemasukan dan pengeluaran Anda.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 rounded-xl border border-[#dedbd4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#4c4f49]">
                  <Icon className="size-4 text-[#7b7e76]" name="calendar" />
                  <span className="sr-only">Pilih periode ringkasan</span>
                  <select
                    aria-label="Pilih periode ringkasan"
                    className="max-w-[135px] bg-transparent outline-none"
                    onChange={(event) => setPeriod(event.target.value)}
                    value={period}
                  >
                    {periods.map((value) => (
                      <option key={value} value={value}>{formatPeriod(value)}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="inline-flex items-center gap-2 rounded-xl bg-[#191a18] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0d6c44]"
                  onClick={openEntry}
                  type="button"
                >
                  <Icon className="size-4" name="plus" />
                  <span className="hidden sm:inline">Catat transaksi</span>
                  <span className="sm:hidden">Catat</span>
                </button>
              </div>
            </div>

            <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-[#dfe8df] bg-[#f1f6ef] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0d6c44]">
                  <Icon className="size-[18px]" name="users" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Kelola keuangan bersama</h2>
                  <p className="mt-1 text-xs leading-5 text-[#6f756b]">
                    Buat kas grup baru atau gabung dengan kode undangan.
                  </p>
                </div>
              </div>
              <Link
                className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#cbdacb] bg-white px-4 py-2.5 text-xs font-semibold text-[#225c3c] transition hover:border-[#0d6c44] sm:self-auto"
                href="/dashboard/kas-bersama"
              >
                Buka kas bersama
                <Icon className="size-4" name="arrow-right" />
              </Link>
            </section>

            <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <article className="rounded-2xl bg-[#191a18] p-5 text-white sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b8bbb3]">Saldo bersih</p>
                  <span className="flex size-8 items-center justify-center rounded-full bg-white/10">
                    <Icon className="size-4" name="wallet" />
                  </span>
                </div>
                <p className="mt-5 text-[26px] font-semibold tracking-[-0.06em] tabular-nums">
                  {isLoading && !dashboard ? "Memuat..." : formatMoney(net)}
                </p>
                <p className="mt-2 text-[10px] text-[#b8bbb3]">{formatPeriod(period)}</p>
              </article>
              <SummaryCard
                accent="green"
                caption={`${totals.incomeCount} transaksi masuk`}
                icon="arrow-down-left"
                label="Pemasukan"
                value={isLoading && !dashboard ? "Memuat..." : `+${formatMoney(totals.income)}`}
              />
              <SummaryCard
                accent="red"
                caption={`${totals.expenseCount} transaksi keluar`}
                icon="arrow-up-right"
                label="Pengeluaran"
                value={isLoading && !dashboard ? "Memuat..." : `−${formatMoney(totals.expense)}`}
              />
              <article className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#898b83]">Rasio keluar</p>
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#f5f2eb] text-[#797b72]">
                    <Icon className="size-4" name="pie" />
                  </span>
                </div>
                <p className="mt-5 text-[26px] font-semibold tracking-[-0.06em] tabular-nums">
                  {isLoading && !dashboard ? "Memuat..." : `${expenseRatio}%`}
                </p>
                <p className="mt-2 text-[10px] text-[#777a71]">
                  {totals.income > 0
                    ? `${100 - expenseRatio}% saldo tersisa dari pemasukan`
                    : "Catat pemasukan untuk menghitung rasio"}
                </p>
              </article>
            </div>
          </section>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_0.85fr]">
            <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.03em]">Grafik pemasukan vs pengeluaran</h2>
                  <p className="mt-1 text-xs text-[#85877f]">
                    Pergerakan 6 bulan hingga {formatPeriod(period)}
                  </p>
                </div>
                <div aria-label="Filter grafik" className="flex w-fit rounded-full border border-[#e8e5de] bg-[#f8f7f4] p-1">
                  {([
                    ["all", "Semua"],
                    ["income", "Masuk"],
                    ["expense", "Keluar"],
                  ] as const).map(([value, label]) => (
                    <button
                      aria-pressed={chartFilter === value}
                      className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition ${
                        chartFilter === value ? "bg-[#191a18] text-white" : "text-[#777a71] hover:text-[#191a18]"
                      }`}
                      key={value}
                      onClick={() => setChartFilter(value)}
                      type="button"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-7 grid grid-cols-[44px_1fr] gap-3">
                <div className="flex h-[190px] flex-col justify-between pb-5 text-right text-[9px] text-[#a0a198]">
                  {trendAxis.map((value, index) => (
                    <span key={`${value}-${index}`}>{formatCompactMoney(value)}</span>
                  ))}
                </div>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[165px] flex-col justify-between">
                    {[0, 1, 2, 3].map((line) => (
                      <span className="border-t border-dashed border-[#eeece7]" key={line} />
                    ))}
                  </div>
                  <div className="relative grid h-[190px] grid-cols-6 gap-2 sm:gap-5">
                    {trends.map((item) => (
                      <div className="flex h-full flex-col items-center justify-end gap-2" key={item.period}>
                        <div className="flex h-[165px] w-full items-end justify-center gap-1 sm:gap-2">
                          {chartFilter !== "expense" && (
                            <span
                              aria-label={`${item.label}: pemasukan ${formatMoney(item.income)}`}
                              className="w-3 rounded-t-sm bg-[#0d6c44] transition-all sm:w-5"
                              style={{ height: `${(item.income / maxTrend) * 100}%` }}
                            />
                          )}
                          {chartFilter !== "income" && (
                            <span
                              aria-label={`${item.label}: pengeluaran ${formatMoney(item.expense)}`}
                              className="w-3 rounded-t-sm bg-[#d85b42] transition-all sm:w-5"
                              style={{ height: `${(item.expense / maxTrend) * 100}%` }}
                            />
                          )}
                        </div>
                        <span className={`text-[9px] font-medium uppercase ${
                          item.period === period ? "text-[#191a18]" : "text-[#92948c]"
                        }`}>
                          {item.label}
                        </span>
                      </div>
                    ))}
                    {!dashboard && !isLoading && (
                      <p className="absolute inset-0 flex items-center justify-center bg-white/80 text-xs text-[#85877f]">
                        Data grafik belum tersedia.
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex gap-4 pl-[57px] text-[10px] text-[#777a71]">
                <span className="inline-flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-[#0d6c44]" /> Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-[#d85b42]" /> Pengeluaran
                </span>
              </div>
            </section>

            <section id="kategori" className="scroll-mt-24 rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.03em]">Pos pengeluaran terbesar</h2>
                  <p className="mt-1 text-xs text-[#85877f]">Distribusi kategori {formatPeriod(period)}</p>
                </div>
                <span className="rounded-full bg-[#fff3ee] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#b84636]">
                  Keluar
                </span>
              </div>
              <div className="mt-6 flex items-end justify-between">
                <span className="text-xs text-[#777a71]">Total pengeluaran</span>
                <span className="text-sm font-semibold tabular-nums">{formatMoney(totals.expense)}</span>
              </div>
              {categoryBreakdown.length > 0 ? (
                <>
                  <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-[#efeee9]">
                    {categoryBreakdown.map((category, index) => (
                      <span
                        key={category.name}
                        style={{
                          backgroundColor: getCategoryColor(category.name, index),
                          width: `${category.share}%`,
                        }}
                      />
                    ))}
                  </div>
                  <div className="mt-5 space-y-4">
                    {categoryBreakdown.map((category, index) => (
                      <div className="flex items-center justify-between gap-3" key={category.name}>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: getCategoryColor(category.name, index) }}
                          />
                          <span className="truncate text-xs text-[#5f625b]">{category.name}</span>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="text-xs font-semibold tabular-nums">{category.share}%</span>
                          <span className="ml-2 hidden text-[10px] text-[#8c8e86] sm:inline">
                            {formatMoney(category.amount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-6 text-center text-xs text-[#85877f]">
                  {isLoading ? "Memuat kategori..." : "Belum ada pengeluaran pada periode ini."}
                </p>
              )}
            </section>
          </div>

          <section id="transaksi" className="mt-4 scroll-mt-24 overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
            <div className="flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-base font-semibold tracking-[-0.03em]">Catatan terbaru</h2>
                <p className="mt-1 text-xs text-[#85877f]">Transaksi terbaru di ruang kerja pribadi</p>
              </div>
              <div aria-label="Filter transaksi" className="flex w-fit rounded-full border border-[#e8e5de] bg-[#f8f7f4] p-1">
                {([
                  ["all", "Semua"],
                  ["income", "Pemasukan"],
                  ["expense", "Pengeluaran"],
                ] as const).map(([value, label]) => (
                  <button
                    aria-pressed={filter === value}
                    className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition ${
                      filter === value ? "bg-white text-[#191a18] shadow-sm" : "text-[#777a71] hover:text-[#191a18]"
                    }`}
                    key={value}
                    onClick={() => setFilter(value)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[690px] border-collapse text-left">
                <thead>
                  <tr className="border-y border-[#efede8] bg-[#faf9f6] text-[9px] font-semibold uppercase tracking-[0.12em] text-[#999b94]">
                    <th className="px-6 py-3.5">Tanggal</th>
                    <th className="px-4 py-3.5">Keterangan</th>
                    <th className="px-4 py-3.5">Kategori</th>
                    <th className="px-4 py-3.5">Arus</th>
                    <th className="px-6 py-3.5 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTransactions.length > 0 ? visibleTransactions.slice(0, 6).map((transaction) => (
                    <tr className="border-b border-[#f0eee9] last:border-0" key={transaction.id}>
                      <td className="whitespace-nowrap px-6 py-4 text-[11px] text-[#777a71]">
                        {formatDate(transaction.date)}
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-[#363934]">
                        {transaction.description}
                      </td>
                      <td className="px-4 py-4 text-[11px] text-[#777a71]">{transaction.category}</td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center gap-1.5 text-[10px] font-medium ${
                          transaction.type === "income" ? "text-[#0d6c44]" : "text-[#b84636]"
                        }`}>
                          <span className={`size-1.5 rounded-full ${
                            transaction.type === "income" ? "bg-[#0d6c44]" : "bg-[#d85b42]"
                          }`} />
                          {transaction.type === "income" ? "Pemasukan" : "Pengeluaran"}
                        </span>
                      </td>
                      <td className={`whitespace-nowrap px-6 py-4 text-right text-xs font-semibold tabular-nums ${
                        transaction.type === "income" ? "text-[#0d6c44]" : "text-[#363934]"
                      }`}>
                        {transaction.type === "income" ? "+" : "−"}{formatMoney(transaction.amount)}
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td className="px-6 py-10 text-center text-sm text-[#85877f]" colSpan={5}>
                        {isLoading
                          ? "Memuat transaksi..."
                          : loadError
                            ? "Transaksi belum dapat dimuat."
                            : "Belum ada transaksi pada filter ini."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-[#efede8] px-5 py-3.5 text-[10px] text-[#85877f] sm:px-6">
              <span>Menampilkan {visibleTransactions.length} transaksi terbaru</span>
              <button
                className="font-semibold text-[#191a18] transition hover:text-[#0d6c44]"
                onClick={() => setFilter("all")}
                type="button"
              >
                Reset filter
              </button>
            </div>
          </section>

          <p className="mt-5 text-center text-[10px] text-[#9a9b94]">
            Ringkasan dan transaksi dimuat dari database workspace pribadi Anda.
          </p>
        </main>
      </div>

      {isEntryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#161713]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEntry();
          }}
        >
          <section
            aria-labelledby="entry-title"
            aria-modal="true"
            className="w-full max-w-[480px] rounded-t-3xl border border-[#e7e4dd] bg-[#fcfbf8] p-5 shadow-2xl sm:rounded-3xl sm:p-7"
            role="dialog"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0d6c44]">
                  Catatan baru
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-[-0.05em]" id="entry-title">
                  Catat transaksi
                </h2>
              </div>
              <button
                aria-label="Tutup form"
                className="flex size-9 items-center justify-center rounded-full border border-[#e5e2dc] text-[#777a71] hover:bg-white"
                onClick={closeEntry}
                type="button"
              >
                <Icon className="size-4" name="close" />
              </button>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[#f0eee8] p-1">
              {([
                ["expense", "Pengeluaran"],
                ["income", "Pemasukan"],
              ] as const).map(([type, label]) => (
                <button
                  aria-pressed={entryType === type}
                  className={`rounded-lg py-2.5 text-xs font-semibold transition ${
                    entryType === type
                      ? type === "income" ? "bg-white text-[#0d6c44] shadow-sm" : "bg-white text-[#b84636] shadow-sm"
                      : "text-[#777a71]"
                  }`}
                  key={type}
                  onClick={() => setEntryType(type)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
            <form className="mt-5 space-y-4" onSubmit={addTransaction}>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#51544e]">Keterangan</span>
                <input className="auth-input" name="description" placeholder="Contoh: Belanja kebutuhan" required />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#51544e]">Nominal (Rp)</span>
                  <input
                    className="auth-input"
                    min="1"
                    name="amount"
                    placeholder="0"
                    required
                    step="0.01"
                    type="number"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#51544e]">Tanggal</span>
                  <input className="auth-input" defaultValue={getToday()} name="date" required type="date" />
                </label>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#51544e]">Kategori</span>
                <select
                  className="auth-input"
                  defaultValue={entryType === "income" ? "Gaji" : "Makan & kebutuhan"}
                  key={entryType}
                  name="category"
                  required
                >
                  {entryCategories.map((category) => <option key={category}>{category}</option>)}
                </select>
              </label>
              {categoryStorageError && (
                <p className="text-xs text-[#b23c31]" role="alert">{categoryStorageError}</p>
              )}
              {entryError && (
                <p className="text-xs text-[#b23c31]" role="alert">{entryError}</p>
              )}
              <button
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#191a18] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#0d6c44] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving}
                type="submit"
              >
                {isSaving ? "Menyimpan..." : "Simpan catatan"}
                {!isSaving && <Icon className="size-4" name="check" />}
              </button>
              <p className="text-center text-[10px] leading-4 text-[#92948c]">
                Catatan disimpan ke database workspace pribadi Anda.
              </p>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  accent,
  caption,
  icon,
  label,
  value,
}: {
  accent: "green" | "red";
  caption: string;
  icon: IconName;
  label: string;
  value: string;
}) {
  const isGreen = accent === "green";

  return (
    <article className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#898b83]">{label}</p>
        <span className={`flex size-8 items-center justify-center rounded-full ${
          isGreen ? "bg-[#eff6ef] text-[#0d6c44]" : "bg-[#fff2ee] text-[#ba3b2e]"
        }`}>
          <Icon className="size-4" name={icon} />
        </span>
      </div>
      <p className={`mt-5 text-[22px] font-semibold tracking-[-0.055em] tabular-nums ${
        isGreen ? "text-[#0d6c44]" : "text-[#ba3b2e]"
      }`}>
        {value}
      </p>
      <p className="mt-2 text-[10px] text-[#777a71]">{caption}</p>
    </article>
  );
}
