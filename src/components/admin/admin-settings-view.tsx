"use client";

import { useState } from "react";
import { AdminLayout } from "@/components/admin/admin-layout";
import { Icon } from "@/components/ui/icon";

type SettingsState = {
  requireTwoFactor: boolean;
  autoLockSession: boolean;
  failedLoginAlerts: boolean;
};

function SettingSwitch({
  label,
  description,
  mobileDescription,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  mobileDescription: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold sm:text-base">{label}</p>
        <p className="mt-1 text-xs leading-5 text-[#444749] sm:text-sm">
          <span className="hidden lg:inline">{description}</span>
          <span className="lg:hidden">{mobileDescription}</span>
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={onChange}
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] lg:h-7 lg:w-12 ${
          checked ? "justify-end bg-[#0d6c44]" : "justify-start bg-[#c4c7c9]"
        }`}
      >
        <span className="size-4 rounded-full bg-white lg:size-5" />
      </button>
    </div>
  );
}

function LogoutLink({ mobile = false }: { mobile?: boolean }) {
  return (
    <a
      href="/login"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#ba1a1a] px-5 text-sm font-semibold text-[#ba1a1a] transition-colors hover:bg-[#ffdad6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba1a1a] ${
        mobile ? "w-full" : ""
      }`}
    >
      <svg
        aria-hidden="true"
        className="size-[18px]"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
      </svg>
      Logout
    </a>
  );
}

export function AdminSettingsView() {
  const [settings, setSettings] = useState<SettingsState>({
    requireTwoFactor: true,
    autoLockSession: true,
    failedLoginAlerts: true,
  });
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [saved, setSaved] = useState(false);

  function updateSetting(key: keyof SettingsState) {
    setSettings((current) => ({ ...current, [key]: !current[key] }));
    setSaved(false);
  }

  return (
    <AdminLayout activePage="settings">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between bg-[#141313] px-4 text-[#f4f0ef] lg:hidden">
        <div>
          <h1 className="text-base font-semibold">Pengaturan</h1>
          <p className="font-mono text-[10px] tracking-wide text-[#c4c7c9]">
            KONSOL ADMIN
          </p>
        </div>
        <span className="rounded-full bg-[#2a2a2a] px-2.5 py-1 font-mono text-[10px] text-[#84d8a6]">
          {settings.requireTwoFactor ? "2FA AKTIF" : "2FA NONAKTIF"}
        </span>
      </header>

      <header className="sticky top-0 z-20 hidden min-h-20 items-center justify-between gap-6 border-b border-[#c4c7c9] bg-[#fcf8f8]/95 px-8 py-4 backdrop-blur lg:flex xl:px-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pengaturan Konsol</h1>
          <p className="mt-1 text-sm text-[#444749]">
            Konfigurasi keamanan akses admin, batas Kas Bersama, dan retensi log sistem
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSaved(true)}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
        >
          <Icon name="check" className="size-[18px]" />
          {saved ? "Pengaturan Tersimpan" : "Simpan Perubahan"}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 pb-24 sm:gap-6 sm:p-6 lg:gap-6 lg:px-8 lg:py-8">
        <p className="rounded-xl border border-[#c4c7c9] bg-white px-4 py-3 text-xs leading-5 text-[#444749]">
          Pengaturan ini merupakan prototipe. Perubahan hanya berlaku di tampilan ini dan belum mengubah konfigurasi server.
        </p>

        <section
          aria-label="Identitas administrator"
          className="flex items-center justify-between gap-3 rounded-2xl bg-[#c4eed5] p-4 text-[#002111] sm:p-6"
        >
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#2a2a2a] text-sm font-bold text-white sm:size-14 sm:text-base">
              RW
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold sm:text-lg">Raka Wijaya</h2>
              <p className="truncate text-xs text-[#444749] sm:text-sm">
                raka.wijaya@kasku.id
                <span className="hidden sm:inline"> · Administrator Utama</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full bg-[#2a2a2a] px-3 py-1.5 font-mono text-[10px] text-[#84d8a6] lg:inline-flex">
              {settings.requireTwoFactor ? "2FA AKTIF" : "2FA NONAKTIF"}
            </span>
            <span className="rounded-full bg-[#2a2a2a] px-3 py-1.5 font-mono text-[10px] text-[#84d8a6]">
              <span className="hidden sm:inline">TERISOLASI</span>
              <span className="sm:hidden">ADMIN</span>
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6 lg:p-7">
          <header className="mb-2 sm:mb-3">
            <h2 className="text-base font-semibold sm:text-lg">
              <span className="hidden lg:inline">Keamanan &amp; Sesi Admin</span>
              <span className="lg:hidden">Keamanan Konsol</span>
            </h2>
            <p className="mt-1 text-xs text-[#444749] sm:text-sm">
              <span className="hidden lg:inline">
                Kontrol autentikasi dan perlindungan akses konsol admin
              </span>
              <span className="lg:hidden">Kontrol akses konsol administrator</span>
            </p>
          </header>
          <div className="divide-y divide-[#e5e2e1]">
            <SettingSwitch
              label="Wajibkan Autentikasi 2 Faktor (2FA)"
              description="Setiap admin harus memverifikasi kode OTP saat masuk"
              mobileDescription="Verifikasi OTP saat masuk"
              checked={settings.requireTwoFactor}
              onChange={() => updateSetting("requireTwoFactor")}
            />
            <SettingSwitch
              label="Kunci Sesi Otomatis (15 Menit)"
              description="Keluarkan sesi konsol jika tidak ada aktivitas selama 15 menit"
              mobileDescription="Keluar otomatis saat diam"
              checked={settings.autoLockSession}
              onChange={() => updateSetting("autoLockSession")}
            />
            <div className="hidden lg:block">
              <SettingSwitch
                label="Peringatan Percobaan Login Gagal"
                description="Kirim notifikasi jika ada 3x percobaan sandi salah berturut-turut"
                mobileDescription="Kirim notifikasi untuk percobaan login gagal"
                checked={settings.failedLoginAlerts}
                onChange={() => updateSetting("failedLoginAlerts")}
              />
            </div>
          </div>
        </section>

        <section className="hidden items-center justify-between gap-6 rounded-2xl border border-[#c4c7c9] bg-[#f0f3f0] p-6 lg:flex">
          <div>
            <h2 className="text-base font-semibold sm:text-lg">
              Mode Pemeliharaan &amp; Sesi
            </h2>
            <p className="mt-1 text-sm text-[#444749]">
              Aktifkan mode baca-saja sementara atau keluar dari sesi konsol admin
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              aria-pressed={maintenanceMode}
              onClick={() => {
                setMaintenanceMode((active) => !active);
                setSaved(false);
              }}
              className={`min-h-11 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] ${
                maintenanceMode
                  ? "bg-[#ffdad6] text-[#93000a]"
                  : "border border-[#c4c7c9] bg-white text-[#1c1b1b] hover:bg-[#f6f3f2]"
              }`}
            >
              Mode Baca-Saja: {maintenanceMode ? "Aktif" : "Nonaktif"}
            </button>
            <LogoutLink />
          </div>
        </section>

        {saved && (
          <p className="text-xs text-[#0d6c44] lg:hidden" role="status">
            Perubahan tersimpan sementara di tampilan ini.
          </p>
        )}

        <section className="flex flex-col gap-3 lg:hidden">
          <button
            type="button"
            onClick={() => setSaved(true)}
            className="min-h-11 w-full rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
          >
            {saved ? "Pengaturan Tersimpan" : "Simpan Perubahan"}
          </button>
          <LogoutLink mobile />
        </section>
      </main>
    </AdminLayout>
  );
}
