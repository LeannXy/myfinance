"use client";

import { useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/admin-layout";
import { Icon } from "@/components/ui/icon";

const categories = ["Semua", "Aksi Admin", "Keamanan", "Kas Bersama"] as const;
type AuditCategory = (typeof categories)[number];
type AuditLog = {
  id: string;
  time: string;
  actor: string;
  action: string;
  target: string;
  category: Exclude<AuditCategory, "Semua">;
  status: "Tercatat" | "Peringatan" | "Berhasil";
};

const auditLogs: AuditLog[] = [
  {
    id: "LOG-318",
    time: "16 Des · 10:22",
    actor: "Raka Wijaya (Admin)",
    action: "Lihat detail akun pengguna",
    target: "Nadya Pratama · USR-001",
    category: "Aksi Admin",
    status: "Tercatat",
  },
  {
    id: "LOG-317",
    time: "16 Des · 09:45",
    actor: "Sistem Keamanan",
    action: "3x percobaan sandi salah",
    target: "rendi.k@contoh.id · IP 103.18.xx",
    category: "Keamanan",
    status: "Peringatan",
  },
  {
    id: "LOG-316",
    time: "16 Des · 08:15",
    actor: "Dimas Wijaya",
    action: "Gabung grup Kas Bersama",
    target: "Grup Kontrakan Mawar",
    category: "Kas Bersama",
    status: "Berhasil",
  },
  {
    id: "LOG-315",
    time: "15 Des · 17:30",
    actor: "Raka Wijaya (Admin)",
    action: "Tangguhkan akun pengguna",
    target: "Rendi Kusuma · USR-005",
    category: "Aksi Admin",
    status: "Peringatan",
  },
  {
    id: "LOG-314",
    time: "15 Des · 14:10",
    actor: "Nadya Pratama",
    action: "Selesaikan patungan grup",
    target: "Grup Liburan Bali · 6 anggota",
    category: "Kas Bersama",
    status: "Berhasil",
  },
];

function AuditStatus({ status }: { status: AuditLog["status"] }) {
  const warning = status === "Peringatan";

  return (
    <span
      className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
        warning
          ? "bg-[#ffdad6] text-[#93000a]"
          : "bg-[#a0f5c1] text-[#002111]"
      }`}
    >
      {status}
    </span>
  );
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function AdminAuditView() {
  const [activeCategory, setActiveCategory] = useState<AuditCategory>("Semua");
  const [search, setSearch] = useState("");

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return auditLogs.filter((log) => {
      const matchesCategory =
        activeCategory === "Semua" || log.category === activeCategory;
      const matchesSearch =
        !query ||
        [log.actor, log.action, log.target].some((value) =>
          value.toLocaleLowerCase().includes(query),
        );
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search]);

  function exportLogs() {
    const rows = [
      ["ID", "Waktu", "Aktor", "Kejadian", "Target", "Kategori", "Status"],
      ...filteredLogs.map((log) => [
        log.id,
        log.time,
        log.actor,
        log.action,
        log.target,
        log.category,
        log.status,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "otw-audit-log-demo.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AdminLayout activePage="audit">
      <header className="sticky top-0 z-20 hidden min-h-20 items-center justify-between gap-6 border-b border-[#c4c7c9] bg-[#fcf8f8] px-8 py-4 lg:flex">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Audit Trail</h1>
          <p className="mt-1 text-sm text-[#444749]">
            Jejak perubahan akun, aktivitas admin, dan keamanan sistem OTW
          </p>
        </div>
        <button
          type="button"
          onClick={exportLogs}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
        >
          <svg
            aria-hidden="true"
            className="size-[18px]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v3h14v-3" />
          </svg>
          Ekspor Log
        </button>
      </header>

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-[#141313] px-4 text-white lg:hidden">
        <div className="flex items-center gap-3">
          <Icon name="shield" className="size-5 text-[#84d8a6]" />
          <div>
            <h1 className="text-base font-semibold">Audit Log</h1>
            <p className="font-mono text-[10px] tracking-wide text-[#c4c7c9]">
              318 KEJADIAN · 30 HARI
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#2a2a2a] px-2.5 py-1 font-mono text-[10px] text-[#84d8a6]">
          TERISOLASI
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 p-4 pb-24 sm:p-6 lg:gap-6 lg:p-8">
        <section
          aria-label="Ringkasan audit log"
          className="grid grid-cols-2 items-stretch gap-3 lg:grid-cols-4 lg:gap-4"
        >
          <article className="hidden flex-col justify-between gap-2 rounded-2xl bg-[#c4eed5] p-5 text-[#002111] lg:flex">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-wide text-[#444749]">
                TOTAL LOG (30 HARI)
              </span>
              <Icon name="calendar" className="size-[18px] text-[#444749]" />
            </div>
            <p className="text-3xl font-bold tabular-nums">318</p>
            <p className="text-sm text-[#444749]">+19 kejadian hari ini</p>
          </article>
          <article className="flex flex-col justify-between gap-2 rounded-2xl border border-[#c4c7c9] bg-white p-4 lg:p-5">
            <span className="font-mono text-[10px] tracking-wide text-[#444749]">
              AKSI ADMIN
            </span>
            <p className="text-2xl font-bold tabular-nums lg:text-3xl">24</p>
            <p className="text-xs text-[#444749] lg:text-sm">
              Moderasi &amp; verifikasi akun
            </p>
          </article>
          <article className="flex flex-col justify-between gap-2 rounded-2xl border border-[#c4c7c9] bg-white p-4 lg:p-5">
            <span className="font-mono text-[10px] tracking-wide text-[#444749]">
              KEAMANAN
            </span>
            <p className="text-2xl font-bold tabular-nums text-[#ba1a1a] lg:text-3xl">
              3
            </p>
            <p className="text-xs text-[#444749] lg:text-sm">
              Percobaan login gagal
            </p>
          </article>
          <article className="hidden flex-col justify-between gap-2 rounded-2xl border border-[#c4c7c9] bg-[#f0f3f0] p-5 lg:flex">
            <span className="font-mono text-[10px] tracking-wide text-[#444749]">
              INTEGRITAS LOG
            </span>
            <p className="text-3xl font-bold tabular-nums text-[#0d6c44]">
              100%
            </p>
            <p className="text-sm text-[#444749]">
              Tidak ada anomali catatan
            </p>
          </article>
        </section>

        <section
          aria-label="Filter kategori log"
          className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
        >
          <div
            className="flex items-center gap-1 overflow-x-auto rounded-full border border-[#c4c7c9] bg-white p-1"
            role="tablist"
            aria-label="Kategori audit"
          >
            {categories.map((category) => {
              const selected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(category)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    selected
                      ? "bg-[#0d6c44] text-white"
                      : "text-[#444749] hover:bg-[#f6f3f2]"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <label className="hidden w-full max-w-sm items-center gap-2 rounded-full border border-[#c4c7c9] bg-white px-4 py-2.5 lg:flex">
            <Icon name="search" className="size-[18px] text-[#444749]" />
            <span className="sr-only">Cari log audit</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari aktor, target, atau kejadian..."
              className="w-full border-0 bg-transparent p-0 text-sm outline-none placeholder:text-[#747779] focus:ring-0"
            />
          </label>
        </section>

        <section className="hidden overflow-hidden rounded-2xl border border-[#c4c7c9] bg-white p-5 lg:block lg:p-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="border-b border-[#c4c7c9] font-mono text-[10px] tracking-wide text-[#444749]">
                <tr>
                  <th scope="col" className="py-3 pr-4 font-medium">WAKTU</th>
                  <th scope="col" className="px-4 py-3 font-medium">AKTOR</th>
                  <th scope="col" className="px-4 py-3 font-medium">KEJADIAN &amp; TARGET</th>
                  <th scope="col" className="px-4 py-3 font-medium">KATEGORI</th>
                  <th scope="col" className="py-3 pl-4 text-right font-medium">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e2e1]">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="text-sm">
                    <td className="whitespace-nowrap py-4 pr-4 font-mono text-xs text-[#444749]">
                      {log.time}
                    </td>
                    <td className="px-4 py-4 font-medium">{log.actor}</td>
                    <td className="px-4 py-4">
                      <p className="font-semibold">{log.action}</p>
                      <p className="mt-1 text-xs text-[#444749]">{log.target}</p>
                    </td>
                    <td className="px-4 py-4">
                      <span className="whitespace-nowrap rounded-full border border-[#c4c7c9] bg-[#f6f3f2] px-2.5 py-1 text-xs">
                        {log.category}
                      </span>
                    </td>
                    <td className="py-4 pl-4 text-right">
                      <AuditStatus status={log.status} />
                    </td>
                  </tr>
                ))}
                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-[#444749]">
                      Tidak ada log yang cocok dengan filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-label="Daftar audit log" className="flex flex-col gap-3 lg:hidden">
          {filteredLogs.map((log) => (
            <article
              key={log.id}
              className="flex flex-col gap-3 rounded-2xl border border-[#c4c7c9] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{log.action}</p>
                  <p className="mt-1 truncate text-xs text-[#444749]">{log.target}</p>
                </div>
                <AuditStatus status={log.status} />
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[#e5e2e1] pt-3">
                <span className="min-w-0 truncate text-xs text-[#444749]">{log.actor}</span>
                <time className="shrink-0 font-mono text-[10px] text-[#444749]">
                  {log.time}
                </time>
              </div>
            </article>
          ))}
          {filteredLogs.length === 0 && (
            <p className="rounded-2xl border border-[#c4c7c9] bg-white px-4 py-8 text-center text-sm text-[#444749]">
              Tidak ada log yang cocok dengan filter.
            </p>
          )}
        </section>

        <p className="text-xs leading-5 text-[#444749]">
          Tampilan prototipe menggunakan data demonstrasi dan belum terhubung ke audit log backend.
        </p>
      </main>
    </AdminLayout>
  );
}
