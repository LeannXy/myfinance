"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/admin-layout";
import { demoAdminUsers, type UserStatus } from "@/components/admin/admin-users-data";
import { Icon } from "@/components/ui/icon";

type UserFilter = "all" | "active" | "shared" | "suspended";

const filters: { id: UserFilter; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "active", label: "Aktif" },
  { id: "shared", label: "Kas Bersama" },
  { id: "suspended", label: "Ditangguhkan" },
];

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

function UserStatusBadge({ status }: { status: UserStatus }) {
  const active = status === "Aktif";
  return (
    <span
      className={`inline-flex rounded-full px-2 py-1 font-mono text-xs ${
        active
          ? "bg-[#a0f5c1] text-[#002111]"
          : "bg-[#fef3c7] text-[#78350f]"
      }`}
    >
      {status}
    </span>
  );
}

export function AdminUsersView() {
  const [users, setUsers] = useState(demoAdminUsers);
  const [filter, setFilter] = useState<UserFilter>("all");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("id");
    return users.filter((user) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "active" && user.status === "Aktif") ||
        (filter === "suspended" && user.status === "Ditangguhkan") ||
        (filter === "shared" && user.groups.length > 0);
      const matchesSearch =
        !normalizedQuery ||
        user.name.toLocaleLowerCase("id").includes(normalizedQuery) ||
        user.email.toLocaleLowerCase("id").includes(normalizedQuery);
      return matchesFilter && matchesSearch;
    });
  }, [filter, query, users]);

  function toggleUserStatus(id: number) {
    setUsers((currentUsers) =>
      currentUsers.map((user) =>
        user.id === id
          ? { ...user, status: user.status === "Aktif" ? "Ditangguhkan" : "Aktif" }
          : user,
      ),
    );
  }

  function exportUsers() {
    const rows = [
      ["ID", "Nama", "Email", "Bergabung", "Catatan", "Grup Kas Bersama", "Status"],
      ...filteredUsers.map((user) => [
        user.uid,
        user.name,
        user.email,
        user.joined,
        String(user.notes),
        String(user.groups.length),
        user.status,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "otw-users-demo.csv";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Ekspor data pengguna contoh berhasil.");
  }

  return (
    <AdminLayout activePage="users">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 bg-[#141313] px-4 text-[#f4f0ef] lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <Icon name="users" className="size-5 shrink-0 text-[#84d8a6]" />
          <div className="min-w-0">
            <h1 className="text-base font-semibold">Pengguna</h1>
            <p className="font-mono text-xs text-[#c4c7c9]">1.482 TERDAFTAR</p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-[#2a2a2a] px-2 py-1 font-mono text-xs text-[#84d8a6]">
          +218 Des
        </span>
      </header>

      <header className="sticky top-0 z-20 hidden h-20 items-center justify-between gap-6 border-b border-[#c4c7c9] bg-[#fcf8f8]/95 px-8 backdrop-blur lg:flex xl:px-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pengguna OTW</h1>
          <p className="mt-1 text-xs text-[#444749]">
            Kelola akun terdaftar, keaktifan pencatatan, dan keterlibatan Kas Bersama
          </p>
        </div>
        <button
          type="button"
          onClick={exportUsers}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-black px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
        >
          <ExportIcon />
          Ekspor Data User
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pb-24 pt-4 sm:gap-6 sm:px-6 sm:pt-6 lg:gap-6 lg:px-8 lg:pb-10 xl:px-10">
        <section aria-label="Ringkasan pengguna" className="grid grid-cols-2 items-stretch gap-3 lg:grid-cols-4 lg:gap-4">
          <article className="hidden min-h-32 flex-col justify-between gap-3 rounded-2xl bg-[#1a1c1d] p-4 text-white sm:p-5 lg:flex lg:min-h-40">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-wide text-[#c4c7c9] sm:text-xs">TOTAL PENGGUNA</span>
              <Icon name="users" className="size-[18px] text-[#84d8a6]" />
            </header>
            <div>
              <p className="text-2xl font-semibold tabular-nums sm:text-3xl">1.482</p>
              <p className="mt-1 text-xs text-[#84d8a6]">+218 user baru Des 2026</p>
            </div>
          </article>
          <article className="flex min-h-32 flex-col justify-between gap-3 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-5 lg:min-h-40">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-wide text-[#444749] sm:text-xs">AKTIF MENCATAT</span>
              <Icon name="check" className="size-[18px] text-[#0d6c44]" />
            </header>
            <div>
              <p className="text-2xl font-semibold tabular-nums text-[#0d6c44] sm:text-3xl">1.418</p>
              <p className="mt-1 text-xs text-[#444749]">95,7% dari total akun</p>
            </div>
          </article>
          <article className="flex min-h-32 flex-col justify-between gap-3 rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-5 lg:min-h-40">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-wide text-[#444749] sm:text-xs">PAKAI KAS BERSAMA</span>
              <Icon name="users" className="size-[18px] text-[#1c1b1b]" />
            </header>
            <div>
              <p className="text-2xl font-semibold tabular-nums sm:text-3xl">846</p>
              <p className="mt-1 text-xs text-[#444749]">Tergabung di 312 grup</p>
            </div>
          </article>
          <article className="hidden min-h-32 flex-col justify-between gap-3 rounded-2xl border border-[#c4c7c9] bg-[#f6f3f2] p-4 sm:p-5 lg:flex lg:min-h-40">
            <header className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-wide text-[#444749] sm:text-xs">DITANGGUHKAN</span>
              <Icon name="close" className="size-[18px] text-[#b45309]" />
            </header>
            <div>
              <p className="text-2xl font-semibold tabular-nums text-[#b45309] sm:text-3xl">12</p>
              <p className="mt-1 text-xs text-[#444749]">Menunggu verifikasi ulang</p>
            </div>
          </article>
        </section>

        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div
            className="flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#c4c7c9] bg-white p-1"
            role="tablist"
            aria-label="Filter status pengguna"
          >
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={filter === item.id}
                onClick={() => setFilter(item.id)}
                className={`min-h-8 shrink-0 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d6c44] sm:px-4 ${
                  filter === item.id
                    ? "bg-black text-white"
                    : "text-[#444749] hover:bg-[#f6f3f2]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <label className="flex min-h-11 w-full items-center gap-2 rounded-full border border-[#c4c7c9] bg-white px-4 lg:max-w-80">
            <Icon name="search" className="size-[18px] shrink-0 text-[#444749]" />
            <span className="sr-only">Cari nama atau email pengguna</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama atau email pengguna..."
              className="w-full border-0 bg-transparent p-0 text-sm text-[#1c1b1b] outline-none placeholder:text-[#747779] focus:ring-0"
            />
          </label>
        </section>

        <section className="rounded-none border-0 bg-transparent p-0 sm:rounded-2xl sm:border sm:border-[#c4c7c9] sm:bg-white sm:p-6">
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#c4c7c9] font-mono text-[10px] tracking-wide text-[#444749]">
                  <th scope="col" className="py-3 pr-4 font-medium">PENGGUNA</th>
                  <th scope="col" className="px-4 py-3 font-medium">GABUNG</th>
                  <th scope="col" className="px-4 py-3 font-medium">CATATAN</th>
                  <th scope="col" className="px-4 py-3 font-medium">KAS BERSAMA</th>
                  <th scope="col" className="px-4 py-3 font-medium">STATUS</th>
                  <th scope="col" className="py-3 pl-4 text-right font-medium">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e2e1]">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="text-sm">
                    <td className="py-4 pr-4">
                      <p className="font-semibold">{user.name}</p>
                      <p className="mt-1 text-xs text-[#444749]">{user.email}</p>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-[#444749]">{user.joined}</td>
                    <td className="px-4 py-4 tabular-nums">{user.notes} transaksi</td>
                    <td className="px-4 py-4 tabular-nums">{user.groups.length} Grup</td>
                    <td className="px-4 py-4"><UserStatusBadge status={user.status} /></td>
                    <td className="py-4 pl-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/users/${user.id}`}
                          className="inline-flex min-h-9 min-w-[72px] items-center justify-center rounded-full border border-[#c4c7c9] px-3 text-center text-xs font-medium hover:bg-[#f6f3f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
                        >
                          Detail
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(user.id)}
                          className={`min-h-9 rounded-full border px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] ${
                            user.status === "Aktif"
                              ? "border-[#ffdada] text-[#ba1a1a] hover:bg-[#ffdada]"
                              : "border-[#a0f5c1] text-[#0d6c44] hover:bg-[#a0f5c1]"
                          }`}
                        >
                          {user.status === "Aktif" ? "Tangguhkan" : "Aktifkan"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredUsers.length === 0 && (
              <p className="py-10 text-center text-sm text-[#444749]">Tidak ada pengguna yang cocok.</p>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:hidden">
            {filteredUsers.map((user) => (
              <article key={user.id} className="flex flex-col gap-2 rounded-2xl border border-[#c4c7c9] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-[#444749]">{user.email}</p>
                  </div>
                  <UserStatusBadge status={user.status} />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#c4c7c9] pt-2">
                  <span className="text-xs text-[#444749]">
                    {user.notes} catatan · {user.groups.length > 0 ? `${user.groups.length} Grup` : "Pribadi"}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="inline-flex min-h-8 min-w-[64px] items-center justify-center rounded-full border border-[#c4c7c9] bg-[#f6f3f2] px-3 text-center text-xs font-medium"
                    >
                      Detail
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleUserStatus(user.id)}
                      className="min-h-8 rounded-full border border-[#c4c7c9] px-3 text-xs font-medium"
                    >
                      {user.status === "Aktif" ? "Tangguhkan" : "Aktifkan"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
            {filteredUsers.length === 0 && (
              <p className="rounded-2xl border border-[#c4c7c9] bg-white py-8 text-center text-sm text-[#444749]">
                Tidak ada pengguna yang cocok.
              </p>
            )}
          </div>
        </section>

        <p className="rounded-xl border border-[#c4c7c9] bg-white px-4 py-3 text-xs leading-5 text-[#444749]">
          Data akun pada halaman ini adalah contoh. Aksi penangguhan hanya mengubah status sementara di halaman ini.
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
