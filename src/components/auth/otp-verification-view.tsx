"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { authClient } from "@/lib/auth-client";
import {
  getPendingRegistrationEmail,
  pendingRegistrationStorageError,
  pendingRegistrationEmailChangedEvent,
  pendingRegistrationEmailKey,
  subscribeToPendingRegistrationEmail,
} from "@/lib/auth-flow";
const emptyCode = ["", "", "", "", "", ""];

export function OtpVerificationView() {
  const router = useRouter();
  const storedEmail = useSyncExternalStore(
    subscribeToPendingRegistrationEmail,
    getPendingRegistrationEmail,
    () => "",
  );
  const storageError = storedEmail === pendingRegistrationStorageError;
  const email = storageError ? "" : storedEmail;
  const [manualEmail, setManualEmail] = useState("");
  const [code, setCode] = useState(emptyCode);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const activeEmail = (email || manualEmail).trim().toLowerCase();

  function updateDigit(index: number, event: ChangeEvent<HTMLInputElement>) {
    const digits = event.target.value.replace(/\D/g, "").slice(0, 6 - index);
    if (!digits) {
      setCode((current) => current.map((digit, position) => position === index ? "" : digit));
      setNotice("");
      return;
    }

    setCode((current) => {
      const next = [...current];
      for (let offset = 0; offset < digits.length; offset += 1) {
        next[index + offset] = digits[offset];
      }
      return next;
    });
    setNotice("");
    inputRefs.current[Math.min(index + digits.length, 5)]?.focus();
  }

  function handleDigitKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeEmail) {
      setNotice("Masukkan email yang digunakan saat mendaftar.");
      return;
    }
    if (code.join("").length !== 6) {
      setNotice("Masukkan semua 6 digit kode.");
      return;
    }
    setIsSubmitting(true);
    setNotice("");

    try {
      const { error } = await authClient.emailOtp.verifyEmail({
        email: activeEmail,
        otp: code.join(""),
      });

      if (error) {
        setNotice("Kode OTP tidak valid atau kedaluwarsa. Periksa kode atau kirim kode baru.");
        return;
      }

      try {
        sessionStorage.removeItem(pendingRegistrationEmailKey);
        window.dispatchEvent(new Event(pendingRegistrationEmailChangedEvent));
      } catch {
        // Verification succeeded; storage cleanup is best effort.
      }

      router.replace("/login");
    } catch {
      setNotice("Layanan autentikasi sedang tidak dapat dihubungi. Coba beberapa saat lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resendCode() {
    if (!activeEmail) {
      setNotice("Masukkan email yang digunakan saat mendaftar.");
      return;
    }

    setIsSubmitting(true);
    setNotice("");

    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: activeEmail,
        type: "email-verification",
      });

      setNotice(
        error
          ? "Kode belum dapat dikirim. Coba kembali beberapa saat lagi."
          : "Jika akun menunggu verifikasi, kode baru akan dikirim ke email tersebut.",
      );
    } catch {
      setNotice("Layanan email sedang tidak dapat dihubungi. Coba beberapa saat lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-[#fcf8f5] text-[#191a18] lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative flex min-h-[270px] flex-col overflow-hidden bg-[#171916] px-6 py-6 text-white sm:px-10 lg:min-h-screen lg:px-14 lg:py-10">
        <div className="absolute -right-32 top-10 size-[420px] rounded-full border border-white/10" />
        <div className="absolute -right-12 top-28 size-[300px] rounded-full border border-white/10" />
        <Link href="/" className="relative z-10 inline-flex w-fit items-center gap-2.5" aria-label="OTW">
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-sm font-bold text-[#191a18]">
            O
          </span>
          <span className="text-xl font-semibold tracking-[-0.06em]">OTW</span>
        </Link>

        <div className="relative z-10 my-auto hidden max-w-xl py-14 lg:block">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c5c8bf]">
            <span className="size-1.5 rounded-full bg-[#84d8a6]" />
            LANGKAH 2 DARI 2 · AKTIVASI AKUN
          </p>
          <h1 className="mt-6 text-5xl font-medium leading-[1.03] tracking-[-0.075em] xl:text-6xl">
            Satu langkah lagi sebelum mulai mencatat.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-[#b8bbb3]">
            Verifikasi alamat email Anda sebelum menggunakan ruang keuangan OTW.
          </p>
          <section className="mt-12 max-w-md rounded-2xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.17em] text-[#aeb2a9]">
                PENDAFTARAN BARU
              </span>
              <span className="rounded-full bg-[#0d6c44]/40 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#a0f5c1]">
                VERIFIKASI EMAIL
              </span>
            </div>
            <div className="mt-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-[#aeb2a9]">
                Akun tujuan
              </p>
              <p className="mt-2 break-all text-sm font-semibold">
                {email || "Email dari pendaftaran"}
              </p>
            </div>
            <p className="mt-4 text-xs leading-5 text-[#b8bbb3]">
              Kode verifikasi dikirim melalui email. Kode berlaku selama 10 menit.
            </p>
          </section>
        </div>

        <div className="relative z-10 mt-7 lg:hidden">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c5c8bf]">
            Langkah 2 · Aktivasi akun
          </p>
          <h1 className="mt-2 max-w-lg text-3xl font-medium leading-tight tracking-[-0.06em] sm:text-4xl">
            Satu langkah lagi sebelum mulai mencatat.
          </h1>
          <p className="mt-2 text-xs text-[#b8bbb3] sm:text-sm">
            Masukkan kode yang dikirim ke email Anda.
          </p>
        </div>

        <p className="relative z-10 mt-auto hidden pt-10 text-[10px] text-[#92968d] lg:block">
          OTW · OPTIMALISASI TUNAI &amp; WAWASAN
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10 lg:px-12">
        <div className="w-full max-w-[440px]">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#555952] transition hover:text-[#0d6c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44]"
            >
              <Icon name="arrow-right" className="size-4 rotate-180" />
              <span className="hidden sm:inline">Kembali ke Daftar</span>
              <span className="sm:hidden">Kembali</span>
            </Link>
            <span className="rounded-full border border-[#dedbd4] bg-[#f6f3f2] px-2.5 py-1 font-mono text-[9px] tracking-wide text-[#555952]">
              LANGKAH 2/2
            </span>
          </div>

          <div className="mt-7">
            <span className="flex size-11 items-center justify-center rounded-full border border-[#dedbd4] bg-[#f6f3f2] text-[#0d6c44]">
              <Icon name="shield" className="size-5" />
            </span>
            <h2 className="mt-4 text-2xl font-semibold tracking-[-0.05em] sm:text-[28px]">
              Verifikasi Kode OTP
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#74776f]">
              Masukkan 6 digit kode yang akan dikirim ke{" "}
              <strong className="break-all font-semibold text-[#191a18]">
                {activeEmail || "email yang Anda daftarkan"}
              </strong>
              .
            </p>
          </div>

          {storageError && (
            <p className="mt-4 rounded-xl border border-[#ffdad6] bg-[#fff4f2] px-3 py-2.5 text-xs leading-5 text-[#93000a]" role="alert">
              Email pendaftaran tidak tersimpan di browser. Masukkan kembali email Anda.
            </p>
          )}

          <form className="mt-6 flex flex-col gap-5" onSubmit={verifyCode}>
            {!email && (
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[#4c4f49]">Email pendaftaran</span>
                <input
                  autoComplete="email"
                  className="auth-input"
                  onChange={(event) => setManualEmail(event.target.value)}
                  placeholder="nama@email.com"
                  required
                  type="email"
                  value={manualEmail}
                />
              </label>
            )}
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label className="text-sm font-semibold" htmlFor="otp-digit-0">
                  Kode OTP (6 Digit)
                </label>
                <span className="font-mono text-[10px] text-[#74776f]">KODE 6 DIGIT</span>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {code.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => {
                      inputRefs.current[index] = element;
                    }}
                    id={`otp-digit-${index}`}
                    aria-label={`Digit ${index + 1}`}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    className="h-12 min-w-0 rounded-xl border border-[#dedbd4] bg-white text-center font-mono text-xl font-semibold text-[#191a18] outline-none transition focus:border-[#0d6c44] focus:ring-2 focus:ring-[#0d6c44]/15 sm:h-14 sm:text-2xl"
                    inputMode="numeric"
                    maxLength={6}
                    onChange={(event) => updateDigit(index, event)}
                    onKeyDown={(event) => handleDigitKeyDown(index, event)}
                    pattern="[0-9]*"
                    required
                    type="text"
                    value={digit}
                  />
                ))}
              </div>
            </div>

            {notice && (
              <p
                className="rounded-xl border border-[#e6dfce] bg-[#f5f0e2] px-3 py-2.5 text-xs leading-5 text-[#625a43]"
                role="status"
              >
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-12 w-full rounded-full bg-[#191a18] px-5 text-sm font-semibold text-white transition hover:bg-[#0d6c44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Memproses..." : "Verifikasi & Aktifkan Akun"}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#e7e4dd] pt-4">
            <span className="text-xs text-[#74776f]">Belum menerima kode?</span>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={resendCode}
              className="shrink-0 text-xs font-semibold text-[#0d6c44] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d6c44] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Kirim Ulang Kode
            </button>
          </div>

          <p className="mt-5 rounded-xl bg-[#f6f3f2] px-3 py-2.5 text-[11px] leading-5 text-[#6e716a]">
            Setelah email terverifikasi, silakan masuk untuk membuka dashboard Anda.
          </p>
        </div>
      </section>
    </main>
  );
}
