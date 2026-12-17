"use client";

import { useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/admin-layout";
import { Icon } from "@/components/ui/icon";

type UserMode = "pribadi" | "bersama";
type UserFilter = "all" | UserMode;

const users: {
  id: number;
  name: string;
  joined: string;
  activity: string;
  mode: UserMode;
  time: string;
}[] = [
  {
    id: 1,
    name: "Dimas Wijaya",
    joined: "16 Des 2026, 10:15",
    activity: "Bergabung ke Kas Bersama",
    mode: "bersama",
    time: "10:15",
  },
  {
    id: 2,
    name: "Sari Wulandari",
    joined: "16 Des 2026, 08:40",
    activity: "Membuat kategori kustom",
    mode: "pribadi",
    time: "08:40",
  },
  {
    id: 3,
    name: "Fajar Nugroho",
    joined: "15 Des 2026, 19:20",
    activity: "Membuat kelompok Kas Bersama",
    mode: "bersama",
    time: "Kemarin",
  },
];

const growth = [
  { month: "JUL", height: 58 },
  { month: "AGU", height: 74 },
  { month: "SEP", height: 88 },
  { month: "OKT", height: 105 },
  { month: "NOV", height: 120 },
  { month: "DES", height: 138 },
];

const features = [
  { label: "Catat Pengeluaran", percentage: 48, color: "bg-[#bd493a]" },
  { label: "Catat Pemasukan", percentage: 24, color: "bg-[#198455]" },
  { label: "Kas Bersama & Patungan", percentage: 20, color: "bg-[#315e4b]" },
  { label: "Kategori Kustom", percentage: 8, color: "bg-[#a9aaa4]" },
];

const auditEvents = [
  { time: "16 Des 2026, 10:15", actor: "Dimas Wijaya", event: "Bergabung ke Kas Bersama", status: "Berhasil" },
  { time: "16 Des 2026, 08:40", actor: "Sari Wulandari", event: "Kategori kustom dibuat", status: "Berhasil" },
  { time: "15 Des 2026, 19:20", actor: "Fajar Nugroho", event: "Kelompok Kas Bersama dibuat", status: "Berhasil" },
];

function GrowthChart() {
  return (
    <>
      <svg
        viewBox="0 0 640 190"
        className="hidden h-48 w-full sm:block"
        role="img"
        aria-label="Grafik pertumbuhan pengguna OTW dari Juli sampai Desember 2026"
      >
        {[20, 70, 120, 160].map((y) => (
          <line
            key={y}
            x1="48"
            y1={y}
            x2="620"
            y2={y}
            stroke={y === 160 ? "#c4c7c9" : "#e0e3e5"}
            strokeDasharray={y === 160 ? undefined : "4 4"}
          />
        ))}
        <text x="40" y="24" textAnchor="end" fill="#444749" fontSize="11">1.5k</text>
        <text x="40" y="74" textAnchor="end" fill="#444749" fontSize="11">1.0k</text>
        <text x="40" y="124" textAnchor="end" fill="#444749" fontSize="11">500</text>
        <text x="40" y="164" textAnchor="end" fill="#444749" fontSize="11">0</text>
        {growth.map((item, index) => {
          const x = 86 + index * 92;
          const y = 160 - item.height;
          const isCurrent = index === growth.length - 1;
          const isRecent = index >= 2 && !isCurrent;

          return (
            <g key={item.month}>
              <rect
                x={x}
                y={y}
                width="38"
                height={item.height}
                rx="6"
                fill={isCurrent ? "#0d6c44" : isRecent ? "#a0f5c1" : "#e0e3e5"}
                stroke={isRecent ? "#0d6c44" : "none"}
              />
              <text
                x={x + 19}
                y="180"
                textAnchor="middle"
                fill={isCurrent ? "#1c1b1b" : "#444749"}
                fontSize="11"
                fontWeight={isCurrent ? "700" : "400"}
              >
                {item.month}
              </text>
            </g>
          );
        })}
      </svg>
      <svg
        viewBox="0 0 320 120"
        className="h-28 w-full sm:hidden"
        role="img"
        aria-label="Grafik pertumbuhan pengguna 6 bulan terakhir"
      >
        <line x1="28" y1="95" x2="310" y2="95" stroke="#c4c7c9" />
        <text x="22" y="20" textAnchor="end" fill="#444749" fontSize="10">1.5k</text>
        <text x="22" y="60" textAnchor="end" fill="#444749" fontSize="10">750</text>
        {[
          { month: "JUL", x: 42, y: 58, height: 37, fill: "#e0e3e5" },
          { month: "AGU", x: 88, y: 48, height: 47, fill: "#e0e3e5" },
          { month: "SEP", x: 134, y: 40, height: 55, fill: "#a0f5c1", stroke: true },
          { month: "OKT", x: 180, y: 30, height: 65, fill: "#a0f5c1", stroke: true },
          { month: "NOV", x: 226, y: 22, height: 73, fill: "#a0f5c1", stroke: true },
          { month: "DES", x: 272, y: 12, height: 83, fill: "#0d6c44", current: true },
        ].map((item) => (
          <g key={item.month}>
            <rect
              x={item.x}
              y={item.y}
              width="26"
              height={item.height}
              rx="4"
              fill={item.fill}
              stroke={item.stroke ? "#0d6c44" : "none"}
            />
            <text
              x={item.x + 13}
              y="112"
              textAnchor="middle"
              fill={item.current ? "#1c1b1b" : "#444749"}
              fontSize="10"
              fontWeight={item.current ? "700" : "400"}
            >
              {item.month}
            </text>
          </g>
        ))}
      </svg>
    </>
  );
}

function ExportIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[18px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v3h14v-3" />
    </svg>
  );
}

