"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminLayout } from "@/components/admin/admin-layout";
import { Icon } from "@/components/ui/icon";
import { authClient } from "@/lib/auth-client";

type SettingsState = {
  requireTwoFactor: boolean;
  autoLockSession: boolean;
  failedLoginAlerts: boolean;
  maintenanceMode: boolean;
};

type DeletedUser = {
  id: string;
  name: string;
  email: string;
  deletedAt: string;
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
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  async function signOut() {
    setIsSigningOut(true);
    setSignOutError("");
    try {
      const { error } = await authClient.signOut();
      if (error) {
        setSignOutError("Sesi belum dapat diakhiri. Coba kembali.");
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch {
      setSignOutError("Layanan autentikasi tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className={mobile ? "w-full" : ""}>
      <button
        type="button"
        onClick={signOut}
        disabled={isSigningOut}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#ba1a1a] px-5 text-sm font-semibold text-[#ba1a1a] transition-colors hover:bg-[#ffdad6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba1a1a] disabled:opacity-60 ${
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
        {isSigningOut ? "Keluar..." : "Keluar"}
      </button>
      {signOutError && (
        <p role="alert" className="mt-2 text-xs text-[#ba1a1a]">
          {signOutError}
        </p>
      )}
    </div>
  );
}

export function AdminSettingsView() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [settings, setSettings] = useState<SettingsState>({
    requireTwoFactor: false,
    autoLockSession: false,
    failedLoginAlerts: false,
    maintenanceMode: false,
  });
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletedUsers, setDeletedUsers] = useState<DeletedUser[]>([]);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const [settingsResponse, usersResponse] = await Promise.all([
          fetch("/api/admin/settings", { cache: "no-store" }),
          fetch("/api/admin/deleted-users", { cache: "no-store" }),
        ]);
        if (!settingsResponse.ok || !usersResponse.ok) {
          throw new Error("Admin settings could not be loaded.");
        }

        const settingsResult = (await settingsResponse.json()) as {
          settings: SettingsState;
        };
        const usersResult = (await usersResponse.json()) as {
          users: DeletedUser[];
        };
        if (!active) return;
        setSettings(settingsResult.settings);
        setDeletedUsers(usersResult.users);
      } catch {
        if (active) setNotice("Pengaturan admin gagal dimuat. Muat ulang halaman untuk mencoba lagi.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadSettings();
    return () => {
      active = false;
    };
  }, []);

  function updateSetting(key: keyof SettingsState) {
    setSettings((current) => ({ ...current, [key]: !current[key] }));
    setSaved(false);
    setNotice("");
  }

  async function saveSettings() {
    setIsSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!response.ok) {
        setNotice("Pengaturan gagal disimpan. Pastikan akses administrator masih aktif.");
        return;
      }
      const result = (await response.json()) as { settings: SettingsState };
      setSettings(result.settings);
      setSaved(true);
      setNotice("Pengaturan admin berhasil disimpan.");
      router.refresh();
    } catch {
      setNotice("Layanan pengaturan admin tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsSaving(false);
    }
  }

  async function restoreUser(userId: string) {
    setRestoringId(userId);
    setNotice("");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/restore`, {
        method: "POST",
      });
      if (!response.ok) {
        setNotice("Akun tidak dapat dipulihkan. Muat ulang daftar dan coba lagi.");
        return;
      }
      setDeletedUsers((users) => users.filter((user) => user.id !== userId));
      setNotice("Akun dan workspace pribadi berhasil dipulihkan. Pengguna harus masuk kembali.");
    } catch {
      setNotice("Layanan pemulihan akun tidak dapat dihubungi. Coba kembali.");
    } finally {
      setRestoringId(null);
    }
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
          {settings.requireTwoFactor ? "2FA WAJIB" : "2FA OPSIONAL"}
        </span>
      </header>

      <header className="sticky top-0 z-20 hidden min-h-20 items-center justify-between gap-6 border-b border-[#c4c7c9] bg-[#fcf8f8]/95 px-8 py-4 backdrop-blur lg:flex xl:px-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pengaturan Konsol</h1>
          <p className="mt-1 text-sm text-[#444749]">
            Konfigurasi akses admin, sesi login, dan pemeliharaan platform
          </p>
        </div>
        <button
          type="button"
          onClick={saveSettings}
          disabled={isLoading || isSaving}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
        >
          <Icon name="check" className="size-[18px]" />
          {isSaving ? "Menyimpan..." : saved ? "Pengaturan Tersimpan" : "Simpan Perubahan"}
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 pb-24 sm:gap-6 sm:p-6 lg:gap-6 lg:px-8 lg:py-8">
        <p className="rounded-xl border border-[#c4c7c9] bg-white px-4 py-3 text-xs leading-5 text-[#444749]">
          Perubahan disimpan di database. Maintenance mode membatasi dashboard pengguna; akses admin dan autentikasi tetap tersedia.
        </p>

        <section
          aria-label="Identitas administrator"
          className="flex items-center justify-between gap-3 rounded-2xl bg-[#c4eed5] p-4 text-[#002111] sm:p-6"
        >
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#2a2a2a] text-sm font-bold text-white sm:size-14 sm:text-base">
              {session?.user.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase() || "AD"}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold sm:text-lg">
                {session?.user.name || "Administrator"}
              </h2>
              <p className="truncate text-xs text-[#444749] sm:text-sm">
                {session?.user.email || "Memuat akun administrator"}
                <span className="hidden sm:inline"> · Administrator Platform</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full bg-[#2a2a2a] px-3 py-1.5 font-mono text-[10px] text-[#84d8a6] lg:inline-flex">
              {settings.requireTwoFactor ? "2FA WAJIB" : "2FA OPSIONAL"}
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

        <section className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#c4c7c9] bg-[#f0f3f0] p-4 sm:flex-row sm:items-center sm:p-6">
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
              aria-pressed={settings.maintenanceMode}
              onClick={() => updateSetting("maintenanceMode")}
              className={`min-h-11 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] ${
                settings.maintenanceMode
                  ? "bg-[#ffdad6] text-[#93000a]"
                  : "border border-[#c4c7c9] bg-white text-[#1c1b1b] hover:bg-[#f6f3f2]"
              }`}
            >
              Mode Pemeliharaan: {settings.maintenanceMode ? "Aktif" : "Nonaktif"}
            </button>
            <LogoutLink />
          </div>
        </section>

        <section className="rounded-2xl border border-[#c4c7c9] bg-white p-4 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold sm:text-lg">Akun yang dinonaktifkan</h2>
            <p className="mt-1 text-sm text-[#444749]">
              Pulihkan akun soft-delete tanpa menghapus riwayat autentikasinya.
            </p>
          </div>
          {deletedUsers.length === 0 ? (
            <p className="text-sm text-[#747779]">Tidak ada akun yang menunggu pemulihan.</p>
          ) : (
            <ul className="divide-y divide-[#e5e2e1]">
              {deletedUsers.map((user) => (
                <li key={user.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-[#444749]">{user.email}</p>
                    <p className="text-xs text-[#747779]">
                      Dinonaktifkan {new Date(user.deletedAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => restoreUser(user.id)}
                    disabled={restoringId === user.id}
                    className="min-h-10 shrink-0 rounded-full border border-[#0d6c44] px-4 text-sm font-semibold text-[#0d6c44] disabled:opacity-60"
                  >
                    {restoringId === user.id ? "Memulihkan..." : "Pulihkan"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {notice && <p className="text-sm text-[#444749]" role="status">{notice}</p>}

        <section className="flex flex-col gap-3 lg:hidden">
          <button
            type="button"
            onClick={saveSettings}
            disabled={isLoading || isSaving}
            className="min-h-11 w-full rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#095b38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
          >
            {isSaving ? "Menyimpan..." : saved ? "Pengaturan Tersimpan" : "Simpan Perubahan"}
          </button>
          <LogoutLink mobile />
        </section>
      </main>
    </AdminLayout>
  );
}
