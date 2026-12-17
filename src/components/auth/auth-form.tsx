"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { authClient } from "@/lib/auth-client";
import {
  pendingRegistrationEmailChangedEvent,
  pendingRegistrationEmailKey,
} from "@/lib/auth-flow";

type AuthFormProps = {
  mode: "login" | "register";
};

const strengthLabels = ["Belum diisi", "Lemah", "Cukup", "Baik", "Kuat"];

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = [
    password.length >= 8,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const passwordValue = String(formData.get("password") ?? "");

    setNotice("");
    setIsSubmitting(true);

    if (isRegister) {
      try {
        const name = String(formData.get("name") ?? "").trim();
        const { error } = await authClient.signUp.email({
          name,
          email,
          password: passwordValue,
        });

        if (error) {
          setNotice("Pendaftaran belum berhasil. Periksa kembali data atau gunakan email lain.");
          setIsSubmitting(false);
          return;
        }
      } catch {
        setNotice("Layanan autentikasi sedang tidak dapat dihubungi. Coba beberapa saat lagi.");
        setIsSubmitting(false);
        return;
      }

      try {
        sessionStorage.setItem(pendingRegistrationEmailKey, email);
        window.dispatchEvent(new Event(pendingRegistrationEmailChangedEvent));
      } catch {
        setNotice("Masukkan email pendaftaran secara manual pada langkah verifikasi.");
      }
      router.push("/verify-otp");
      setIsSubmitting(false);
      return;
    }

    try {
      const { error } = await authClient.signIn.email({
        email,
        password: passwordValue,
      });

      if (error) {
        setNotice("Email atau kata sandi salah, atau email Anda belum diverifikasi.");
        return;
      }

      router.push("/dashboard");
    } catch {
      setNotice("Layanan autentikasi sedang tidak dapat dihubungi. Coba beberapa saat lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-[#fcf8f5] text-[#191a18] lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative flex min-h-[270px] flex-col overflow-hidden bg-[#171916] px-6 py-6 text-white sm:px-10 lg:min-h-screen lg:px-14 lg:py-10">
        <div className="absolute -right-32 top-10 size-[420px] rounded-full border border-white/10" />
        <div className="absolute -right-12 top-28 size-[300px] rounded-full border border-white/10" />
        <Link className="relative z-10 inline-flex w-fit items-center gap-2.5" href="/">
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-sm font-bold text-[#171916]">
            O
          </span>
          <span className="text-xl font-semibold tracking-[-0.06em]">OTW</span>
        </Link>

        <div className="relative z-10 my-auto hidden max-w-xl py-14 lg:block">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c5c8bf]">
            <span className="size-1.5 rounded-full bg-[#84d8a6]" />
            Catat · pantau · seimbang
          </p>
          <h1 className="mt-6 text-5xl font-medium leading-[1.03] tracking-[-0.075em] xl:text-6xl">
            Kejelasan penuh atas pemasukan dan pengeluaran Anda.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-[#b8bbb3]">
            Satu ruang untuk memahami ke mana uang Anda pergi, dan apa yang
            ingin Anda capai berikutnya.
          </p>

          <div className="mt-12 max-w-md rounded-2xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-[#aeb2a9]">
                  Desember 2026
                </p>
                <p className="mt-3 text-xs text-[#b8bbb3]">Selisih bersih</p>
                <p className="mt-1 text-3xl font-semibold tracking-[-0.06em] tabular-nums">
                  Rp 9.600.000
                </p>
              </div>
              <span className="rounded-full bg-[#0d6c44]/40 px-2.5 py-1 text-[10px] font-semibold text-[#a0f5c1]">
                +52% surplus
              </span>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white/[0.06] p-3">
                <p className="text-[10px] text-[#aeb2a9]">Pemasukan</p>
                <p className="mt-1 text-sm font-medium text-[#a0f5c1]">+Rp 18.500.000</p>
              </div>
              <div className="rounded-xl bg-white/[0.06] p-3">
                <p className="text-[10px] text-[#aeb2a9]">Pengeluaran</p>
                <p className="mt-1 text-sm font-medium text-[#ffb4a5]">−Rp 8.900.000</p>
              </div>
            </div>
            <p className="mt-4 text-[9px] text-[#92968d]">Data contoh · bukan data akun</p>
          </div>
        </div>

        <div className="relative z-10 mt-7 lg:hidden">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c5c8bf]">
            Catat · pantau · seimbang
          </p>
          <h1 className="mt-2 max-w-lg text-3xl font-medium leading-tight tracking-[-0.06em] sm:text-4xl">
            Kejelasan penuh atas arus kas Anda.
          </h1>
          <p className="mt-2 text-xs text-[#b8bbb3] sm:text-sm">
            Pemasukan dan pengeluaran, dalam satu pandangan.
          </p>
        </div>

        <p className="relative z-10 mt-auto hidden pt-10 text-[10px] text-[#92968d] lg:block">
          OTW · RUANG KEUANGAN PRIBADI · 2026
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex items-center justify-between gap-4 lg:hidden">
            <Link className="inline-flex items-center gap-2 text-sm font-semibold" href="/">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#191a18] text-xs text-white">O</span>
              OTW
            </Link>
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#777a71]">
              Ruang pribadi
            </span>
          </div>

          <div className="flex gap-1 rounded-full border border-[#e5e1da] bg-[#f3f0eb] p-1">
            <Link
              aria-current={!isRegister ? "page" : undefined}
              className={`flex-1 rounded-full px-4 py-2.5 text-center text-sm font-semibold transition ${
                !isRegister ? "bg-white text-[#191a18] shadow-sm" : "text-[#777a71] hover:text-[#191a18]"
              }`}
              href="/login"
            >
              Masuk
            </Link>
            <Link
              aria-current={isRegister ? "page" : undefined}
              className={`flex-1 rounded-full px-4 py-2.5 text-center text-sm font-semibold transition ${
                isRegister ? "bg-white text-[#191a18] shadow-sm" : "text-[#777a71] hover:text-[#191a18]"
              }`}
              href="/register"
            >
              Daftar akun
            </Link>
          </div>

          <div className="mt-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0d6c44]">
              {isRegister ? "Mulai dari sini" : "Selamat datang kembali"}
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.065em]">
              {isRegister ? "Buat ruang keuangan Anda." : "Masuk ke OTW."}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#72756e]">
              {isRegister
                ? "Mulai catat arus kas pribadi dengan rapi."
                : "Masuk untuk mencatat pemasukan dan pengeluaran hari ini."}
            </p>
          </div>

          <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
            {isRegister && (
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[#4c4f49]">Nama lengkap</span>
                <input
                  autoComplete="name"
                  className="auth-input"
                  name="name"
                  placeholder="Nama Anda"
                  required
                />
              </label>
            )}
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#4c4f49]">Email</span>
              <input
                autoComplete="email"
                className="auth-input"
                name="email"
                placeholder="nama@email.com"
                required
                type="email"
              />
            </label>
            <div>
              <label className="mb-2 block text-xs font-semibold text-[#4c4f49]" htmlFor="auth-password">
                Kata sandi
              </label>
              <div className="relative">
                <input
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  className="auth-input pr-14"
                  id="auth-password"
                  minLength={isRegister ? 8 : undefined}
                  name="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isRegister ? "Minimal 8 karakter" : "Masukkan kata sandi"}
                  required
                  type={showPassword ? "text" : "password"}
                />
                <button
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#777a71] hover:text-[#191a18]"
                  onClick={() => setShowPassword((value) => !value)}
                  type="button"
                >
                  <span className="text-xs">{showPassword ? "Sembunyi" : "Lihat"}</span>
                </button>
              </div>
            </div>

            {isRegister ? (
              <div aria-live="polite" className="pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#777a71]">
                    Kekuatan sandi: gunakan huruf, angka, dan simbol
                  </span>
                  <span className="font-semibold text-[#51544e]">
                    {strengthLabels[strength]}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1">
                  {[0, 1, 2, 3].map((level) => (
                    <span
                      className={`h-1 rounded-full ${
                        level < strength ? "bg-[#0d6c44]" : "bg-[#e6e3dd]"
                      }`}
                      key={level}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <button
                  className="text-xs font-medium text-[#0d6c44] hover:underline"
                  onClick={() => setNotice("Pemulihan kata sandi belum tersedia di halaman ini.")}
                  type="button"
                >
                  Lupa sandi?
                </button>
              </div>
            )}

            <button
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#191a18] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#0d6c44] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting
                ? "Memproses..."
                : isRegister
                  ? "Daftar akun"
                  : "Masuk ke ruang kerja"}
              {!isSubmitting && <Icon className="size-4" name="arrow-right" />}
            </button>
          </form>

          {notice && (
            <p
              aria-live="polite"
              className="mt-4 rounded-xl border border-[#e6dfce] bg-[#f5f0e2] px-4 py-3 text-xs leading-5 text-[#625a43]"
              role="status"
            >
              {notice}
            </p>
          )}

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-[#e9e6df] bg-white/70 p-3.5">
            <Icon className="mt-0.5 size-4 shrink-0 text-[#0d6c44]" name="shield" />
            <p className="text-[11px] leading-5 text-[#777a71]">
              {isRegister
                ? "Kata sandi diproses di server dan disimpan dalam bentuk hash. Verifikasi email diperlukan sebelum akun dapat digunakan."
                : "Masuk menggunakan alamat email terverifikasi. Sesi autentikasi dikelola di server."}
            </p>
          </div>

          <p className="mt-8 text-center text-[10px] text-[#969890]">
            Dengan melanjutkan, Anda menyetujui ketentuan penggunaan OTW.
          </p>
        </div>
      </section>
    </main>
  );
}
