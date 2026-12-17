"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import {
  customCategoriesChangedEvent,
  readCustomCategories,
  type CustomCategory,
} from "@/lib/custom-categories";

type TransactionType = "income" | "expense";
type FilterType = "all" | TransactionType;

type Transaction = {
  id: string;
  date: string;
  description: string;
  category: string;
  type: TransactionType;
  amount: number;
};

const initialTransactions: Transaction[] = [
  {
    id: "1",
    date: "2026-12-15",
    description: "Belanja kebutuhan harian",
    category: "Makan & kebutuhan",
    type: "expense",
    amount: 485_000,
  },
  {
    id: "2",
    date: "2026-12-13",
    description: "Pembayaran proyek desain web",
    category: "Proyek lepas",
    type: "income",
    amount: 2_800_000,
  },
  {
    id: "3",
    date: "2026-12-12",
    description: "Tagihan internet & listrik",
    category: "Tagihan & rutin",
    type: "expense",
    amount: 920_000,
  },
  {
    id: "4",
    date: "2026-12-10",
    description: "Isi BBM & tol mingguan",
    category: "Transportasi",
    type: "expense",
    amount: 340_000,
  },
  {
    id: "5",
    date: "2026-12-08",
    description: "Dividen reksadana pasar uang",
    category: "Investasi",
    type: "income",
    amount: 700_000,
  },
  {
    id: "6",
    date: "2026-12-01",
    description: "Gaji bulanan utama",
    category: "Gaji",
    type: "income",
    amount: 15_000_000,
  },
];

const chartData = [
  { month: "Jul", income: 66, expense: 38 },
  { month: "Agu", income: 82, expense: 49 },
  { month: "Sep", income: 58, expense: 31 },
  { month: "Okt", income: 72, expense: 44 },
  { month: "Nov", income: 76, expense: 40 },
  { month: "Des", income: 92, expense: 48 },
];

const categoryBreakdown = [
  { label: "Makan & kebutuhan", share: 44, amount: 3_916_000, color: "#0d6c44" },
  { label: "Tagihan & rutin", share: 28, amount: 2_492_000, color: "#d85b42" },
  { label: "Transportasi", share: 16, amount: 1_424_000, color: "#c5a35b" },
  { label: "Lainnya", share: 12, amount: 1_068_000, color: "#b9b9ae" },
];

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

