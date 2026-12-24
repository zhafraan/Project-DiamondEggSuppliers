import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  FileText,
  Scale,
  Store,
  TrendingUp,
} from "lucide-react";
import { BottomNav } from "@/components/layout/BottomNav";
import { HeaderAuthActions } from "@/components/storefront/HeaderAuthActions";
import { LiveSystemPanel } from "@/components/storefront/LiveSystemPanel";
import { QuickOrderCard } from "@/components/storefront/QuickOrderCard";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";

export const dynamic = "force-dynamic";

const FEATURE_TILES = [
  {
    title: "Stok Real-Time Kg & Peti",
    detail:
      "Stok berbasis kilogram dengan konversi baku 1 peti = 10 kg dan harga terpisah.",
    icon: Scale,
    blockClass: "bg-accent text-deep-dark",
  },
  {
    title: "Kasir Kios & Order Online",
    detail:
      "Penjualan kios preset 1-tap serta pemesanan online COD atau Transfer dan QRIS toko.",
    icon: Store,
    blockClass: "bg-surface-subtle text-primary",
  },
  {
    title: "HPP Modal & Catat Susut",
    detail:
      "Catat stok masuk plus harga modal terakhir dan hitung kerugian telur pecah otomatis.",
    icon: TrendingUp,
    blockClass: "bg-primary text-canvas",
  },
  {
    title: "Nota PDF & Kirim WhatsApp",
    detail:
      "Nota digital standar bertoken yang siap diunduh sebagai PDF dan dikirim ke WhatsApp.",
    icon: FileText,
    blockClass: "bg-deep-dark text-canvas",
  },
];

const SETUP_STEPS = [
  {
    step: "01.",
    text: "Buat proyek di Firebase Console dan pastikan tetap di paket Spark gratis.",
  },
  {
    step: "02.",
    text: "Aktifkan Authentication: Email/Password (Staff) dan Google (Pembeli).",
  },
  {
    step: "03.",
    text: "Buat Firestore (asia-southeast2) lalu terapkan isi file firestore.rules.",
  },
  {
    step: "04.",
    text: "Isi kredensial Web di .env, lalu inject akun Owner/Admin dan data awal di Firebase Console sesuai SETUP_FIREBASE.md.",
  },
];

const ROADMAP_STAGES = [
  {
    stage: "Tahap 0 & 1",
    title: "Fondasi Next.js, Firebase Spark & Logika Domain",
    detail:
      "PRD v2.1 Full Client SDK, Design System Diamond Egg Suppliers, Firestore Rules per-role, unit test konversi kg/peti (1 peti = 10 kg), dan HPP modal terakhir.",
    status: "Selesai",
    done: true,
  },
  {
    stage: "Tahap 2",
    title: "Autentikasi Multi-Role, Mobilitas 1-Tangan & Stok Real-Time",
    detail:
      "Login Google pembeli (+ wajib Nama & No. HP), login staff, daftar user, Bottom Nav 1-tangan, Offline Banner, restock (+ HPP), catat telur pecah/susut, dan mutasi stok.",
    status: "Selesai",
    done: true,
  },
  {
    stage: "Tahap 3",
    title: "Kasir Kios (POS), Pemesanan Online, Kartu Kurir & Nota PDF/WA",
    detail:
      "Kasir cepat preset 1-tap, etalase + Pesan Cepat WA, checkout COD dan Transfer/QRIS toko, kartu kurir lapangan, void khusus Admin/Owner, dan nota PDF + WhatsApp.",
    status: "Aktif",
    done: true,
  },
  {
    stage: "Tahap 4",
    title: "Laporan Harian/Bulanan/Custom + CSV & Notifikasi In-App",
    detail:
      "Rekap omzet kios vs online, HPP, laba kotor, kerugian susut, laba bersih, export CSV, tab log sensitif, lonceng notifikasi real-time, dan pengaturan rekening/QRIS toko.",
    status: "Terjadwal",
    done: false,
  },
];

