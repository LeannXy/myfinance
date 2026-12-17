"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import {
  categoryIconOptions,
  customCategoriesChangedEvent,
  readCustomCategories,
  saveCustomCategories,
  type CategoryFlow,
  type CustomCategory,
} from "@/lib/custom-categories";

type CategoryFilter = "all" | CategoryFlow;
type CategoryOrigin = "Bawaan" | "Kustom";

type CategoryItem = {
  id: string;
  name: string;
  type: CategoryFlow;
  origin: CategoryOrigin;
  icon: IconName;
  transactionCount: number;
  totalAmount: number;
};

const initialCategories: CategoryItem[] = [
  { id: "food", name: "Makan & Kebutuhan", type: "expense", origin: "Bawaan", icon: "pie", transactionCount: 12, totalAmount: 3_916_000 },
  { id: "utilities", name: "Tagihan & Utilitas", type: "expense", origin: "Bawaan", icon: "layers", transactionCount: 4, totalAmount: 2_492_000 },
  { id: "transport", name: "Transportasi", type: "expense", origin: "Bawaan", icon: "arrow-up-right", transactionCount: 5, totalAmount: 1_335_000 },
  { id: "salary", name: "Gaji & Honor", type: "income", origin: "Bawaan", icon: "wallet", transactionCount: 2, totalAmount: 14_500_000 },
  { id: "freelance", name: "Proyek Freelance", type: "income", origin: "Bawaan", icon: "grid", transactionCount: 3, totalAmount: 3_120_000 },
  { id: "subscriptions", name: "Hiburan & Langganan", type: "expense", origin: "Bawaan", icon: "calendar", transactionCount: 3, totalAmount: 610_000 },
  { id: "home", name: "Belanja Rumah", type: "expense", origin: "Kustom", icon: "wallet", transactionCount: 2, totalAmount: 547_000 },
  { id: "investment", name: "Dividen & Bunga", type: "income", origin: "Bawaan", icon: "chart", transactionCount: 2, totalAmount: 680_000 },
  { id: "health", name: "Kesehatan", type: "expense", origin: "Bawaan", icon: "shield", transactionCount: 1, totalAmount: 185_000 },
  { id: "education", name: "Pendidikan & Buku", type: "expense", origin: "Kustom", icon: "layers", transactionCount: 1, totalAmount: 215_000 },
  { id: "coffee", name: "Kopi & Nongkrong", type: "expense", origin: "Kustom", icon: "pie", transactionCount: 4, totalAmount: 320_000 },
  { id: "bonus", name: "Bonus & Hadiah", type: "income", origin: "Bawaan", icon: "check", transactionCount: 1, totalAmount: 200_000 },
];

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan saat memuat kategori.";
}

