"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { Icon } from "@/components/ui/icon";
import { authClient } from "@/lib/auth-client";

type ToggleRowProps = {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
  className?: string;
};

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  className = "",
}: ToggleRowProps) {
  return (
    <div className={`flex items-center justify-between gap-4 py-4 ${className}`}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#1c1b1b]">{label}</p>
        <p className="mt-1 text-xs leading-5 text-[#6e716a]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={onChange}
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] lg:h-7 lg:w-12 ${
          checked ? "justify-end bg-[#0d6c44]" : "justify-start bg-[#d5d8d1]"
        }`}
      >
        <span className="size-4 rounded-full bg-white lg:size-5" />
      </button>
    </div>
  );
}

const fieldClassName =
  "min-h-11 w-full rounded-xl border border-[#dedbd4] bg-white px-3.5 text-sm text-[#191a18] outline-none transition focus:border-[#0d6c44] focus:ring-2 focus:ring-[#0d6c44]/10";

export function UserSettingsView() {
  const router = useRouter();
  const [name, setName] = useState("Nadya Pratama");
  const [email, setEmail] = useState("nadya.pratama@kasku.id");
  const [currency, setCurrency] = useState("IDR");
  const [periodStart, setPeriodStart] = useState("1");
  const [quickAmounts, setQuickAmounts] = useState(true);
  const [notifications, setNotifications] = useState({
    dailyReminder: true,
    sharedActivity: true,
    weeklySummary: false,
  });
  const [notice, setNotice] = useState("");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    setIsSigningOut(true);

    try {
      const { error } = await authClient.signOut();
      if (error) {
        setNotice("Sesi belum dapat diakhiri. Coba kembali.");
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setNotice("Layanan autentikasi sedang tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsSigningOut(false);
    }
  }

  function saveSettings() {
    setNotice(
      "Perubahan tersimpan sementara di tampilan ini. Backend akun belum tersedia.",
    );
  }

  function updateNotification(key: keyof typeof notifications) {
    setNotifications((current) => ({ ...current, [key]: !current[key] }));
    setNotice("");
  }

  function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const newPassword = String(formData.get("new-password"));
    const confirmation = String(formData.get("confirm-password"));

    if (newPassword !== confirmation) {
      setPasswordError("Konfirmasi kata sandi baru belum sama.");
      return;
    }

    setPasswordOpen(false);
    setPasswordError("");
    setNotice(
      "Autentikasi belum terhubung. Kata sandi tidak diubah atau disimpan.",
    );
    event.currentTarget.reset();
  }

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-[#191a18]">
      <DashboardNavigation
        active="settings"
        addActionLabel="Buka ringkasan arus kas"
        onAddTransaction={() => router.push("/dashboard")}
      />

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between gap-3 border-b border-[#e7e4dd] bg-[#f7f5f1]/95 px-4 backdrop-blur-md sm:px-8 lg:h-20 lg:px-10">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-[-0.04em] sm:text-2xl">
              Pengaturan
            </h1>
            <p className="hidden text-sm text-[#74776f] sm:block">
              Kelola profil, preferensi pencatatan, dan keamanan akun OTW
            </p>
          </div>
          <button
            type="button"
            onClick={saveSettings}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#0d6c44] px-4 text-xs font-semibold text-white transition hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] sm:min-h-11 sm:px-5 sm:text-sm"
          >
            <Icon name="check" className="size-4" />
            <span className="hidden sm:inline">Simpan Perubahan</span>
            <span className="sm:hidden">Simpan</span>
          </button>
        </header>

        <main className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-4 px-4 pb-24 pt-4 sm:gap-6 sm:px-6 sm:pt-6 lg:grid-cols-12 lg:gap-6 lg:px-8 lg:py-8">
          <div className="flex min-w-0 flex-col gap-4 sm:gap-6 lg:col-span-8">
            <section className="rounded-2xl border border-[#dedbd4] bg-white p-4 sm:p-6">
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold sm:text-lg">Profil Akun</h2>
                  <p className="mt-1 text-xs leading-5 text-[#74776f] sm:text-sm">
                    Identitas yang tampil di catatan pribadi dan Kas Bersama
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#e8f5ec] px-2.5 py-1 font-mono text-[9px] font-semibold tracking-wide text-[#0d6c44] sm:text-[10px]">
                  AKTIF · USER
                </span>
              </header>

              <div className="mt-5 flex items-center gap-3 border-b border-[#e7e4dd] pb-5 sm:gap-4">
                <div
                  aria-hidden="true"
                  className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#e8f5ec] text-sm font-bold text-[#0d6c44] sm:size-16 sm:text-base"
                >
                  NP
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold sm:text-lg">{name}</p>
                  <p className="truncate text-xs text-[#74776f] sm:text-sm">
                    Bergabung sejak Januari 2026
                    <span className="hidden sm:inline"> · 32 transaksi tercatat bulan ini</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setNotice("Penggantian foto belum tersedia pada prototipe.")
                  }
                  className="hidden shrink-0 rounded-full border border-[#dedbd4] px-3 py-2 text-xs font-medium text-[#555952] transition hover:bg-[#f6f3f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] lg:inline-flex"
                >
                  Ganti Foto
                </button>
              </div>

              <div className="mt-4 hidden grid-cols-2 gap-4 lg:grid">
                <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                  Nama Lengkap
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      setNotice("");
                    }}
                    className={fieldClassName}
                  />
                </label>
                <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                  Alamat Email
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setNotice("");
                    }}
                    className={fieldClassName}
                  />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-[#dedbd4] bg-white p-4 sm:p-6">
              <header>
                <h2 className="text-base font-semibold sm:text-lg">
                  Preferensi Pencatatan
                </h2>
                <p className="mt-1 text-xs leading-5 text-[#74776f] sm:text-sm">
                  Sesuaikan mata uang, periode laporan, dan input transaksi
                </p>
              </header>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                  Mata Uang Utama
                  <select
                    value={currency}
                    onChange={(event) => {
                      setCurrency(event.target.value);
                      setNotice("");
                    }}
                    className={fieldClassName}
                  >
                    <option value="IDR">IDR — Rupiah Indonesia (Rp)</option>
                    <option value="USD">USD — Dolar AS ($)</option>
                    <option value="SGD">SGD — Dolar Singapura (S$)</option>
                  </select>
                </label>
                <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                  Awal Periode Bulanan
                  <select
                    value={periodStart}
                    onChange={(event) => {
                      setPeriodStart(event.target.value);
                      setNotice("");
                    }}
                    className={fieldClassName}
                  >
                    <option value="1">Tanggal 1 setiap bulan</option>
                    <option value="25">Tanggal 25 (Siklus Gajian)</option>
                    <option value="28">Tanggal 28 setiap bulan</option>
                  </select>
                </label>
              </div>
              <div className="mt-4 hidden border-t border-[#e7e4dd] pt-2 lg:block">
                <ToggleRow
                  label="Tombol Nominal Cepat"
                  description="Tampilkan pintasan Rp 50rb, Rp 100rb, dan Rp 250rb saat mencatat transaksi baru"
                  checked={quickAmounts}
                  onChange={() => {
                    setQuickAmounts((current) => !current);
                    setNotice("");
                  }}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-[#dedbd4] bg-white p-4 sm:p-6">
              <header>
                <h2 className="text-base font-semibold sm:text-lg">
                  <span className="hidden lg:inline">Notifikasi &amp; Kas Bersama</span>
                  <span className="lg:hidden">Notifikasi</span>
                </h2>
                <p className="mt-1 text-xs leading-5 text-[#74776f] sm:text-sm">
                  Atur pengingat dan pembaruan aktivitas akun Anda
                </p>
              </header>
              <div className="mt-2 divide-y divide-[#e7e4dd]">
                <ToggleRow
                  label="Pengingat Catat Harian"
                  description="Kirim pengingat setiap pukul 20:00 WIB jika belum ada catatan hari ini"
                  checked={notifications.dailyReminder}
                  onChange={() => updateNotification("dailyReminder")}
                />
                <ToggleRow
                  label="Aktivitas Kas Bersama"
                  description="Beritahu saat anggota mencatat pemasukan maupun pengeluaran bersama"
                  checked={notifications.sharedActivity}
                  onChange={() => updateNotification("sharedActivity")}
                />
                <ToggleRow
                  label="Ringkasan Arus Kas Mingguan"
                  description="Kirim rekap pemasukan dan pengeluaran setiap Minggu malam via email"
                  checked={notifications.weeklySummary}
                  onChange={() => updateNotification("weeklySummary")}
                  className="hidden lg:flex"
                />
              </div>
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-4 sm:gap-6 lg:col-span-4">
            <section className="hidden flex-col gap-4 rounded-2xl bg-[#c4eed5] p-5 text-[#002111] lg:flex">
              <header className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold tracking-wide text-[#444749]">
                  KEAMANAN AKUN
                </span>
                <Icon name="shield" className="size-[18px] text-[#0d6c44]" />
              </header>
              <div>
                <h2 className="text-lg font-semibold">Sesi &amp; Kata Sandi</h2>
                <p className="mt-2 text-sm leading-5 text-[#444749]">
                  Kata sandi terakhir diperbarui 42 hari lalu. Sesi aktif di 2 perangkat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPasswordError("");
                  setPasswordOpen(true);
                }}
                className="min-h-11 w-full rounded-full bg-white px-4 text-sm font-semibold text-[#191a18] transition hover:bg-[#f6f3f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                Ubah Kata Sandi
              </button>
            </section>

            <section className="hidden flex-col gap-4 rounded-2xl border border-[#dedbd4] bg-white p-5 lg:flex">
              <header className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold tracking-wide text-[#74776f]">
                  CADANGAN DATA
                </span>
                <Icon name="wallet" className="size-[18px] text-[#74776f]" />
              </header>
              <p className="text-sm leading-5 text-[#6e716a]">
                Siapkan salinan catatan pemasukan, pengeluaran, dan kategori Anda.
              </p>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f6f3f2] px-3 py-3 text-xs">
                <span className="text-[#74776f]">Data contoh</span>
                <span className="font-mono font-medium text-[#1c1b1b]">
                  32 Transaksi · 12 Kategori
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setNotice("Arsip data belum tersedia pada prototipe ini.")
                }
                className="min-h-11 w-full rounded-full border border-[#dedbd4] px-4 text-sm font-semibold transition hover:bg-[#f6f3f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                Siapkan Arsip Data
              </button>
            </section>

            <section className="hidden flex-col gap-4 rounded-2xl border border-[#dedbd4] bg-[#f3f0eb] p-5 lg:flex">
              <header className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold tracking-wide text-[#ba1a1a]">
                  SESI &amp; AKSES
                </span>
                <Icon name="arrow-right" className="size-[18px] text-[#ba1a1a]" />
              </header>
              <p className="text-sm leading-5 text-[#6e716a]">
                Keluar dari akun OTW di perangkat ini tanpa menghapus riwayat catatan Anda.
              </p>
              <button
                type="button"
                onClick={signOut}
                disabled={isSigningOut}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#ba1a1a] bg-[#ffdad6] px-4 text-sm font-semibold text-[#93000a] transition hover:bg-[#ba1a1a] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba1a1a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSigningOut ? "Mengakhiri sesi..." : "Keluar dari Akun"}
              </button>
            </section>

            <section className="flex flex-col gap-3 rounded-2xl border border-[#dedbd4] bg-white p-4 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  setPasswordError("");
                  setPasswordOpen(true);
                }}
                className="min-h-11 w-full rounded-full border border-[#dedbd4] bg-[#f6f3f2] px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                Ubah Kata Sandi
              </button>
              <button
                type="button"
                onClick={signOut}
                disabled={isSigningOut}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#ba1a1a] bg-[#ffdad6] px-4 text-sm font-semibold text-[#93000a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSigningOut ? "Mengakhiri sesi..." : "Keluar dari Akun"}
              </button>
            </section>
          </div>

          <p className="text-xs leading-5 text-[#74776f] lg:col-span-12">
            Pengaturan pada halaman ini hanya disimpan sementara di tampilan ini. Perubahan profil, notifikasi, dan keamanan belum terhubung ke server.
          </p>
          {notice && (
            <p
              className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-xl bg-[#191a18] px-4 py-3 text-center text-xs leading-5 text-white shadow-lg lg:bottom-6"
              role="status"
            >
              {notice}
            </p>
          )}
        </main>
      </div>

      {passwordOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center lg:justify-end">
          <button
            type="button"
            aria-label="Tutup panel ubah kata sandi"
            onClick={() => setPasswordOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-dialog-title"
            className="relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border-t border-[#dedbd4] bg-white p-5 sm:max-w-lg sm:rounded-2xl sm:border lg:h-full lg:max-h-none lg:rounded-none lg:border-y-0 lg:border-l lg:border-r-0 lg:border-t-0 lg:p-8"
          >
            <header className="flex items-center justify-between gap-4">
              <h2 id="password-dialog-title" className="text-xl font-semibold">
                Ubah Kata Sandi
              </h2>
              <button
                type="button"
                aria-label="Tutup panel"
                onClick={() => setPasswordOpen(false)}
                className="flex size-10 items-center justify-center rounded-full border border-[#dedbd4] text-[#555952] hover:bg-[#f6f3f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                <Icon name="close" className="size-4" />
              </button>
            </header>
            <p className="mt-2 text-xs leading-5 text-[#74776f]">
              Prototipe ini tidak mengubah kata sandi. Jangan masukkan kata sandi yang Anda gunakan.
            </p>
            <form
              className="mt-6 flex flex-col gap-4"
              onSubmit={handlePasswordSubmit}
            >
              <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                Kata Sandi Saat Ini
                <input
                  required
                  type="password"
                  name="current-password"
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi saat ini"
                  className={fieldClassName}
                />
              </label>
              <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                Kata Sandi Baru
                <input
                  required
                  minLength={8}
                  type="password"
                  name="new-password"
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className={fieldClassName}
                />
              </label>
              <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                Konfirmasi Kata Sandi Baru
                <input
                  required
                  minLength={8}
                  type="password"
                  name="confirm-password"
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi baru"
                  className={fieldClassName}
                />
              </label>
              {passwordError && (
                <p className="text-xs text-[#ba1a1a]" role="alert">
                  {passwordError}
                </p>
              )}
              <button
                type="submit"
                className="mt-2 min-h-11 w-full rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                Simpan Kata Sandi
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