export function AdminOverviewView() {
  const [filter, setFilter] = useState<UserFilter>("all");
  const [notice, setNotice] = useState("");

  const filteredUsers = useMemo(
    () => users.filter((user) => filter === "all" || user.mode === filter),
    [filter],
  );

  function exportReport() {
    const report = [
      ["Metrik", "Nilai"],
      ["Total pengguna", "1482"],
      ["Pengguna baru Desember", "218"],
      ["Grup Kas Bersama", "312"],
      ["Total catatan masuk/keluar", "42810"],
    ]
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${report}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "otw-admin-summary-2026-12.csv";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Laporan agregat berhasil diunduh.");
  }

  return (
    <AdminLayout activePage="overview">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 bg-[#141313] px-4 text-[#f4f0ef] lg:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <Icon name="shield" className="size-5 shrink-0 text-[#84d8a6]" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold">Admin Overview</h1>
              <p className="font-mono text-xs tracking-wide text-[#c4c7c9]">ADMIN MODE</p>
            </div>
          </div>
          <button
            type="button"
            onClick={exportReport}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#2a2a2a] px-3 text-xs font-semibold text-white hover:bg-[#3b3b3b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#84d8a6]"
          >
            <ExportIcon />
            Ekspor
          </button>
        </header>

        <header className="sticky top-0 z-20 hidden h-20 items-center justify-between gap-6 border-b border-[#c4c7c9] bg-[#fcf8f8]/95 px-8 backdrop-blur lg:flex xl:px-10">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Ringkasan Pertumbuhan OTW</h1>
            <p className="mt-1 max-w-3xl text-xs text-[#444749]">
              Pantau pertumbuhan pengguna, aktivitas fitur, dan kelompok Kas Bersama.
            </p>
          </div>
          <button
            type="button"
            onClick={exportReport}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          >
            <ExportIcon />
            Ekspor Laporan
          </button>
        </header>

        <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pb-24 pt-4 sm:gap-6 sm:px-6 sm:pt-6 lg:gap-6 lg:px-8 lg:pb-10 xl:px-10">
          <section id="admin-overview" aria-label="Metrik pertumbuhan pengguna" className="scroll-mt-24">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <article className="flex min-h-32 flex-col justify-between gap-3 rounded-2xl bg-[#1a1c1d] p-4 text-white sm:p-5 lg:min-h-40">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-wide text-[#c4c7c9] sm:text-xs">TOTAL PENGGUNA</span>
                  <Icon name="users" className="size-[18px] text-[#84d8a6]" />
                </div>
                <div>
                  <p className="text-2xl font-semibold tabular-nums sm:text-3xl">1.482</p>
                  <p className="mt-1 text-xs text-[#84d8a6]">+18,4% vs bulan lalu</p>
                </div>
              </article>
              <article className="flex min-h-32 flex-col justify-between gap-3 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-5 lg:min-h-40">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-wide text-[#444749] sm:text-xs">USER BARU (DES)</span>
                  <Icon name="users" className="size-[18px] text-[#198455]" />
                </div>
                <div>
                  <p className="text-2xl font-semibold tabular-nums text-[#198455] sm:text-3xl">+218</p>
                  <p className="mt-1 text-xs text-[#444749]">64 mendaftar minggu ini</p>
                </div>
              </article>
              <article className="flex min-h-32 flex-col justify-between gap-3 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-5 lg:min-h-40">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-wide text-[#444749] sm:text-xs">GRUP KAS BERSAMA</span>
                  <Icon name="users" className="size-[18px] text-[#315e4b]" />
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums sm:text-2xl">312 Grup</p>
                  <p className="mt-1 text-xs text-[#444749]">Rata-rata 4,2 anggota/grup</p>
                </div>
              </article>
              <article className="flex min-h-32 flex-col justify-between gap-3 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-5 lg:min-h-40">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-wide text-[#444749] sm:text-xs">CATATAN MASUK/KELUAR</span>
                  <Icon name="chart" className="size-[18px] text-[#315e4b]" />
                </div>
                <div>
                  <p className="text-2xl font-semibold tabular-nums sm:text-3xl">42.810</p>
                  <p className="mt-1 text-xs text-[#444749]">28,4rb keluar · 14,4rb masuk</p>
                </div>
              </article>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-12 lg:gap-6">
            <article className="flex flex-col gap-4 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6 lg:col-span-8 lg:gap-6">
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold sm:text-lg">Pertumbuhan User</h2>
                  <p className="mt-1 text-xs text-[#444749] sm:text-sm lg:hidden">Pengguna terdaftar Juli–Desember 2026</p>
                  <p className="mt-1 hidden text-sm text-[#444749] lg:block">Akumulasi pengguna terdaftar Juli – Desember 2026</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#a0f5c1] px-2 py-1 font-mono text-[10px] text-[#002111] sm:text-xs">
                  <span className="lg:hidden">+18,4%</span>
                  <span className="hidden lg:inline">+139% dalam 6 bulan</span>
                </span>
              </header>
              <GrowthChart />
            </article>

            <article className="hidden flex-col gap-5 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6 lg:col-span-4 lg:flex">
              <div>
                <h2 className="text-base font-semibold sm:text-lg">Adopsi Fitur Pengguna</h2>
                <p className="mt-1 text-xs text-[#444749] sm:text-sm">Distribusi aktivitas pengguna Des 2026</p>
              </div>
              <div className="flex flex-col gap-5">
                {features.map((feature) => (
                  <div key={feature.label}>
                    <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                      <span className="text-[#1c1b1b]">{feature.label}</span>
                      <span className="font-mono text-xs tabular-nums text-[#444749]">{feature.percentage}%</span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-[#e5e2e1]"
                      role="progressbar"
                      aria-label={feature.label}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={feature.percentage}
                    >
                      <div className={`h-full rounded-full ${feature.color}`} style={{ width: `${feature.percentage}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </section>

          <section
            id="admin-users"
            className="scroll-mt-24 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6"
          >
            <header className="hidden flex-col gap-4 sm:flex sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold sm:text-lg">User Baru Terdaftar</h2>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-[#444749] sm:text-sm">
                  Ringkasan aktivitas awal pengguna. Informasi ini tidak memuat isi atau nominal transaksi.
                </p>
              </div>
              <div className="flex flex-wrap gap-2" aria-label="Filter pengguna">
                {([
                  ["all", "Semua"],
                  ["pribadi", "Kas Pribadi"],
                  ["bersama", "Kas Bersama"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`min-h-9 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] ${
                      filter === value
                        ? "bg-black text-white"
                        : "border border-[#c4c7c9] text-[#444749] hover:bg-[#f6f3f2]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </header>

            <header className="mb-2 flex items-center justify-between sm:hidden">
              <h2 className="text-base font-semibold">User Baru Terbaru</h2>
              <span className="font-mono text-xs text-[#444749]">HARI INI</span>
            </header>

            <div className="mt-5 hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#c4c7c9] font-mono text-[10px] tracking-wide text-[#444749]">
                    <th scope="col" className="py-3 pr-4 font-normal">PENGGUNA</th>
                    <th scope="col" className="px-4 py-3 font-normal">BERGABUNG</th>
                    <th scope="col" className="px-4 py-3 font-normal">AKTIVITAS AWAL</th>
                    <th scope="col" className="py-3 pl-4 text-right font-normal">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2e1]">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="text-sm">
                      <td className="py-4 pr-4 font-medium">{user.name}</td>
                      <td className="px-4 py-4 font-mono text-xs text-[#444749]">{user.joined}</td>
                      <td className="px-4 py-4 text-[#1c1b1b]">{user.activity}</td>
                      <td className="py-4 pl-4 text-right">
                        <span className="rounded-full bg-[#a0f5c1] px-2.5 py-1 text-xs font-medium text-[#002111]">Aktif</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredUsers.length === 0 && (
                <p className="py-8 text-center text-sm text-[#444749]">Belum ada pengguna pada filter ini.</p>
              )}
            </div>

            <ul className="divide-y divide-[#c4c7c9] sm:hidden">
              {filteredUsers.slice(0, 2).map((user, index) => (
                <li key={user.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="mt-1 text-xs text-[#444749]">
                      {index === 0 ? "Join Kas Bersama" : "Catat Pemasukan"} · {user.time}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#a0f5c1] px-2.5 py-1 font-mono text-[10px] text-[#002111]">Aktif</span>
                </li>
              ))}
              {filteredUsers.length === 0 && (
                <li className="py-6 text-center text-sm text-[#444749]">Belum ada pengguna pada filter ini.</li>
              )}
            </ul>
          </section>

          <section id="admin-audit" className="scroll-mt-24 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
            <header className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold sm:text-lg">Audit Trail</h2>
                <p className="mt-1 text-xs leading-5 text-[#444749] sm:text-sm">
                  Contoh jejak aktivitas operasional tanpa detail finansial pengguna.
                </p>
              </div>
              <a
                href="/admin/audit"
                className="shrink-0 rounded-full px-3 py-2 text-xs font-semibold text-[#0d6c44] hover:bg-[#e8f5ec] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                Lihat semua
              </a>
            </header>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[600px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#c4c7c9] font-mono text-[10px] tracking-wide text-[#444749]">
                    <th scope="col" className="py-3 pr-4 font-normal">WAKTU</th>
                    <th scope="col" className="px-4 py-3 font-normal">AKTOR</th>
                    <th scope="col" className="px-4 py-3 font-normal">AKTIVITAS</th>
                    <th scope="col" className="py-3 pl-4 text-right font-normal">HASIL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2e1]">
                  {auditEvents.map((event) => (
                    <tr key={`${event.time}-${event.actor}`} className="text-sm">
                      <td className="py-4 pr-4 font-mono text-xs text-[#444749]">{event.time}</td>
                      <td className="px-4 py-4 font-medium">{event.actor}</td>
                      <td className="px-4 py-4">{event.event}</td>
                      <td className="py-4 pl-4 text-right">
                        <span className="rounded-full bg-[#a0f5c1] px-2.5 py-1 text-xs font-medium text-[#002111]">{event.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-[#c4c7c9] sm:hidden">
              {auditEvents.map((event) => (
                <li key={`${event.time}-${event.actor}`} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{event.event}</p>
                      <p className="mt-1 text-xs text-[#444749]">{event.actor} · {event.time}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#a0f5c1] px-2 py-1 font-mono text-[10px] text-[#002111]">{event.status}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <p className="rounded-xl border border-[#c4c7c9] bg-white px-4 py-3 text-xs leading-5 text-[#444749] lg:hidden">
            Prototipe UI admin. Pembatasan akses server belum tersedia.
          </p>
          {notice && (
            <p role="status" className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#141313] px-4 py-2 text-sm text-white shadow-lg lg:bottom-6">
              {notice}
            </p>
          )}
        </main>
    </AdminLayout>
  );
}
