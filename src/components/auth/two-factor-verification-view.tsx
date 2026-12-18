"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function TwoFactorVerificationView() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  async function sendCode() {
    setIsSending(true);
    setNotice("");
    try {
      const { error } = await authClient.twoFactor.sendOtp();
      setNotice(
        error
          ? "Kode belum dapat dikirim. Coba lagi sebentar."
          : "Kode verifikasi telah dikirim ke email akun.",
      );
    } catch {
      setNotice("Layanan autentikasi tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsSending(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsVerifying(true);
    setNotice("");

    try {
      const { error } = await authClient.twoFactor.verifyOtp({ code });
      if (error) {
        setNotice("Kode tidak valid atau sudah kedaluwarsa.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setNotice("Layanan autentikasi tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fcf8f5] px-5 text-[#191a18]">
      <section className="w-full max-w-md rounded-2xl border border-[#e5e1da] bg-white p-6 sm:p-8">
        <p className="font-mono text-xs font-semibold tracking-wide text-[#0d6c44]">
          OTW · VERIFIKASI MASUK
        </p>
        <h1 className="mt-3 text-2xl font-semibold">Masukkan kode OTP</h1>
        <p className="mt-3 text-sm leading-6 text-[#555952]">
          Selesaikan verifikasi dua faktor untuk membuka sesi Anda.
        </p>
        <button
          type="button"
          onClick={sendCode}
          disabled={isSending}
          className="mt-5 min-h-10 rounded-full border border-[#dedbd4] px-4 text-sm font-semibold disabled:opacity-60"
        >
          {isSending ? "Mengirim..." : "Kirim kode OTP"}
        </button>
        <form className="mt-5 flex flex-col gap-4" onSubmit={verifyCode}>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Kode enam digit
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              className="min-h-12 rounded-xl border border-[#c4c7c9] px-3 text-center font-mono text-xl tracking-[0.4em]"
            />
          </label>
          {notice && <p role="status" className="text-sm text-[#444749]">{notice}</p>}
          <button
            type="submit"
            disabled={isVerifying || code.length !== 6}
            className="min-h-11 rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {isVerifying ? "Memverifikasi..." : "Verifikasi dan masuk"}
          </button>
        </form>
      </section>
    </main>
  );
}
