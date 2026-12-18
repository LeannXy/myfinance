"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function AdminTwoFactorSetupView() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function enableTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setNotice("");

    try {
      const { error } = await authClient.twoFactor.enable({
        password,
        method: "otp",
      });

      if (error) {
        setNotice("Autentikasi dua faktor belum dapat diaktifkan. Periksa kata sandi.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setNotice("Layanan autentikasi tidak dapat dihubungi. Coba kembali.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fcf8f8] px-5 text-[#1c1b1b]">
      <section className="w-full max-w-md rounded-2xl border border-[#c4c7c9] bg-white p-6 sm:p-8">
        <p className="font-mono text-xs font-semibold tracking-wide text-[#0d6c44]">
          OTW · ADMIN
        </p>
        <h1 className="mt-3 text-2xl font-bold">Aktifkan verifikasi dua faktor</h1>
        <p className="mt-3 text-sm leading-6 text-[#444749]">
          Kebijakan administrator mewajibkan OTP email saat masuk. Masukkan kata
          sandi untuk mengaktifkannya. OTP berikutnya dikirim ke email akun ini.
        </p>
        <form className="mt-6 flex flex-col gap-4" onSubmit={enableTwoFactor}>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Kata sandi saat ini
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-h-11 rounded-xl border border-[#c4c7c9] px-3"
            />
          </label>
          {notice && <p role="alert" className="text-sm text-[#ba1a1a]">{notice}</p>}
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {isSubmitting ? "Mengaktifkan..." : "Aktifkan 2FA"}
          </button>
        </form>
      </section>
    </main>
  );
}
