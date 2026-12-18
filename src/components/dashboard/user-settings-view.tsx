"use client";

import { useEffect, useState, type FormEvent } from "react";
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

type Preferences = {
  currency: string;
  periodStart: number;
  quickAmounts: boolean;
  dailyReminder: boolean;
  sharedActivity: boolean;
  weeklySummary: boolean;
};

const defaultPreferences: Preferences = {
  currency: "IDR",
  periodStart: 1,
  quickAmounts: true,
  dailyReminder: false,
  sharedActivity: false,
  weeklySummary: false,
};

export function UserSettingsView() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [initialEmail, setInitialEmail] = useState("");
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [notice, setNotice] = useState("");
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const [isUpdatingTwoFactor, setIsUpdatingTwoFactor] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const response = await fetch("/api/user/settings", { cache: "no-store" });
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) throw new Error("Settings could not be loaded.");

        const result = (await response.json()) as {
          user: { name: string; email: string; twoFactorEnabled: boolean };
          preferences: Preferences;
        };
        if (!active) return;
        setName(result.user.name);
        setEmail(result.user.email);
        setInitialEmail(result.user.email);
        setTwoFactorEnabled(result.user.twoFactorEnabled);
        setPreferences(result.preferences);
      } catch {
        if (active) setNotice("Pengaturan gagal dimuat. Muat ulang halaman untuk mencoba lagi.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadSettings();
    return () => {
      active = false;
    };
  }, [router]);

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

  async function saveSettings() {
    setIsSaving(true);
    setNotice("");

    try {
      if (email.trim().toLowerCase() !== initialEmail.toLowerCase()) {
        const { error } = await authClient.changeEmail({
          newEmail: email.trim().toLowerCase(),
          callbackURL: "/dashboard/pengaturan",
        });
        if (error) {
          setNotice("Permintaan perubahan email gagal. Periksa alamat email dan coba lagi.");
          return;
        }
      }

      const response = await fetch("/api/user/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, preferences }),
      });
      if (!response.ok) {
        setNotice("Pengaturan gagal disimpan. Periksa kembali data dan coba lagi.");
        return;
      }

      const result = (await response.json()) as {
        user: { name: string; email: string };
        preferences: Preferences;
      };
      setName(result.user.name);
      setPreferences(result.preferences);
      if (email.trim().toLowerCase() !== initialEmail.toLowerCase()) {
        setEmail(initialEmail);
        setNotice("Tautan konfirmasi perubahan email telah dikirim ke alamat email saat ini.");
      } else {
        setNotice("Perubahan pengaturan berhasil disimpan.");
      }
    } catch {
      setNotice("Layanan pengaturan tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsSaving(false);
    }
  }

  function updatePreference<K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) {
    setPreferences((current) => ({ ...current, [key]: value }));
    setNotice("");
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const form = event.currentTarget;
    const currentPassword = String(formData.get("current-password"));
    const newPassword = String(formData.get("new-password"));
    const confirmation = String(formData.get("confirm-password"));

    setPasswordError("");
    if (newPassword !== confirmation) {
      setPasswordError("Konfirmasi kata sandi baru belum sama.");
      return;
    }

    setIsChangingPassword(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (error) {
        setPasswordError("Kata sandi saat ini salah atau kata sandi baru tidak memenuhi syarat.");
        return;
      }

      form.reset();
      setPasswordOpen(false);
      setNotice("Kata sandi berhasil diubah. Sesi di perangkat lain telah diakhiri.");
    } catch {
      setPasswordError("Layanan autentikasi tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsDeleting(true);
    setNotice("");

    try {
      const response = await fetch("/api/user/account", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          password: String(formData.get("delete-password")),
          confirmation: String(formData.get("delete-confirmation")),
        }),
      });
      if (!response.ok) {
        setNotice(
          response.status === 409
            ? "Akun administrator terakhir tidak dapat dinonaktifkan."
            : "Akun tidak dapat dinonaktifkan. Periksa kata sandi dan email konfirmasi.",
        );
        return;
      }

      router.replace("/login?account=deactivated");
      router.refresh();
    } catch {
      setNotice("Layanan akun tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleTwoFactorSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("two-factor-password"));
    setIsUpdatingTwoFactor(true);
    setNotice("");

    try {
      const result = twoFactorEnabled
        ? await authClient.twoFactor.disable({ password })
        : await authClient.twoFactor.enable({ password, method: "otp" });

      if (result.error) {
        setNotice("Pengaturan verifikasi dua faktor gagal diperbarui. Periksa kata sandi.");
        return;
      }

      const nextEnabled = !twoFactorEnabled;
      setTwoFactorEnabled(nextEnabled);
      setTwoFactorOpen(false);
      setNotice(
        nextEnabled
          ? "2FA email aktif. Kode akan diminta saat masuk berikutnya."
          : "2FA email telah dinonaktifkan.",
      );
    } catch {
      setNotice("Layanan autentikasi tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsUpdatingTwoFactor(false);
    }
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
            disabled={isLoading || isSaving}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#0d6c44] px-4 text-xs font-semibold text-white transition hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] sm:min-h-11 sm:px-5 sm:text-sm"
          >
            <Icon name="check" className="size-4" />
            <span className="hidden sm:inline">
              {isSaving ? "Menyimpan..." : "Simpan Perubahan"}
            </span>
            <span className="sm:hidden">{isSaving ? "Menyimpan..." : "Simpan"}</span>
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
                  {name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0] ?? "")
                    .join("")
                    .toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold sm:text-lg">
                    {isLoading ? "Memuat profil..." : name}
                  </p>
                  <p className="truncate text-xs text-[#74776f] sm:text-sm">
                    Email terverifikasi · Profil tersimpan di akun OTW
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                  Nama Lengkap
                  <input
                    type="text"
                    required
                    maxLength={80}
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
                  <span className="text-[11px] font-normal text-[#74776f]">
                    Perubahan email memerlukan konfirmasi dari alamat email saat ini.
                  </span>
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
                    value={preferences.currency}
                    onChange={(event) =>
                      updatePreference("currency", event.target.value)
                    }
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
                    value={preferences.periodStart}
                    onChange={(event) =>
                      updatePreference("periodStart", Number(event.target.value))
                    }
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
                  checked={preferences.quickAmounts}
                  onChange={() =>
                    updatePreference("quickAmounts", !preferences.quickAmounts)
                  }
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
                  Simpan preferensi untuk layanan notifikasi mendatang. Email pengingat belum dikirim.
                </p>
              </header>
              <div className="mt-2 divide-y divide-[#e7e4dd]">
                <ToggleRow
                  label="Pengingat Catat Harian"
                  description="Preferensi pengingat pukul 20:00 WIB; pengiriman belum tersedia"
                  checked={preferences.dailyReminder}
                  onChange={() =>
                    updatePreference("dailyReminder", !preferences.dailyReminder)
                  }
                />
                <ToggleRow
                  label="Aktivitas Kas Bersama"
                  description="Preferensi pemberitahuan aktivitas; pengiriman belum tersedia"
                  checked={preferences.sharedActivity}
                  onChange={() =>
                    updatePreference("sharedActivity", !preferences.sharedActivity)
                  }
                />
                <ToggleRow
                  label="Ringkasan Arus Kas Mingguan"
                  description="Preferensi ringkasan mingguan; pengiriman belum tersedia"
                  checked={preferences.weeklySummary}
                  onChange={() =>
                    updatePreference("weeklySummary", !preferences.weeklySummary)
                  }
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
                <h2 className="text-lg font-semibold">Keamanan Akun</h2>
                <p className="mt-2 text-sm leading-5 text-[#444749]">
                  Kata sandi dikelola aman. Verifikasi OTP email saat masuk:{" "}
                  {twoFactorEnabled ? "aktif" : "nonaktif"}.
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
              <button
                type="button"
                onClick={() => setTwoFactorOpen(true)}
                className="min-h-11 w-full rounded-full border border-white px-4 text-sm font-semibold text-[#191a18] transition hover:bg-white/70"
              >
                {twoFactorEnabled ? "Nonaktifkan 2FA" : "Aktifkan 2FA Email"}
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
                <span className="text-[#74776f]">Data akun</span>
                <span className="font-mono font-medium text-[#1c1b1b]">
                  Profil · Preferensi · Workspace
                </span>
              </div>
              <a
                href="/api/user/export"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#dedbd4] px-4 text-sm font-semibold transition hover:bg-[#f6f3f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                Siapkan Arsip Data
              </a>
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
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="min-h-11 w-full rounded-full border border-[#dedbd4] px-4 text-sm font-semibold text-[#93000a] transition hover:bg-[#ffdad6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba1a1a]"
              >
                Nonaktifkan Akun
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
                onClick={() => setTwoFactorOpen(true)}
                className="min-h-11 w-full rounded-full border border-[#dedbd4] bg-[#f6f3f2] px-4 text-sm font-semibold"
              >
                {twoFactorEnabled ? "Nonaktifkan 2FA" : "Aktifkan 2FA Email"}
              </button>
              <button
                type="button"
                onClick={signOut}
                disabled={isSigningOut}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#ba1a1a] bg-[#ffdad6] px-4 text-sm font-semibold text-[#93000a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSigningOut ? "Mengakhiri sesi..." : "Keluar dari Akun"}
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="min-h-11 w-full rounded-full border border-[#dedbd4] px-4 text-sm font-semibold text-[#93000a]"
              >
                Nonaktifkan Akun
              </button>
            </section>
          </div>

          <p className="text-xs leading-5 text-[#74776f] lg:col-span-12">
            Preferensi notifikasi disimpan ke akun, tetapi pengiriman email pengingat belum tersedia.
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
              Kata sandi saat ini digunakan untuk memverifikasi perubahan. Sesi lain akan diakhiri setelah kata sandi diperbarui.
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
                disabled={isChangingPassword}
                className="mt-2 min-h-11 w-full rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
              >
                {isChangingPassword ? "Menyimpan..." : "Simpan Kata Sandi"}
              </button>
            </form>
          </section>
        </div>
      )}

      {twoFactorOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
          <button
            type="button"
            aria-label="Tutup pengaturan verifikasi dua faktor"
            onClick={() => setTwoFactorOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="two-factor-title"
            className="relative z-10 w-full rounded-t-2xl bg-white p-5 sm:max-w-lg sm:rounded-2xl"
          >
            <h2 id="two-factor-title" className="text-xl font-semibold">
              {twoFactorEnabled ? "Nonaktifkan 2FA?" : "Aktifkan 2FA email"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#555952]">
              {twoFactorEnabled
                ? "Kode email tidak lagi diminta saat masuk."
                : "Kode OTP email akan diminta saat Anda masuk di perangkat baru."}
            </p>
            <form className="mt-5 flex flex-col gap-4" onSubmit={handleTwoFactorSubmit}>
              <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                Kata sandi saat ini
                <input
                  required
                  type="password"
                  name="two-factor-password"
                  autoComplete="current-password"
                  className={fieldClassName}
                />
              </label>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setTwoFactorOpen(false)}
                  className="min-h-11 rounded-full border border-[#dedbd4] px-5 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingTwoFactor}
                  className="min-h-11 rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {isUpdatingTwoFactor ? "Menyimpan..." : "Konfirmasi"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
          <button
            type="button"
            aria-label="Tutup konfirmasi nonaktifkan akun"
            onClick={() => setDeleteOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="relative z-10 w-full rounded-t-2xl bg-white p-5 sm:max-w-lg sm:rounded-2xl"
          >
            <h2 id="delete-account-title" className="text-xl font-semibold text-[#93000a]">
              Nonaktifkan akun?
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#555952]">
              Akun dan workspace pribadi akan disembunyikan, semua sesi akan
              diakhiri, dan admin dapat memulihkannya. Data tidak dihapus permanen.
            </p>
            <form className="mt-5 flex flex-col gap-4" onSubmit={handleDeleteAccount}>
              <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                Kata sandi saat ini
                <input
                  required
                  type="password"
                  name="delete-password"
                  autoComplete="current-password"
                  className={fieldClassName}
                />
              </label>
              <label className="flex flex-col gap-2 text-xs font-semibold text-[#555952]">
                Ketik email akun untuk konfirmasi
                <input
                  required
                  type="email"
                  name="delete-confirmation"
                  autoComplete="email"
                  className={fieldClassName}
                />
              </label>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteOpen(false)}
                  className="min-h-11 rounded-full border border-[#dedbd4] px-5 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isDeleting}
                  className="min-h-11 rounded-full bg-[#ba1a1a] px-5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {isDeleting ? "Menonaktifkan..." : "Konfirmasi nonaktifkan"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
