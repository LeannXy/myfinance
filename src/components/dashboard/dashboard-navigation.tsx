"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";

type ActiveItem =
  | "overview"
  | "shared"
  | "income"
  | "expense"
  | "categories"
  | "settings";
type NavigationItem = {
  id: ActiveItem;
  label: string;
  icon: IconName;
  href: string;
};

const navigationItems: NavigationItem[] = [
  { id: "overview", label: "Ringkasan", icon: "grid", href: "/dashboard#ringkasan" },
  { id: "shared", label: "Kas Bersama", icon: "users", href: "/dashboard/kas-bersama" },
  { id: "income", label: "Pemasukan", icon: "arrow-down-left", href: "/dashboard/pemasukan" },
  { id: "expense", label: "Pengeluaran", icon: "arrow-up-right", href: "/dashboard/pengeluaran" },
  { id: "categories", label: "Kategori", icon: "pie", href: "/dashboard/kategori" },
  { id: "settings", label: "Pengaturan", icon: "settings", href: "/dashboard/pengaturan" },
];

type DashboardNavigationProps = {
  active: ActiveItem;
  onAddTransaction: () => void;
  userName?: string;
  addActionLabel?: string;
  onIncomeClick?: () => void;
  onExpenseClick?: () => void;
};

export function DashboardNavigation({
  active,
  onAddTransaction,
  userName,
  addActionLabel = "Catat transaksi baru",
  onIncomeClick,
  onExpenseClick,
}: DashboardNavigationProps) {
  const displayName = userName?.trim() || "Akun pribadi";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toLocaleUpperCase("id-ID");

  function renderItem(item: NavigationItem, compact = false) {
    const isActive = item.id === active;

    return (
      <Link
        aria-current={isActive ? "page" : undefined}
        className={
          compact
            ? `flex flex-col items-center gap-0.5 py-1 transition ${
                isActive ? "text-[#191a18]" : "text-[#85877f]"
              }`
            : `flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${
                isActive
                  ? "bg-black text-white font-semibold"
                  : "text-[#555952] hover:bg-[#f6f3f2] hover:text-[#191a18]"
              }`
        }
        href={item.href}
        key={item.id}
        onClick={
          item.id === "income" ? onIncomeClick :
          item.id === "expense" ? onExpenseClick :
          undefined
        }
      >
        <Icon className={compact ? "size-[18px]" : "size-[17px]"} name={item.icon} />
        <span className={compact ? "text-[9px] font-medium" : undefined}>
          {compact && item.id === "income" ? "Masuk" :
            compact && item.id === "expense" ? "Keluar" :
            compact && item.id === "shared" ? "Bersama" :
            item.label}
        </span>
      </Link>
    );
  }

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] shrink-0 flex-col justify-between border-r border-[#c4c7c9] bg-white p-6 lg:flex">
        <div className="flex flex-col gap-8">
          <Link className="flex items-center gap-2" href="/dashboard#ringkasan">
            <span className="flex size-9 items-center justify-center rounded-full bg-black text-white">
              <Icon className="size-[18px]" name="arrow-up-right" />
            </span>
            <span className="text-xl font-bold tracking-[-0.04em]">OTW</span>
          </Link>
          <nav aria-label="Menu utama" className="flex flex-col gap-1">
            {navigationItems.map((item) => renderItem(item))}
          </nav>
        </div>
        <div className="flex items-center gap-2 border-t border-[#c4c7c9] pt-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-[#f6f3f2] text-xs font-semibold text-[#444749]">
            {initials || "U"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1c1b1b]">{displayName}</p>
            <p className="text-[11px] text-[#444749]">USER</p>
          </div>
        </div>
      </aside>

      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-between border-t border-[#c4c7c9] bg-white px-4 pb-[max(env(safe-area-inset-bottom),0px)] lg:hidden"
      >
        {renderItem(navigationItems[0], true)}
        {renderItem(navigationItems[2], true)}
        <button
          aria-label={addActionLabel}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-black text-white"
          onClick={onAddTransaction}
          type="button"
        >
          <Icon className="size-[22px]" name="plus" />
        </button>
        {renderItem(navigationItems[3], true)}
        {renderItem(navigationItems[1], true)}
      </nav>
    </>
  );
}
