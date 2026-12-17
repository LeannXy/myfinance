"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const chartBars = [
  { month: "Jul", income: 66, expense: 38 },
  { month: "Agu", income: 82, expense: 49 },
  { month: "Sep", income: 58, expense: 31 },
  { month: "Okt", income: 72, expense: 44 },
  { month: "Nov", income: 76, expense: 40 },
  { month: "Des", income: 92, expense: 48 },
];

export function LandingPage() {
  const [income, setIncome] = useState(18_500_000);
  const [expense, setExpense] = useState(8_900_000);
  const net = income - expense;
  const expenseRatio = Math.round((expense / income) * 100);

  return (
    <main className="min-h-screen overflow-hidden bg-[#fcf8f5] text-[#191a18]">
      <header className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-5 sm:px-8 lg:px-14">
        <Link href="/" className="flex items-center gap-2.5" aria-label="OTW">
          <span className="flex size-9 items-center justify-center rounded-full bg-[#181a18] text-sm font-bold text-white">
            O
          </span>
          <span className="text-xl font-semibold tracking-[-0.06em]">OTW</span>
        </Link>
        <nav className="hidden items-center gap-9 text-sm text-[#62655f] md:flex">
          <a className="transition hover:text-black" href="#simulasi">Simulasi langsung</a>
          <a className="transition hover:text-black" href="#cara-kerja">Cara kerja</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link className="px-2 py-2 text-sm font-medium hover:text-[#0d6c44]" href="/login">
            Masuk
          </Link>
          <Link
            className="rounded-full bg-[#191a18] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d6c44] sm:px-5"
            href="/register"
          >
            Mulai gratis
          </Link>
        </div>
      </header>

      <section className="relative mx-auto grid max-w-[1440px] items-center gap-12 px-5 pb-20 pt-12 sm:px-8 md:pt-20 lg:grid-cols-[1.03fr_0.97fr] lg:gap-16 lg:px-14 lg:pb-28">
        <div className="relative z-10 max-w-[660px]">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d8d5cf] bg-white/70 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#555952]">
            <span className="size-1.5 rounded-full bg-[#0d6c44]" />
            Fokus pemasukan &amp; pengeluaran
          </p>
          <h1 className="max-w-[740px] text-[clamp(3.2rem,7.2vw,6.6rem)] font-semibold leading-[0.94] tracking-[-0.085em]">
            Setiap rupiah
            <br />
            <span className="font-normal italic text-[#777a71]">terbaca jelas.</span>
          </h1>
          <p className="mt-7 max-w-[500px] text-base leading-7 text-[#62655f] sm:text-lg sm:leading-8">
            Catat arus kas harian dengan tenang. Lihat pemasukan, kendalikan
            pengeluaran, dan pahami selisih bersih Anda dalam satu pandangan.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              className="group inline-flex items-center justify-center gap-3 rounded-full bg-[#191a18] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#0d6c44]"
              href="/register"
            >
              Buka ruang kerja
              <Icon className="size-4 transition group-hover:translate-x-0.5" name="arrow-right" />
            </Link>
            <a
              className="inline-flex items-center justify-center rounded-full border border-[#d5d2cb] px-6 py-3.5 text-sm font-semibold transition hover:border-[#191a18]"
              href="#simulasi"
            >
              Coba simulasi
            </a>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-[#dedbd5] pt-5 text-xs text-[#73766f]">
            <span className="inline-flex items-center gap-2">
              <Icon className="size-4 text-[#0d6c44]" name="shield" />
              Pribadi dan terjaga
            </span>
            <span>Tanpa rekening bank</span>
            <span>Dirancang untuk IDR</span>
          </div>
        </div>

        <div id="simulasi" className="relative mx-auto w-full max-w-[590px] scroll-mt-8">
          <div className="absolute -right-12 -top-14 size-48 rounded-full bg-[#e6e8d8] blur-3xl" />
          <div className="relative overflow-hidden rounded-[26px] border border-[#e5e1da] bg-white p-5 shadow-[0_30px_90px_-56px_rgba(27,31,24,0.42)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8b8d85]">
                  Simulasi langsung
                </p>
                <h2 className="mt-2 text-xl font-semibold tracking-[-0.05em]">Arus kas · Desember</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2f5ee] px-2.5 py-1.5 text-[11px] font-semibold text-[#0d6c44]">
                <span className="size-1.5 rounded-full bg-[#0d6c44]" />
                Rasio {expenseRatio}%
              </span>
            </div>

            <div className="mt-7 rounded-2xl bg-[#f6f5f1] p-5 sm:p-6">
              <p className="text-xs text-[#777a71]">Selisih bersih saat ini</p>
              <p className="mt-1 text-[clamp(2rem,5vw,3rem)] font-semibold tracking-[-0.075em] tabular-nums">
                {formatMoney(net)}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#e8e7e0] bg-white p-3.5">
                  <p className="text-[11px] text-[#777a71]">Pemasukan</p>
                  <p className="mt-1 text-sm font-semibold text-[#0d6c44] tabular-nums">
                    +{formatMoney(income)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e8e7e0] bg-white p-3.5">
                  <p className="text-[11px] text-[#777a71]">Pengeluaran</p>
                  <p className="mt-1 text-sm font-semibold text-[#ba3b2e] tabular-nums">
                    −{formatMoney(expense)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Pemasukan vs pengeluaran</h3>
                  <p className="mt-1 text-xs text-[#85877f]">Ringkasan 6 bulan</p>
                </div>
                <span className="rounded-full border border-[#e5e2dc] px-2.5 py-1 text-[10px] text-[#73766f]">
                  IDR · 2026
                </span>
              </div>
              <div className="flex h-[126px] items-end justify-between gap-3 border-b border-[#e9e7e1] px-1">
                {chartBars.map((bar) => (
                  <div className="flex h-full flex-1 flex-col items-center justify-end gap-2" key={bar.month}>
                    <div className="flex h-[98px] w-full items-end justify-center gap-1.5">
                      <span
                        className="w-3 rounded-t-sm bg-[#0d6c44] sm:w-4"
                        style={{ height: `${bar.income}%` }}
                      />
                      <span
                        className="w-3 rounded-t-sm bg-[#d85b42] sm:w-4"
                        style={{ height: `${bar.expense}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-[#8b8d85]">{bar.month}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-4 text-[10px] text-[#73766f]">
                <span className="inline-flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-[#0d6c44]" /> Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="size-2 rounded-full bg-[#d85b42]" /> Pengeluaran
                </span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-[#eeece7] pt-5">
              <button
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d9e8dd] bg-[#f3f8f4] px-3 py-3 text-xs font-semibold text-[#0d6c44] transition hover:bg-[#e8f3eb]"
                onClick={() => setIncome((value) => value + 1_500_000)}
                type="button"
              >
                <Icon className="size-4" name="arrow-down-left" />
                + Rp 1.500.000
              </button>
              <button
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#f0dfda] bg-[#fff7f4] px-3 py-3 text-xs font-semibold text-[#b84636] transition hover:bg-[#fff0eb]"
                onClick={() => setExpense((value) => value + 350_000)}
                type="button"
              >
                <Icon className="size-4" name="arrow-up-right" />
                − Rp 350.000
              </button>
            </div>
            <p className="mt-3 text-center text-[10px] text-[#9a9b94]">
              Simulasi lokal · perubahan tidak disimpan
            </p>
          </div>
          <div className="absolute -bottom-5 -left-5 hidden rounded-2xl border border-[#e8e5de] bg-white px-4 py-3 shadow-lg sm:block">
            <p className="text-[10px] text-[#777a71]">Tersimpan sebagai surplus</p>
            <p className="mt-1 text-sm font-semibold text-[#0d6c44]">52% bulan ini</p>
          </div>
        </div>
      </section>

      <section id="cara-kerja" className="border-t border-[#e6e2db] bg-[#f7f4ef]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-14 lg:py-20">
          <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#73766f]">
                Dirancang untuk kejelasan
              </p>
              <h2 className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-[-0.07em] sm:text-4xl">
                Fokus pada hal yang penting.
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-[#686b64] md:justify-self-end">
              Tanpa menu yang tidak perlu. Catatan sederhana berubah menjadi
              gambaran arus kas yang mudah dipahami setiap hari.
            </p>
          </div>
          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-[#e0ddd6] bg-[#e0ddd6] md:grid-cols-3">
            <article className="bg-white p-6 sm:p-8">
              <span className="text-xs font-medium text-[#92948c]">01 / VISUALISASI</span>
              <Icon className="mt-8 size-6 text-[#0d6c44]" name="chart" />
              <h3 className="mt-5 text-lg font-semibold tracking-[-0.04em]">
                Arus kas dalam satu pandangan
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#74776f]">
                Lihat tren enam bulan, perbandingan pemasukan, dan pos pengeluaran utama.
              </p>
            </article>
            <article className="bg-white p-6 sm:p-8">
              <span className="text-xs font-medium text-[#92948c]">02 / CATAT CEPAT</span>
              <Icon className="mt-8 size-6 text-[#0d6c44]" name="plus" />
              <h3 className="mt-5 text-lg font-semibold tracking-[-0.04em]">
                Catatan tanpa hambatan
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#74776f]">
                Form sederhana untuk mencatat nominal, kategori, tanggal, dan keterangan.
              </p>
            </article>
            <article className="bg-white p-6 sm:p-8">
              <span className="text-xs font-medium text-[#92948c]">03 / KESEIMBANGAN</span>
              <Icon className="mt-8 size-6 text-[#ba3b2e]" name="wallet" />
              <h3 className="mt-5 text-lg font-semibold tracking-[-0.04em]">
                Selisih bersih otomatis
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#74776f]">
                Pahami berapa yang masuk, keluar, dan tersisa dari catatan Anda.
              </p>
            </article>
          </div>
          <div className="mt-12 flex flex-col items-start justify-between gap-5 border-t border-[#dfdcd5] pt-7 sm:flex-row sm:items-center">
            <p className="text-sm text-[#6e716a]">
              Mulai dengan catatan sederhana. Lanjutkan dengan gambaran yang lebih jelas.
            </p>
            <Link
              className="inline-flex items-center gap-2 text-sm font-semibold transition hover:text-[#0d6c44]"
              href="/register"
            >
              Buat akun gratis
              <Icon className="size-4" name="arrow-right" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1440px] flex-col gap-3 px-5 py-6 text-xs text-[#85877f] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-14">
        <span>OTW · Optimalisasi Tunai &amp; Wawasan · 2026</span>
        <div className="flex gap-4">
          <Link className="hover:text-[#191a18]" href="/login">Masuk</Link>
          <Link className="hover:text-[#191a18]" href="/register">Daftar akun</Link>
        </div>
      </footer>
    </main>
  );
}
