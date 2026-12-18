"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { authClient } from "@/lib/auth-client";

const navigation = [
  { id: "overview", href: "/admin", label: "System Overview", mobileLabel: "Overview", icon: "chart" as const },
  { id: "users", href: "/admin/users", label: "Pengguna", mobileLabel: "Pengguna", icon: "users" as const },
  { id: "audit", href: "/admin/audit", label: "Audit Trail", mobileLabel: "Audit Log", icon: "shield" as const },
  { id: "settings", href: "/admin/settings", label: "Pengaturan", mobileLabel: "Pengaturan", icon: "settings" as const },
];

type AdminPage = (typeof navigation)[number]["id"];

export function AdminLayout({
  activePage,
  children,
}: {
  activePage: AdminPage;
  children: ReactNode;
}) {
  const [selectedPage, setSelectedPage] = useState(activePage);
  const { data: session } = authClient.useSession();
  const adminName = session?.user.name || "Administrator";
  const adminEmail = session?.user.email || "";

  return (
    <div className="min-h-screen bg-[#fcf8f8] text-[#1c1b1b]">
      <aside className="fixed inset-y-0 z-30 hidden w-60 flex-col justify-between bg-[#141313] p-6 text-[#f4f0ef] lg:flex">
        <div>
          <a href="/admin" className="flex items-center gap-3" aria-label="OTW Admin Overview">
            <span className="flex size-9 items-center justify-center rounded-full bg-[#2a2a2a] text-white">
              <Icon name="shield" className="size-5" />
            </span>
            <span className="text-xl font-bold tracking-tight">OTW</span>
          </a>
          <span className="mt-3 inline-flex rounded-full bg-[#2a2a2a] px-2 py-1 font-mono text-xs tracking-wide text-[#84d8a6]">
            ADMIN MODE
          </span>

          <nav aria-label="Menu konsol admin" className="mt-10 flex flex-col gap-2">
            {navigation.map((item) => {
              const active = selectedPage === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setSelectedPage(item.id)}
                  className={`flex items-center gap-3 rounded-full px-4 py-3 text-sm transition-colors ${
                    active
                      ? "bg-[#2a2a2a] font-semibold text-white"
                      : "text-[#c4c7c9] hover:bg-[#2a2a2a] hover:text-white"
                  }`}
                >
                  <Icon name={item.icon} className="size-[18px]" />
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#2a2a2a] pt-5">
          <p className="truncate text-sm font-semibold">{adminName}</p>
          <p className="mt-1 truncate font-mono text-xs tracking-wide text-[#c4c7c9]">
            {adminEmail}
          </p>
        </div>
      </aside>

      <div className="lg:pl-60">{children}</div>

      <nav
        aria-label="Navigasi bawah admin"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around bg-[#141313] px-3 text-[#c4c7c9] lg:hidden"
      >
        {navigation.map((item) => {
          const active = selectedPage === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setSelectedPage(item.id)}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 text-[10px] ${active ? "text-white" : "hover:text-white"}`}
            >
              <Icon name={item.icon} className="size-5" />
              <span>{item.mobileLabel}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