export default function HomePage() {
  const clientReady = isFirebaseClientConfigured();

  return (
    <div className="flex min-h-screen flex-col bg-canvas pb-20 text-ink md:pb-0">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex min-h-[44px] items-center gap-3">
            <Image
              src="/images/diamond-egg-mark.jpg"
              alt="Logo Diamond Egg Suppliers"
              width={40}
              height={40}
              priority
              className="h-10 w-10 rounded-[8px] object-cover"
            />
            <div>
              <p className="font-display text-base font-bold leading-tight text-primary">
                Diamond Egg Suppliers
              </p>
              <p className="text-xs text-ink-muted">
                Stok Telur Real-Time &amp; Operasional Kios
              </p>
            </div>
          </Link>

          <HeaderAuthActions />
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <section className="mx-auto max-w-[1200px] px-4 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-20">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <h1 className="font-display text-[34px] font-bold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[48px] lg:text-[56px]">
                Pasokan telur ayam negeri, tercatat real-time setiap kilogram.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-[1.6] text-ink-muted sm:text-lg">
                Melayani pembelian eceran mulai 0,5 kg dan grosir per peti (1
                peti = 10 kg). Terintegrasi langsung dengan portal staff untuk
                stok masuk, pencatatan telur pecah, dan kontrol harga.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/pesan"
                  className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-primary-hover"
                >
                  Pesan Telur Online
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
                >
                  Masuk Pembeli (Google)
                </Link>
                <Link
                  href="/staff/login"
                  className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-5 text-sm font-semibold text-ink shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-surface-subtle"
                >
                  Portal Staff
                </Link>
              </div>
            </div>

            <LiveSystemPanel initialClientReady={clientReady} />
          </div>
        </section>

        <QuickOrderCard initialClientReady={clientReady} />

        <section
          aria-label="Fitur utama sistem"
          className="mx-auto max-w-[1200px] px-4 pb-14 sm:px-6 sm:pb-20"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_TILES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-[16px] border border-border bg-surface p-6"
                >
                  <div
                    aria-hidden="true"
                    className={`flex h-8 w-8 items-center justify-center rounded-[8px] ${item.blockClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="mt-4 font-display text-base font-bold text-ink">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-[1.43] text-ink-muted">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section
          id="panduan-setup"
          className="mx-auto max-w-[1200px] px-4 pb-16 sm:px-6 sm:pb-24"
        >
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 lg:col-span-5">
              <h2 className="font-display text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[28px]">
                Langkah Aktivasi Firebase Spark
              </h2>
              <p className="mt-3 text-sm leading-[1.5] text-ink-muted">
                Ikuti panduan lengkap di file{" "}
                <code className="rounded-[6px] bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-primary">
                  SETUP_FIREBASE.md
                </code>{" "}
                untuk menyiapkan database gratis tanpa kartu kredit.
              </p>

              <ol className="mt-6 divide-y divide-border">
                {SETUP_STEPS.map((item) => (
                  <li
                    key={item.step}
                    className="flex gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <span className="font-display text-sm font-bold text-primary tabular-nums">
                      {item.step}
                    </span>
                    <span className="text-sm leading-[1.5] text-ink">
                      {item.text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 lg:col-span-7">
              <h2 className="font-display text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-ink sm:text-[28px]">
                Peta Tahapan Pengembangan
              </h2>

              <ul className="mt-6 divide-y divide-border">
                {ROADMAP_STAGES.map((item) => (
                  <li
                    key={item.stage}
                    className="flex items-start gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    {item.done ? (
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <Clock
                        className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-ink">
                          {item.stage}: {item.title}
                        </p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.done
                              ? "bg-surface-subtle text-primary"
                              : "bg-canvas text-ink-muted"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-[1.43] text-ink-muted">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-deep-dark text-canvas">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-2">
            <Image
              src="/images/diamond-egg-lockup.jpg"
              alt="Diamond Egg Suppliers"
              width={166}
              height={63}
              className="h-12 w-auto rounded-[8px]"
            />
            <p className="text-sm text-ink-dark-muted">
              Website Penjualan Telur dan Manajemen Kios Real-Time
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <Link
              href="/pesan"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white"
            >
              Pesan Online
            </Link>
            <Link
              href="/riwayat"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white"
            >
              Riwayat &amp; Nota
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white"
            >
              Login Pembeli
            </Link>
            <Link
              href="/staff/login"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white"
            >
              Portal Staff
            </Link>
            <a
              href="/api/health"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white"
            >
              Status API
            </a>
          </div>
        </div>
      </footer>

      <BottomNav variant="public" />
    </div>
  );
}
