import { CheckCircle2, Clock, Database, ShieldCheck, Smartphone } from "lucide-react";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";

export const dynamic = "force-dynamic";

const ROADMAP_STAGES = [
  {
    stage: "Tahap 0 & 1",
    title: "Fondasi Next.js, Firebase Spark & Logika Domain",
    detail:
      "PRD v2.0, Design System, Firestore Rules per-role (Full Client SDK), unit test konversi kg/peti (1 peti = 10 kg), dan HPP modal terakhir.",
    status: "Aktif",
    done: true,
  },
  {
    stage: "Tahap 2",
    title: "Autentikasi Multi-Role & Stok Real-Time",
    detail:
      "Login Google pembeli (+ wajib Nama & No. HP), login staff, restock (+ HPP), catat telur pecah/susut, dan mutasi stok.",
    status: "Berikutnya",
    done: false,
  },
  {
    stage: "Tahap 3",
    title: "Kasir Kios (POS), Pemesanan Online & Nota PDF/WA",
    detail:
      "Kasir tablet/HP untuk transaksi kg dan peti, order online COD (ambil/antar), void khusus Admin/Owner, dan nota digital PDF + WhatsApp.",
    status: "Terjadwal",
    done: false,
  },
  {
    stage: "Tahap 4",
    title: "Laporan Harian/Bulanan/Tahunan & Notifikasi Firebase",
    detail:
      "Rekap omzet kios vs online, estimasi laba kotor, kerugian susut, laba bersih, export laporan, lonceng real-time, dan FCM Web Push.",
    status: "Terjadwal",
    done: false,
  },
  {
    stage: "Tahap 5",
    title: "Midtrans Sandbox & Soft Reserve 30 Menit",
    detail:
      "Panduan setup Midtrans Sandbox, pembayaran online Snap (QRIS/VA/E-Wallet), webhook SHA-512, dan lazy-release stok 30 menit.",
    status: "Tahap Akhir",
    done: false,
  },
];

export default function HomePage() {
  const clientReady = isFirebaseClientConfigured();

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white font-bold text-lg"
            >
              TT
            </div>
            <div>
              <p className="text-base font-bold leading-tight text-ink">
                Toko Telur Segar
              </p>
              <p className="text-xs text-ink-muted">
                Fondasi Tahap 1 (Next.js + Firebase Spark)
              </p>
            </div>
          </div>

          <nav aria-label="Navigasi utama" className="flex items-center gap-2">
            <a
              href="#panduan-setup"
              className="inline-flex h-11 min-h-[44px] min-w-[44px] items-center rounded-[10px] border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
            >
              Panduan Setup
            </a>
            <a
              href="/api/health"
              className="inline-flex h-11 min-h-[44px] min-w-[44px] items-center rounded-[10px] bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              Cek Status API
            </a>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10"
      >
        <section className="rounded-[14px] border border-border bg-surface p-6 sm:p-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary">
              Telur Ayam Negeri: Eceran Kg &amp; Grosir Peti (10 Kg)
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Sistem Toko Telur Real-Time siap dikonfigurasi.
            </h1>
            <p className="max-w-prose text-base leading-relaxed text-ink-muted">
              Fondasi aplikasi web responsif (Mobile, Tablet, dan Desktop) telah
              terpasang bersama aturan keamanan Firestore, logika konversi stok
              kilogram dan peti (1 peti = 10 kg), serta perhitungan HPP dan
              kerugian susut telur pecah.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-[10px] border border-border bg-canvas p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Firebase Client SDK
                </span>
                <Database className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </div>
              <p
                className={`mt-2 font-mono text-sm font-semibold ${
                  clientReady ? "text-secondary" : "text-warning"
                }`}
              >
                {clientReady ? "TERKONFIGURASI" : "MENUNGGU .env"}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Dipakai untuk Login Google Pembeli, Staff Auth, dan stok
                real-time.
              </p>
            </div>

            <div className="rounded-[10px] border border-border bg-canvas p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Mode Firebase
                </span>
                <ShieldCheck className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-sm font-semibold text-secondary">
                FULL CLIENT SDK
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Autentikasi, stok atomik, dan proteksi role berjalan langsung
                via Client SDK &amp; Firestore Rules (tanpa Service Account).
              </p>
            </div>

            <div className="rounded-[10px] border border-border bg-canvas p-4 sm:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Target Perangkat
                </span>
                <Smartphone className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-sm font-semibold text-secondary">
                MOBILE · TABLET · DESKTOP
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Touch target minimal 44px untuk etalase pembeli dan kasir kios.
              </p>
            </div>
          </div>
        </section>

        <section id="panduan-setup" className="mt-8 grid gap-6 lg:grid-cols-5">
          <div className="rounded-[14px] border border-border bg-surface p-6 lg:col-span-2">
            <h2 className="text-xl font-bold text-ink">
              Langkah Aktivasi Firebase Spark
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Ikuti panduan lengkap di file{" "}
              <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
                SETUP_FIREBASE.md
              </code>{" "}
              untuk menjalankan database gratis:
            </p>
            <ol className="mt-4 space-y-3 text-sm text-ink">
              <li className="flex gap-2.5">
                <span className="font-mono font-bold text-primary">01.</span>
                <span>
                  Buat proyek di Firebase Console (pastikan tetap di paket Spark
                  gratis).
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono font-bold text-primary">02.</span>
                <span>
                  Aktifkan Authentication: Email/Password (Staff) dan Google
                  (Pembeli).
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono font-bold text-primary">03.</span>
                <span>
                  Buat Firestore (asia-southeast2) dan terapkan isi{" "}
                  <code className="font-mono text-xs">firestore.rules</code>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono font-bold text-primary">04.</span>
                <span>
                  Isi kredensial Web di{" "}
                  <code className="font-mono text-xs">.env</code>, lalu inject
                  akun Owner/Admin &amp; data awal langsung di Firebase Console
                  sesuai{" "}
                  <code className="font-mono text-xs">SETUP_FIREBASE.md</code>.
                </span>
              </li>
            </ol>
          </div>

          <div className="rounded-[14px] border border-border bg-surface p-6 lg:col-span-3">
            <h2 className="text-xl font-bold text-ink">
              Peta Tahapan Pengembangan
            </h2>
            <div className="mt-4 space-y-3">
              {ROADMAP_STAGES.map((item) => (
                <div
                  key={item.stage}
                  className="flex items-start gap-3 rounded-[10px] border border-border bg-canvas p-4"
                >
                  {item.done ? (
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-secondary"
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
                      <p className="text-sm font-bold text-ink">
                        {item.stage}: {item.title}
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.done
                            ? "bg-secondary/10 text-secondary"
                            : "bg-surface-subtle text-ink-muted"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Project Toko: Website Penjualan Telur &amp; Manajemen Kios Real-Time</p>
          <p className="font-mono">Tahap 0 &amp; Tahap 1 Terpasang</p>
        </div>
      </footer>
    </div>
  );
}