export function CategoryView() {
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [storageError, setStorageError] = useState("");
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [entryType, setEntryType] = useState<CategoryFlow>("expense");
  const [entryIcon, setEntryIcon] = useState<IconName>("pie");
  const [entryName, setEntryName] = useState("");
  const [entryError, setEntryError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function syncCategories() {
      try {
        setCustomCategories(readCustomCategories());
        setStorageError("");
      } catch (error) {
        setStorageError(getErrorMessage(error));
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

  const categories = useMemo<CategoryItem[]>(
    () => [
      ...initialCategories,
      ...customCategories.map((category) => ({
        ...category,
        origin: "Kustom" as const,
        transactionCount: 0,
        totalAmount: 0,
      })),
    ],
    [customCategories],
  );
  const expenseCategories = categories.filter((category) => category.type === "expense");
  const incomeCategories = categories.filter((category) => category.type === "income");
  const customCount = categories.filter((category) => category.origin === "Kustom").length;
  const builtinCount = categories.length - customCount;
  const mostActive = [...categories].sort((a, b) => b.transactionCount - a.transactionCount)[0];
  const filteredCategories = categories.filter((category) => {
    const matchesType = filter === "all" || category.type === filter;
    const matchesSearch = category.name.toLocaleLowerCase("id-ID").includes(search.trim().toLocaleLowerCase("id-ID"));
    return matchesType && matchesSearch;
  });

  function openEntry() {
    setEntryType("expense");
    setEntryIcon("pie");
    setEntryName("");
    setEntryError("");
    setIsEntryOpen(true);
  }

  function closeEntry() {
    setIsEntryOpen(false);
    setEntryError("");
  }

  function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = entryName.trim();
    if (!name) {
      setEntryError("Masukkan nama kategori.");
      return;
    }
    if (categories.some((category) => category.name.toLocaleLowerCase("id-ID") === name.toLocaleLowerCase("id-ID"))) {
      setEntryError("Nama kategori sudah digunakan.");
      return;
    }

    const newCategory: CustomCategory = {
      id: crypto.randomUUID(),
      name,
      type: entryType,
      icon: entryIcon,
    };
    const updatedCategories = [...customCategories, newCategory];

    try {
      saveCustomCategories(updatedCategories);
    } catch (error) {
      if (error instanceof DOMException) {
        setEntryError("Browser tidak dapat menyimpan kategori. Periksa ruang penyimpanan dan coba lagi.");
        return;
      }
      throw error;
    }

    setCustomCategories(updatedCategories);
    setNotice(`Kategori "${name}" berhasil ditambahkan.`);
    setIsEntryOpen(false);
  }

  const filterOptions: { key: CategoryFilter; label: string; count: number }[] = [
    { key: "all", label: "Semua", count: categories.length },
    { key: "expense", label: "Pengeluaran", count: expenseCategories.length },
    { key: "income", label: "Pemasukan", count: incomeCategories.length },
  ];

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-[#191a18]">
      <DashboardNavigation
        active="categories"
        addActionLabel="Tambah kategori baru"
        onAddTransaction={openEntry}
      />

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 border-b border-[#e7e4dd] bg-[#f7f5f1]/90 backdrop-blur-md">
          <div className="mx-auto flex min-h-[68px] max-w-[1500px] items-center justify-between gap-3 px-5 sm:px-8 lg:px-10">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-[-0.03em] sm:text-xl">Kategori</h1>
              <p className="hidden text-xs text-[#73766e] sm:block">
                Atur pos pemasukan dan pengeluaran agar pencatatan harian lebih rapi
              </p>
            </div>
            <button
              className="hidden h-10 items-center gap-2 rounded-full bg-[#191a18] px-4 text-sm font-semibold text-white transition hover:bg-[#343630] sm:flex"
              onClick={openEntry}
              type="button"
            >
              <Icon className="size-4" name="plus" />
              Tambah kategori
            </button>
            <button
              className="h-9 shrink-0 rounded-full bg-[#191a18] px-3 text-xs font-semibold text-white sm:hidden"
              onClick={openEntry}
              type="button"
            >
              + Tambah
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] space-y-5 px-4 pb-24 pt-5 sm:space-y-6 sm:px-8 sm:pb-10 sm:pt-7 lg:px-10">
          {notice && (
            <div className="flex items-center justify-between rounded-2xl border border-[#b8d5c3] bg-[#edf6ef] px-4 py-3 text-sm text-[#24543a]" role="status">
              <span>{notice}</span>
              <button aria-label="Tutup pemberitahuan" className="p-1" onClick={() => setNotice("")} type="button">
                <Icon className="size-4" name="close" />
              </button>
            </div>
          )}
          {storageError && (
            <p className="rounded-xl border border-[#ecc9c5] bg-[#fff0ee] px-4 py-3 text-xs text-[#8f1d18]" role="alert">
              {storageError}
            </p>
          )}

          <section aria-label="Ringkasan kategori" className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
            <article className="hidden min-h-[145px] flex-col justify-between rounded-[22px] bg-[#191a18] p-5 text-white xl:flex">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65">Total kategori</p>
                <Icon className="size-[18px] text-[#a0f5c1]" name="pie" />
              </div>
              <div>
                <p className="text-2xl font-semibold">{categories.length} Pos</p>
                <p className="mt-1 text-xs text-white/60">{builtinCount} Bawaan · {customCount} Kustom</p>
              </div>
            </article>
            <SummaryCard
              label="Pengeluaran"
              count={expenseCategories.length}
              detail="24 transaksi Des 2026"
              icon="arrow-up-right"
              color="expense"
            />
            <SummaryCard
              label="Pemasukan"
              count={incomeCategories.length}
              detail="8 transaksi Des 2026"
              icon="arrow-down-left"
              color="income"
            />
            <article className="hidden min-h-[145px] flex-col justify-between rounded-[22px] border border-[#e7e4dd] bg-white p-5 xl:flex">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#73766e]">Paling aktif</p>
                <Icon className="size-[18px] text-[#73766e]" name={mostActive?.icon ?? "pie"} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold">{mostActive?.name ?? "Belum ada kategori"}</p>
                <p className="mt-1 text-xs text-[#73766e]">{mostActive?.transactionCount ?? 0}x dicatat bulan ini</p>
              </div>
            </article>
          </section>

          <section aria-label="Filter dan pencarian kategori" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div aria-label="Filter tipe kategori" className="flex w-full gap-1 overflow-x-auto rounded-full border border-[#e4e2db] bg-white p-1 sm:w-auto" role="tablist">
              {filterOptions.map((option) => (
                <button
                  aria-selected={filter === option.key}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-medium transition sm:px-4 ${
                    filter === option.key
                      ? "bg-[#191a18] text-white"
                      : "text-[#64675f] hover:bg-[#f7f5f1]"
                  }`}
                  key={option.key}
                  onClick={() => setFilter(option.key)}
                  role="tab"
                  type="button"
                >
                  {option.label}
                  <span className="hidden sm:inline"> ({option.count})</span>
                </button>
              ))}
            </div>
            <label className="hidden h-10 w-full items-center gap-2 rounded-full border border-[#d9d7d0] bg-white px-3 sm:flex sm:w-[290px]">
              <Icon className="size-4 shrink-0 text-[#73766e]" name="search" />
              <span className="sr-only">Cari nama kategori</span>
              <input
                className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#85877f]"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama kategori..."
                value={search}
              />
            </label>
          </section>

          <section aria-label="Daftar kategori" className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {filteredCategories.map((category) => (
              <CategoryCard category={category} key={category.id} />
            ))}
            {filteredCategories.length === 0 && (
              <p className="col-span-full rounded-2xl border border-dashed border-[#d9d7d0] px-5 py-10 text-center text-sm text-[#73766e]">
                Tidak ada kategori yang cocok dengan pencarian.
              </p>
            )}
          </section>
          <p className="text-center text-[10px] text-[#85877f]">
            Kategori kustom tersimpan di browser dan tersedia pada form pemasukan serta pengeluaran.
          </p>
        </main>
      </div>

      {isEntryOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end">
          <button
            aria-label="Tutup form kategori"
            className="absolute inset-0 cursor-default bg-[#171815]/45"
            onClick={closeEntry}
            type="button"
          />
          <section
            aria-labelledby="category-form-title"
            aria-modal="true"
            className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-[#fbfaf7] p-5 shadow-2xl sm:h-full sm:max-h-none sm:max-w-[480px] sm:rounded-none sm:p-7"
            role="dialog"
          >
            <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-[#d9d7d0] sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#73766e]">Kelola pos</p>
                <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em]" id="category-form-title">Tambah kategori</h2>
                <p className="mt-1 text-xs text-[#73766e]">Kategori kustom dapat dipilih saat mencatat transaksi.</p>
              </div>
              <button
                aria-label="Tutup form"
                className="flex size-9 items-center justify-center rounded-full border border-[#e4e2db] bg-white"
                onClick={closeEntry}
                type="button"
              >
                <Icon className="size-4" name="close" />
              </button>
            </div>

            <form className="mt-6 space-y-5" onSubmit={addCategory}>
              <fieldset>
                <legend className="mb-2 text-xs font-semibold">Tipe kategori</legend>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    aria-pressed={entryType === "expense"}
                    className={`h-11 rounded-full border text-xs font-semibold transition ${
                      entryType === "expense"
                        ? "border-[#ba1a1a] bg-[#fff0ee] text-[#8f1d18]"
                        : "border-[#dedcd4] bg-white text-[#73766e]"
                    }`}
                    onClick={() => setEntryType("expense")}
                    type="button"
                  >
                    Pengeluaran
                  </button>
                  <button
                    aria-pressed={entryType === "income"}
                    className={`h-11 rounded-full border text-xs font-semibold transition ${
                      entryType === "income"
                        ? "border-[#176b4a] bg-[#edf6ef] text-[#24543a]"
                        : "border-[#dedcd4] bg-white text-[#73766e]"
                    }`}
                    onClick={() => setEntryType("income")}
                    type="button"
                  >
                    Pemasukan
                  </button>
                </div>
              </fieldset>

              <label className="block space-y-2">
                <span className="text-xs font-semibold">Nama kategori</span>
                <input
                  autoFocus
                  className="h-12 w-full rounded-xl border border-[#dedcd4] bg-white px-4 text-sm outline-none transition focus:border-[#191a18]"
                  onChange={(event) => setEntryName(event.target.value)}
                  placeholder="Contoh: Kopi dan jajan"
                  value={entryName}
                />
              </label>

              <fieldset>
                <legend className="mb-2 text-xs font-semibold">Pilih ikon</legend>
                <div className="grid grid-cols-4 gap-2">
                  {categoryIconOptions.map((option) => (
                    <button
                      aria-label={`Pilih ikon ${option.label}`}
                      aria-pressed={entryIcon === option.name}
                      className={`flex h-11 items-center justify-center rounded-xl border transition ${
                        entryIcon === option.name
                          ? "border-[#191a18] bg-[#f0efe9] text-[#191a18]"
                          : "border-[#dedcd4] bg-white text-[#73766e]"
                      }`}
                      key={option.name}
                      onClick={() => setEntryIcon(option.name)}
                      type="button"
                    >
                      <Icon className="size-[18px]" name={option.name} />
                    </button>
                  ))}
                </div>
              </fieldset>

              {entryError && <p className="text-xs text-[#b23c31]" role="alert">{entryError}</p>}
              <button
                className="h-12 w-full rounded-full bg-[#191a18] text-sm font-semibold text-white transition hover:bg-[#343630]"
                type="submit"
              >
                Simpan kategori
              </button>
            </form>

            <p className="mt-5 text-[10px] leading-5 text-[#85877f]">
              Kategori tersimpan lokal dan akan muncul pada form pemasukan atau pengeluaran berikutnya.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  count,
  detail,
  icon,
  color,
}: {
  label: string;
  count: number;
  detail: string;
  icon: IconName;
  color: "income" | "expense";
}) {
  const tone = color === "income" ? "text-[#176b4a]" : "text-[#ba1a1a]";
  return (
    <article className="flex min-h-[106px] flex-col justify-between rounded-[20px] border border-[#e7e4dd] bg-white p-4 sm:min-h-[145px] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#73766e] sm:text-xs">{label}</p>
        <Icon className={`size-[18px] ${tone}`} name={icon} />
      </div>
      <div>
        <p className={`text-xl font-semibold tracking-[-0.04em] sm:text-2xl ${tone}`}>{count} Pos</p>
        <p className="mt-1 hidden text-xs text-[#73766e] sm:block">{detail}</p>
      </div>
    </article>
  );
}

function CategoryCard({ category }: { category: CategoryItem }) {
  const isIncome = category.type === "income";
  const iconTone = isIncome
    ? "bg-[#dff4e5] text-[#176b4a]"
    : "bg-[#fde5e2] text-[#ba1a1a]";
  const amountTone = isIncome ? "text-[#176b4a]" : "text-[#ba1a1a]";

  return (
    <article className="rounded-[20px] border border-[#e7e4dd] bg-white p-4 transition hover:border-[#c5c6bf] sm:rounded-[22px] sm:p-5">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${iconTone}`}>
            <Icon className="size-[18px]" name={category.icon} />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold">{category.name}</h3>
            <p className="mt-0.5 truncate text-[10px] text-[#73766e] sm:text-xs">
              {category.type === "income" ? "Pemasukan" : "Pengeluaran"}
              <span className="sm:hidden"> · {category.origin}</span>
            </p>
          </div>
        </div>
        <span className={`hidden shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium sm:inline-flex ${
          category.origin === "Kustom" ? "bg-[#f0efe9] text-[#5f625b]" : "bg-[#f7f5f1] text-[#73766e]"
        }`}>
          {category.origin}
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#eeece6] pt-3">
        <span className="text-[10px] text-[#73766e] sm:text-xs">{category.transactionCount} transaksi</span>
        <span className={`text-xs font-semibold tabular-nums sm:text-sm ${amountTone}`}>{formatMoney(category.totalAmount)}</span>
      </div>
    </article>
  );
}
