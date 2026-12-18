import Link from "next/link";

export default function MaintenancePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f1] px-5 text-[#191a18]">
      <section className="w-full max-w-lg rounded-2xl border border-[#dedbd4] bg-white p-7 text-center shadow-sm sm:p-10">
        <p className="font-mono text-xs font-semibold tracking-[0.16em] text-[#0d6c44]">
          OTW · PEMELIHARAAN
        </p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">
          Layanan sedang dalam pemeliharaan
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#555952]">
          Silakan coba kembali beberapa saat lagi. Akses administrator tetap tersedia.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[#0d6c44] px-5 text-sm font-semibold text-white"
        >
          Kembali ke beranda
        </Link>
      </section>
    </main>
  );
}
