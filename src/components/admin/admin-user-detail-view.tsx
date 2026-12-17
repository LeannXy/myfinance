"use client";

import { useState } from "react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/admin-layout";
import type { AdminUser, UserStatus } from "@/components/admin/admin-users-data";
import { Icon } from "@/components/ui/icon";

function StatusBadge({ status }: { status: UserStatus }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
        status === "Aktif"
          ? "bg-[#a0f5c1] text-[#002111]"
          : "bg-[#fef3c7] text-[#78350f]"
      }`}
    >
      {status}
    </span>
  );
}

function UserInitials({ name, mobile = false }: { name: string; mobile?: boolean }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-[#1a1c1d] font-semibold text-white ${
        mobile ? "size-12" : "size-14"
      }`}
    >
      {initials}
    </span>
  );
}

export function AdminUserDetailView({ user }: { user: AdminUser }) {
  const [status, setStatus] = useState(user.status);

  function toggleStatus() {
    setStatus((current) => (current === "Aktif" ? "Ditangguhkan" : "Aktif"));
  }

  return (
    <AdminLayout activePage="users">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 bg-[#141313] px-4 text-[#f4f0ef] lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/admin/users"
            aria-label="Kembali ke pengguna"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#2a2a2a] text-white"
          >
            <Icon name="arrow-right" className="size-[18px] rotate-180" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">Detail Pengguna</h1>
            <p className="font-mono text-xs text-[#c4c7c9]">{user.uid}</p>
          </div>
        </div>
        <StatusBadge status={status} />
      </header>

      <header className="sticky top-0 z-20 hidden h-20 items-center justify-between gap-5 border-b border-[#c4c7c9] bg-[#fcf8f8]/95 px-8 backdrop-blur lg:flex xl:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin/users"
            aria-label="Kembali ke daftar pengguna"
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#c4c7c9] bg-white hover:bg-[#f6f3f2]"
          >
            <Icon name="arrow-right" className="size-[18px] rotate-180" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl font-bold tracking-tight">{user.name}</h1>
              <StatusBadge status={status} />
            </div>
            <p className="font-mono text-xs text-[#444749]">{user.uid} · {user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleStatus}
          className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-5 text-sm font-medium ${
            status === "Aktif"
              ? "border-[#ffdada] text-[#ba1a1a] hover:bg-[#ffdada]"
              : "border-[#a0f5c1] text-[#0d6c44] hover:bg-[#a0f5c1]"
          }`}
        >
          <Icon name={status === "Aktif" ? "close" : "check"} className="size-[18px]" />
          {status === "Aktif" ? "Tangguhkan Akun" : "Aktifkan Akun"}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pb-24 pt-4 sm:gap-6 sm:px-6 sm:pt-6 lg:gap-6 lg:px-8 lg:pb-10 xl:px-10">
        <section aria-label="Ringkasan aktivitas pengguna" className="grid grid-cols-2 items-stretch gap-3 lg:grid-cols-4 lg:gap-4">
          <article className="flex min-h-28 flex-col justify-between gap-2 rounded-2xl bg-[#1a1c1d] p-4 text-white sm:p-5 lg:min-h-40">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-wide text-[#c4c7c9] sm:text-xs">TOTAL CATATAN</span>
              <Icon name="layers" className="size-[18px] text-[#84d8a6]" />
            </header>
            <p className="text-2xl font-semibold tabular-nums sm:text-3xl">{user.notes}</p>
            <p className="text-xs text-[#84d8a6]">{user.personalNotes} pribadi · {user.sharedNotes} patungan</p>
          </article>
          <article className="flex min-h-28 flex-col justify-between gap-2 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-5 lg:min-h-40">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-wide text-[#444749] sm:text-xs">KAS BERSAMA</span>
              <Icon name="users" className="size-[18px]" />
            </header>
            <p className="text-2xl font-semibold tabular-nums sm:text-3xl">{user.groups.length} Grup</p>
            <p className="text-xs text-[#444749]">
              {user.groups.filter((group) => group.role === "Admin grup").length} sebagai admin grup
            </p>
          </article>
          <article className="hidden min-h-40 flex-col justify-between gap-2 rounded-2xl border border-[#c4c7c9] bg-white p-5 lg:flex">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs tracking-wide text-[#444749]">BERGABUNG</span>
              <Icon name="calendar" className="size-[18px]" />
            </header>
            <p className="text-xl font-semibold tabular-nums">{user.joined}</p>
            <p className="text-xs text-[#0d6c44]">{user.emailVerified ? "Email terverifikasi" : "Email belum terverifikasi"}</p>
          </article>
          <article className="hidden min-h-40 flex-col justify-between gap-2 rounded-2xl border border-[#c4c7c9] bg-[#f6f3f2] p-5 lg:flex">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs tracking-wide text-[#444749]">AKTIVITAS TERAKHIR</span>
              <Icon name="calendar" className="size-[18px] text-[#0d6c44]" />
            </header>
            <p className="text-xl font-semibold tabular-nums">{user.lastActive.split(",")[1]?.trim().replace(" WIB", "")}</p>
            <p className="text-xs text-[#444749]">{user.lastActive.split(",")[0]} · Web</p>
          </article>
        </section>

        <section className="grid gap-4 lg:grid-cols-12 lg:items-start lg:gap-6">
          <div className="flex flex-col gap-4 lg:col-span-5 lg:gap-6">
            <article className="hidden flex-col gap-5 rounded-2xl border border-[#c4c7c9] bg-white p-6 lg:flex">
              <div className="flex items-center gap-4">
                <UserInitials name={user.name} />
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold">{user.name}</h2>
                  <p className="truncate text-sm text-[#444749]">{user.email}</p>
                </div>
              </div>
              <dl className="flex flex-col gap-3 border-t border-[#c4c7c9] pt-4 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#444749]">ID Pengguna</dt>
                  <dd className="font-mono text-xs">{user.uid}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#444749]">Status Verifikasi</dt>
                  <dd className={user.emailVerified ? "text-sm font-medium text-[#0d6c44]" : "text-sm font-medium text-[#b45309]"}>
                    {user.emailVerified ? "Terverifikasi" : "Belum terverifikasi"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#444749]">Mata Uang Utama</dt>
                  <dd>{user.currency}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#444749]">Perangkat Terakhir</dt>
                  <dd>{user.device}</dd>
                </div>
              </dl>
            </article>

            <article className="rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6 lg:hidden">
              <div className="mb-4 flex items-center gap-3">
                <UserInitials name={user.name} mobile />
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{user.name}</h2>
                  <p className="truncate text-xs text-[#444749]">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleStatus}
                className={`flex min-h-10 w-full items-center justify-center gap-2 rounded-full border text-sm font-medium ${
                  status === "Aktif"
                    ? "border-[#ffdada] text-[#ba1a1a]"
                    : "border-[#a0f5c1] text-[#0d6c44]"
                }`}
              >
                <Icon name={status === "Aktif" ? "close" : "check"} className="size-4" />
                {status === "Aktif" ? "Tangguhkan Akun" : "Aktifkan Akun"}
              </button>
            </article>

            <section aria-label="Informasi akun" className="rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6 lg:hidden">
              <h2 className="mb-3 text-sm font-semibold">Informasi Akun</h2>
              <dl className="flex flex-col gap-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#444749]">Bergabung</dt><dd>{user.joined}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#444749]">Aktivitas Terakhir</dt><dd className="text-right">{user.lastActive}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#444749]">Verifikasi Email</dt>
                  <dd className={user.emailVerified ? "font-medium text-[#0d6c44]" : "font-medium text-[#b45309]"}>
                    {user.emailVerified ? "Terverifikasi" : "Belum terverifikasi"}
                  </dd>
                </div>
              </dl>
            </section>

            <article className="rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
              <header className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Grup Kas Bersama</h2>
                <span className="font-mono text-[10px] text-[#444749]">{user.groups.length} GRUP</span>
              </header>
              {user.groups.length > 0 ? (
                <ul className="divide-y divide-[#c4c7c9]">
                  {user.groups.map((group) => (
                    <li key={group.name} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{group.name}</p>
                        <p className="mt-1 text-xs text-[#444749]">{group.members} anggota · {group.role}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] ${
                        group.role === "Admin grup"
                          ? "bg-[#a0f5c1] text-[#002111]"
                          : "border border-[#c4c7c9] bg-[#f6f3f2] text-[#444749]"
                      }`}>
                        {group.role === "Admin grup" ? "Aktif" : "Anggota"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[#444749]">Belum tergabung di grup Kas Bersama.</p>
              )}
            </article>
          </div>

          <article className="flex flex-col gap-4 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6 lg:col-span-7">
            <header className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Riwayat Aktivitas Akun</h2>
                <p className="mt-1 text-xs leading-5 text-[#444749]">
                  Metadata aktivitas tanpa nominal transaksi privat.
                </p>
              </div>
              <span className="shrink-0 font-mono text-[10px] text-[#444749]">30 HARI TERAKHIR</span>
            </header>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[480px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#c4c7c9] font-mono text-[10px] text-[#444749]">
                    <th scope="col" className="py-3 pr-3 font-medium">WAKTU</th>
                    <th scope="col" className="px-3 py-3 font-medium">AKTIVITAS</th>
                    <th scope="col" className="py-3 pl-3 text-right font-medium">KONTEKS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2e1]">
                  {user.activities.map((activity) => (
                    <tr key={`${activity.time}-${activity.activity}`} className="align-top text-sm">
                      <td className="whitespace-nowrap py-3 pr-3 font-mono text-xs text-[#444749]">{activity.time}</td>
                      <td className="px-3 py-3">
                        <p className="font-medium">{activity.activity}</p>
                        <p className="mt-1 text-xs text-[#444749]">{activity.context}</p>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <span className="rounded-full border border-[#c4c7c9] bg-[#f6f3f2] px-2 py-1 text-[10px] text-[#444749]">
                          {activity.type}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-[#c4c7c9] lg:hidden">
              {user.activities.map((activity) => (
                <li key={`${activity.time}-${activity.activity}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{activity.activity}</p>
                    <p className="truncate text-xs text-[#444749]">{activity.context}</p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-[#444749]">{activity.time.split(" · ")[0]}</span>
                </li>
              ))}
            </ul>
          </article>
        </section>
        <p className="rounded-xl border border-[#c4c7c9] bg-white px-4 py-3 text-xs leading-5 text-[#444749]">
          Data akun dan aktivitas ini merupakan contoh. Aksi status hanya berlaku di tampilan prototipe.
        </p>
      </main>
    </AdminLayout>
  );
}