export function DashboardView() {
  const [transactions, setTransactions] = useState(initialTransactions);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [categoryStorageError, setCategoryStorageError] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [chartFilter, setChartFilter] = useState<FilterType>("all");
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [entryType, setEntryType] = useState<TransactionType>("expense");
  const [totals, setTotals] = useState({ income: 18_500_000, expense: 8_900_000 });
  const net = totals.income - totals.expense;
  const expenseRatio = Math.round((totals.expense / totals.income) * 100);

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

  const entryCategories = [
    ...(entryType === "income"
      ? ["Gaji", "Proyek lepas", "Investasi", "Bonus", "Lainnya"]
      : ["Makan & kebutuhan", "Tagihan & rutin", "Transportasi", "Lainnya"]),
    ...customCategories.filter((category) => category.type === entryType).map((category) => category.name),
  ];

  const visibleTransactions = useMemo(
    () => transactions.filter((transaction) => filter === "all" || transaction.type === filter),
    [filter, transactions],
  );

  function addTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const amount = Number(formData.get("amount"));
    const description = String(formData.get("description")).trim();
    const category = String(formData.get("category"));
    const date = String(formData.get("date"));

    if (!Number.isFinite(amount) || amount <= 0 || !description || !date) {
      return;
    }

    const transaction: Transaction = {
      id: crypto.randomUUID(),
      date,
      description,
      category,
      type: entryType,
      amount,
    };

    setTransactions((current) =>
      [transaction, ...current].sort((a, b) => b.date.localeCompare(a.date)),
    );
    setTotals((current) => ({
      ...current,
      [entryType]: current[entryType] + amount,
    }));
    setIsEntryOpen(false);
    event.currentTarget.reset();
  }

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-[#191a18]">
      <DashboardNavigation
        active="overview"
        onAddTransaction={() => setIsEntryOpen(true)}
        onIncomeClick={() => setFilter("income")}
        onExpenseClick={() => setFilter("expense")}
      />

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 border-b border-[#e7e4dd] bg-[#f7f5f1]/90 backdrop-blur-md">
          <div className="mx-auto flex h-[68px] max-w-[1500px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
            <a className="flex items-center gap-2 lg:hidden" href="#ringkasan">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#191a18] text-xs font-bold text-white">O</span>
              <span className="text-lg font-semibold tracking-[-0.06em]">OTW</span>
            </a>
            <div className="hidden items-center gap-2 text-xs text-[#8b8d85] sm:flex">
              <span>Ruang pribadi</span>
              <span>/</span>
              <span className="font-medium text-[#383a36]">Ringkasan</span>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <span className="hidden items-center gap-1.5 rounded-full border border-[#e1ded7] bg-white px-3 py-2 text-[10px] font-medium text-[#777a71] sm:inline-flex">
                <Icon className="size-3.5" name="shield" />
                Prototipe UI · data contoh
              </span>
              <Link
                href="/dashboard/pengaturan"
                aria-label="Pengaturan akun"
                className="flex size-9 items-center justify-center rounded-full border border-[#e4e0d9] bg-white text-xs font-semibold text-[#0d6c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                NP
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-5 pb-24 pt-7 sm:px-8 sm:pt-9 lg:px-10 lg:pb-12">
          <section id="ringkasan" className="scroll-mt-24">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0d6c44]">
                  Rabu, 16 Desember 2026
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-[-0.065em] sm:text-[38px]">
                  Ringkasan arus kas
                </h1>
                <p className="mt-2 text-sm text-[#74776f]">
                  Pantau keseimbangan pemasukan dan pengeluaran Anda.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button className="inline-flex items-center gap-2 rounded-xl border border-[#dedbd4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#4c4f49] transition hover:border-[#a8aaa1]">
                  <Icon className="size-4 text-[#7b7e76]" name="calendar" />
                  Desember 2026
                </button>
                <button
                  className="inline-flex items-center gap-2 rounded-xl bg-[#191a18] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0d6c44]"
                  onClick={() => setIsEntryOpen(true)}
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
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b8bbb3]">Selisih bersih</p>
                  <span className="flex size-8 items-center justify-center rounded-full bg-white/10">
                    <Icon className="size-4" name="wallet" />
                  </span>
                </div>
                <p className="mt-5 text-[26px] font-semibold tracking-[-0.06em] tabular-nums">{formatMoney(net)}</p>
                <p className="mt-2 text-[10px] text-[#b8bbb3]">+12% dibanding bulan lalu</p>
              </article>
              <SummaryCard
                accent="green"
                caption="Gaji & proyek selesai"
                icon="arrow-down-left"
                label="Pemasukan"
                value={`+${formatMoney(totals.income)}`}
              />
              <SummaryCard
                accent="red"
                caption="24 transaksi keluar"
                icon="arrow-up-right"
                label="Pengeluaran"
                value={`−${formatMoney(totals.expense)}`}
              />
              <article className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#898b83]">Rasio keluar</p>
                  <span className="flex size-8 items-center justify-center rounded-full bg-[#f5f2eb] text-[#797b72]">
                    <Icon className="size-4" name="pie" />
                  </span>
                </div>
                <p className="mt-5 text-[26px] font-semibold tracking-[-0.06em] tabular-nums">{expenseRatio}%</p>
                <p className="mt-2 text-[10px] text-[#777a71]">
                  {100 - expenseRatio}% tersimpan sebagai surplus
                </p>
              </article>
            </div>
          </section>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_0.85fr]">
            <section className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.03em]">Grafik pemasukan vs pengeluaran</h2>
                  <p className="mt-1 text-xs text-[#85877f]">Pergerakan 6 bulan terakhir · Juli–Desember 2026</p>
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
              <div className="mt-7 grid grid-cols-[34px_1fr] gap-3">
                <div className="flex h-[190px] flex-col justify-between pb-5 text-right text-[9px] text-[#a0a198]">
                  <span>20 jt</span><span>15 jt</span><span>10 jt</span><span>0</span>
                </div>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[165px] flex-col justify-between">
                    {[0, 1, 2, 3].map((line) => (
                      <span className="border-t border-dashed border-[#eeece7]" key={line} />
                    ))}
                  </div>
                  <div className="relative grid h-[190px] grid-cols-6 gap-2 sm:gap-5">
                    {chartData.map((item) => (
                      <div className="flex h-full flex-col items-center justify-end gap-2" key={item.month}>
                        <div className="flex h-[165px] w-full items-end justify-center gap-1 sm:gap-2">
                          {(chartFilter !== "expense") && (
                            <span
                              className="w-3 rounded-t-sm bg-[#0d6c44] transition-all sm:w-5"
                              style={{ height: `${item.income}%` }}
                            />
                          )}
                          {(chartFilter !== "income") && (
                            <span
                              className="w-3 rounded-t-sm bg-[#d85b42] transition-all sm:w-5"
                              style={{ height: `${item.expense}%` }}
                            />
                          )}
                        </div>
                        <span className="text-[9px] font-medium uppercase text-[#92948c]">{item.month}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex gap-4 pl-[47px] text-[10px] text-[#777a71]">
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
                  <p className="mt-1 text-xs text-[#85877f]">Distribusi kategori bulan ini</p>
                </div>
                <span className="rounded-full bg-[#fff3ee] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#b84636]">
                  Keluar
                </span>
              </div>
              <div className="mt-6 flex items-end justify-between">
                <span className="text-xs text-[#777a71]">Total pengeluaran</span>
                <span className="text-sm font-semibold tabular-nums">{formatMoney(totals.expense)}</span>
              </div>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-[#efeee9]">
                {categoryBreakdown.map((category) => (
                  <span
                    key={category.label}
                    style={{ backgroundColor: category.color, width: `${category.share}%` }}
                  />
                ))}
              </div>
              <div className="mt-5 space-y-4">
                {categoryBreakdown.map((category) => (
                  <div className="flex items-center justify-between gap-3" key={category.label}>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
                      <span className="truncate text-xs text-[#5f625b]">{category.label}</span>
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
            </section>
          </div>

          <section id="transaksi" className="mt-4 scroll-mt-24 overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
            <div className="flex flex-col justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-base font-semibold tracking-[-0.03em]">Catatan terbaru</h2>
                <p className="mt-1 text-xs text-[#85877f]">Pemasukan dan pengeluaran bulan ini</p>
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
                        Belum ada transaksi pada filter ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-[#efede8] px-5 py-3.5 text-[10px] text-[#85877f] sm:px-6">
              <span>Menampilkan {visibleTransactions.length} catatan · Data contoh</span>
              <button
                className="font-semibold text-[#191a18] transition hover:text-[#0d6c44]"
                onClick={() => setFilter("all")}
                type="button"
              >
                Reset filter
              </button>
            </div>
          </section>

          <p id="profil" className="mt-5 text-center text-[10px] text-[#9a9b94]">
            Prototipe UI · data hanya tersimpan sementara di browser dan akan direset saat halaman dimuat ulang.
          </p>
        </main>
      </div>

      {isEntryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#161713]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsEntryOpen(false);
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
                onClick={() => setIsEntryOpen(false)}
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
                    type="number"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#51544e]">Tanggal</span>
                  <input className="auth-input" defaultValue="2026-12-16" name="date" required type="date" />
                </label>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#51544e]">Kategori</span>
                <select
                  className="auth-input"
                  defaultValue={entryType === "income" ? "Gaji" : "Makan & kebutuhan"}
                  key={entryType}
                  name="category"
                >
                  {entryCategories.map((category) => <option key={category}>{category}</option>)}
                </select>
              </label>
              {categoryStorageError && <p className="text-xs text-[#b23c31]" role="alert">{categoryStorageError}</p>}
              <button
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#191a18] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#0d6c44]"
                type="submit"
              >
                Simpan catatan
                <Icon className="size-4" name="check" />
              </button>
              <p className="text-center text-[10px] leading-4 text-[#92948c]">
                Simulasi lokal, bukan disimpan ke database.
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
