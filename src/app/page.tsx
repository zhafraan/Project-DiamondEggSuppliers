import Image from "next/image";
import Link from "next/link";
import {
  Clock,
  Mail,
  MapPin,
  Phone,
  Store,
  Warehouse,
} from "lucide-react";
import { BottomNav } from "@/components/layout/BottomNav";
import { HeaderAuthActions } from "@/components/storefront/HeaderAuthActions";
import { MobileSectionMenu } from "@/components/storefront/MobileSectionMenu";
import { ProductCatalogSection } from "@/components/storefront/ProductCatalogSection";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";

export const dynamic = "force-dynamic";

const NUTRITION_FACTS = [
  { value: "± 6 g", label: "protein" },
  { value: "± 147 mg", label: "kolin" },
  { value: "± 250 mcg", label: "lutein & zeaxanthin" },
  { value: "± 72", label: "kkal" },
];

const EGG_BENEFITS = [
  {
    title: "Protein lengkap",
    detail:
      "Kesembilan asam amino esensial untuk membantu membangun dan memelihara otot, sekaligus membuat kenyang lebih lama.",
  },
  {
    title: "Kolin untuk otak",
    detail:
      "Kuning telur kaya kolin, zat yang diperlukan untuk fungsi saraf, daya ingat, dan perkembangan otak.",
  },
  {
    title: "Teman mata Anda",
    detail:
      "Lutein dan zeaxanthin adalah antioksidan yang terkumpul di retina dan berperan menjaga kesehatan mata.",
  },
  {
    title: "Vitamin dan mineral",
    detail:
      "Mengandung vitamin B12 dan selenium, serta vitamin A dan D, untuk mendukung energi dan daya tahan tubuh.",
  },
];

const STORAGE_TIPS = [
  "Simpan di lemari es dengan bagian runcing menghadap ke bawah.",
  "Jangan cuci sebelum disimpan; bersihkan sesaat sebelum diolah.",
  "Masak hingga matang, terutama untuk anak, lansia, dan ibu hamil.",
];

export default function HomePage() {
  const clientReady = isFirebaseClientConfigured();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-border bg-surface shadow-[0_2px_12px_rgba(0,64,36,0.06)]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-2.5 sm:gap-4 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-h-[44px] min-w-0 items-center gap-2.5 sm:gap-3">
            <Image
              src="/images/diamond-egg-mark.jpg"
              alt="Logo Diamond Egg Suppliers"
              width={40}
              height={40}
              priority
              className="h-9 w-9 shrink-0 rounded-[8px] object-cover sm:h-10 sm:w-10"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-bold leading-tight text-primary sm:text-base">
                Diamond Egg Suppliers
              </p>
              <p className="truncate text-[11px] text-ink-muted sm:text-xs">
                Agen Telur Ayam Negeri
              </p>
            </div>
          </Link>

          <nav
            aria-label="Navigasi bagian halaman"
            className="hidden items-center gap-5 lg:flex"
          >
            <a
              href="#produk"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              Produk
            </a>
            <a
              href="#manfaat-telur"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              Manfaat Telur
            </a>
            <a
              href="#tentang-kami"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              Tentang Kami
            </a>
            <a
              href="#kontak-kami"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              Kontak
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <HeaderAuthActions />
            <MobileSectionMenu />
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Hero Section: Full-Bleed Photographic Backdrop */}
        <section className="relative overflow-hidden bg-deep-dark text-canvas">
          {/* Background photo: authentic laying hen poultry farm with fresh eggs */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <Image
              src="/images/hero-peternakan-ayam.jpg"
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-center lg:object-[76%_center]"
            />
            {/* Directional Deep Forest Green scrim: solid left for crisp text, softly revealing poultry farm on right */}
            <div
              className="absolute inset-0 lg:hidden"
              style={{
                background:
                  "linear-gradient(180deg, rgba(0, 64, 36, 0.90) 0%, rgba(0, 64, 36, 0.78) 46%, rgba(0, 64, 36, 0.94) 100%)",
              }}
            />
            <div
              className="hidden lg:block lg:absolute lg:inset-0"
              style={{
                background:
                  "linear-gradient(90deg, #004024 0%, rgba(0, 64, 36, 0.96) 36%, rgba(0, 64, 36, 0.78) 54%, rgba(0, 64, 36, 0.34) 78%, rgba(0, 64, 36, 0.22) 100%)",
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(0, 64, 36, 0.2) 0%, rgba(0, 64, 36, 0) 35%, rgba(0, 64, 36, 0.52) 100%)",
              }}
            />
          </div>

          <div className="relative z-10 mx-auto flex max-w-[1200px] flex-col justify-between px-4 pt-6 pb-7 sm:px-6 sm:pt-10 sm:pb-12 lg:min-h-[calc(100dvh-73px)] lg:pt-6 lg:pb-6">
            <div className="max-w-[780px] lg:my-auto lg:py-4">
              <p className="font-display text-[13px] font-bold tracking-[0.01em] text-accent sm:text-lg lg:text-[20px]">
                Selamat datang di Diamond Egg Suppliers
              </p>
              <h1 className="mt-2 font-display text-[30px] font-bold leading-[1.1] tracking-[-0.03em] text-white sm:mt-3 sm:text-[48px] sm:leading-[1.06] lg:text-[62px] xl:text-[66px]">
                Telur Segar Pilihan,
                <br />
                Langsung dari Peternakan
              </h1>
              <p className="mt-3.5 max-w-[680px] text-[14.5px] leading-[1.6] text-canvas/90 sm:mt-5 sm:text-lg lg:text-[19px]">
                Diamond Egg Suppliers menyediakan telur ayam negeri berkualitas
                untuk kebutuhan rumah tangga maupun usaha Anda, dengan layanan
                pembelian eceran dan grosir.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-7 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
                <Link
                  href="/pesan"
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-accent px-4 text-[13.5px] font-semibold text-deep-dark shadow-[var(--shadow-control)] transition-colors duration-150 hover:bg-accent/90 active:bg-accent/85 sm:min-h-[50px] sm:px-8 sm:text-base lg:min-h-[52px]"
                >
                  Pesan Sekarang
                </Link>
                <a
                  href="#produk"
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-white/35 bg-deep-dark/45 px-4 text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-deep-dark/75 active:bg-deep-dark/85 sm:min-h-[50px] sm:px-8 sm:text-base lg:min-h-[52px]"
                >
                  Lihat Produk
                </a>
              </div>
            </div>

            {/* 3 Highlight Cards positioned cleanly at the lower edge of the first screen */}
            <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:mt-4 lg:grid-cols-3">
              <Link
                href="/pesan?unit=kg&qty=1"
                className="group flex items-center gap-3 rounded-[16px] bg-canvas p-3 text-ink transition-colors hover:bg-white active:bg-white sm:gap-3.5 sm:rounded-[18px] sm:p-4"
              >
                <Image
                  src="/images/produk-telur-eceran.jpg"
                  alt="Telur ayam negeri segar dalam tray untuk pembelian eceran"
                  width={1152}
                  height={864}
                  priority
                  sizes="(max-width: 639px) 88px, 112px"
                  className="h-[76px] w-[88px] shrink-0 rounded-[10px] object-cover sm:h-[92px] sm:w-[110px] sm:rounded-[12px]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-muted">
                    Pembelian Eceran
                  </p>
                  <p className="mt-0.5 font-display text-lg font-bold leading-tight text-deep-dark sm:text-[21px]">
                    Mulai 1 kg
                  </p>
                  <p className="mt-1 text-xs leading-snug text-ink-muted">
                    Sesuai untuk kebutuhan dapur sehari-hari.
                  </p>
                </div>
              </Link>

              <Link
                href="/pesan?unit=crate&qty=1"
                className="group flex items-center gap-3 rounded-[16px] bg-canvas p-3 text-ink transition-colors hover:bg-white active:bg-white sm:gap-3.5 sm:rounded-[18px] sm:p-4"
              >
                <Image
                  src="/images/produk-telur-peti.jpg"
                  alt="Peti kayu telur ayam negeri untuk pembelian grosir 10 kg"
                  width={1152}
                  height={864}
                  priority
                  sizes="(max-width: 639px) 88px, 112px"
                  className="h-[76px] w-[88px] shrink-0 rounded-[10px] object-cover sm:h-[92px] sm:w-[110px] sm:rounded-[12px]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-muted">
                    Pembelian Grosir
                  </p>
                  <p className="mt-0.5 font-display text-lg font-bold leading-tight text-deep-dark sm:text-[21px]">
                    Peti 10 kg
                  </p>
                  <p className="mt-1 text-xs leading-snug text-ink-muted">
                    Pilihan tepat bagi toko, warung, dan usaha kuliner.
                  </p>
                </div>
              </Link>

              <Link
                href="/pesan"
                className="group flex items-center gap-3 rounded-[16px] border border-white/20 bg-deep-dark/72 p-3 text-canvas backdrop-blur-[6px] transition-colors hover:border-accent/60 hover:bg-deep-dark/88 active:bg-deep-dark/90 sm:col-span-2 sm:gap-3.5 sm:rounded-[18px] sm:p-4 lg:col-span-1"
              >
                <Image
                  src="/images/layanan-pengantaran.jpg"
                  alt="Kendaraan bak terbuka bermuatan peti kayu telur ayam negeri siap diantar ke toko atau alamat pembeli"
                  width={1152}
                  height={864}
                  priority
                  sizes="(max-width: 639px) 88px, 112px"
                  className="h-[76px] w-[88px] shrink-0 rounded-[10px] object-cover sm:h-[92px] sm:w-[110px] sm:rounded-[12px]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-accent">
                    Layanan Pengiriman
                  </p>
                  <p className="mt-0.5 font-display text-[17px] font-bold leading-tight text-white sm:text-[19px]">
                    Delivery atau Pickup di Toko
                  </p>
                  <p className="mt-1 text-xs leading-snug text-surface-subtle">
                    Bisa diantar ke alamat Anda atau diambil di kios.
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* Produk & Deskripsi */}
        <ProductCatalogSection initialClientReady={clientReady} />

        {/* Manfaat Telur */}
        <section
          id="manfaat-telur"
          aria-labelledby="heading-manfaat-telur"
          className="mx-auto flex max-w-[1120px] scroll-mt-[62px] flex-col justify-center px-4 py-8 sm:scroll-mt-[70px] sm:px-6 sm:py-10 lg:min-h-[calc(100dvh-73px)] lg:py-6"
        >
          <div className="mx-auto max-w-2xl text-center">
            <h2
              id="heading-manfaat-telur"
              className="font-display text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[34px]"
            >
              Manfaat Telur
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
              Kandungan gizi penting dalam sebutir telur untuk mendukung
              kesehatan keluarga setiap hari.
            </p>
          </div>

          <div className="mt-5 w-full rounded-[20px] bg-deep-dark p-5 text-canvas shadow-[0_8px_28px_rgba(0,64,36,0.12)] sm:p-7 lg:px-10 lg:py-7">
            <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-9">
              {/* Left column: Headline, real egg freshness photo, CTA */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-4">
                <div>
                  <h3 className="font-display text-[26px] font-bold leading-[1.08] tracking-[-0.02em] text-white sm:text-[32px] lg:text-[36px]">
                    Sebutir kecil,
                    <br />
                    gizinya besar
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-canvas/85">
                    Lauk yang terjangkau, mudah dimasak, dan disukai seluruh
                    keluarga.
                  </p>
                </div>

                <div className="overflow-hidden rounded-[14px] border border-white/15 bg-black/20">
                  <Image
                    src="/images/kualitas-telur-segar.jpg"
                    alt="Telur ayam negeri segar dipecahkan di mangkuk dengan kuning telur bulat pekat dan telur cangkang cokelat utuh"
                    width={1152}
                    height={864}
                    sizes="(max-width: 1023px) 100vw, 340px"
                    className="h-[180px] w-full object-cover object-center sm:h-[170px]"
                  />
                </div>

                <div>
                  <Link
                    href="/pesan"
                    className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-accent px-7 text-sm font-semibold text-deep-dark shadow-[var(--shadow-control)] transition-colors hover:bg-accent/90 active:bg-accent/85 sm:min-h-[44px] sm:w-auto"
                  >
                    Pesan Telur Segar
                  </Link>
                </div>
              </div>

              {/* Right column: Nutrition strip, 2x2 benefits, tips box, disclaimer */}
              <div className="flex flex-col justify-between gap-3.5 lg:col-span-8">
                <dl className="grid grid-cols-2 gap-4 border-y border-white/15 py-3 text-center sm:grid-cols-4">
                  {NUTRITION_FACTS.map((fact) => (
                    <div key={fact.label}>
                      <dt className="sr-only">{fact.label}</dt>
                      <dd className="font-display text-xl font-bold leading-tight text-accent tabular-nums sm:text-[24px]">
                        {fact.value}
                      </dd>
                      <p className="mt-0.5 text-xs text-canvas/80">
                        {fact.label}
                      </p>
                    </div>
                  ))}
                </dl>

                <div className="grid gap-x-7 gap-y-3.5 sm:grid-cols-2">
                  {EGG_BENEFITS.map((benefit) => (
                    <div key={benefit.title}>
                      <h4 className="font-display text-base font-bold text-white sm:text-[17px]">
                        {benefit.title}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-canvas/82 sm:text-[13px]">
                        {benefit.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-[14px] border border-white/10 bg-white/[0.07] px-5 py-3">
                  <h4 className="font-display text-sm font-bold text-accent">
                    Agar telur tetap segar dan aman
                  </h4>
                  <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-canvas/92 sm:text-[13px]">
                    {STORAGE_TIPS.map((tip) => (
                      <li key={tip} className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                        />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="text-[11px] leading-relaxed text-ink-dark-muted">
                  Perkiraan per 1 butir besar (±50 g), data USDA. Konsumsi
                  sebagai bagian dari pola makan seimbang; jika memiliki
                  kolesterol tinggi atau kondisi tertentu, konsultasikan dengan
                  dokter.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Tentang Kami */}
        <section
          id="tentang-kami"
          aria-labelledby="heading-tentang-kami"
          className="mx-auto max-w-[1120px] scroll-mt-[62px] px-4 pt-6 pb-10 sm:scroll-mt-[70px] sm:px-6 sm:pt-8 sm:pb-12 lg:pt-10 lg:pb-12"
        >
          <div className="mx-auto max-w-[840px] text-center">
            <h2
              id="heading-tentang-kami"
              className="font-display text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[32px]"
            >
              Tentang Kami
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
              Berdiri sejak tahun 2023, Diamond Egg Suppliers menyalurkan telur
              ayam negeri segar langsung dari kandang sendiri, Ari Wibowo Farm,
              untuk kebutuhan rumah tangga maupun usaha di Pemalang dan
              sekitarnya.
            </p>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <article className="flex flex-col justify-between rounded-[20px] border border-border bg-surface p-5 shadow-[0_6px_24px_rgba(0,64,36,0.04)] sm:p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-surface-subtle text-primary"
                    >
                      <Warehouse className="h-4 w-4" />
                    </span>
                    <span>Lokasi Kandang</span>
                  </span>
                  <span className="rounded-full border border-border bg-canvas px-3 py-1 text-xs font-semibold text-ink-muted tabular-nums">
                    Berdiri sejak 2023
                  </span>
                </div>

                <h3 className="mt-3.5 font-display text-xl font-bold leading-snug text-ink sm:text-[22px]">
                  Ari Wibowo Farm
                </h3>

                <div className="mt-3 flex items-start gap-2.5 border-t border-border/80 pt-3.5 text-sm leading-relaxed text-ink-muted">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <p>
                    Jl. Raya Kemiri Sewu, Area Sawah / Kebun, Randudongkal, Kec.
                    Randudongkal, Kabupaten Pemalang, Jawa Tengah 52353
                  </p>
                </div>
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-[20px] border border-border bg-surface p-5 shadow-[0_6px_24px_rgba(0,64,36,0.04)] sm:p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-surface-subtle text-primary"
                    >
                      <Store className="h-4 w-4" />
                    </span>
                    <span>Alamat Agen / Toko</span>
                  </span>
                  <span className="rounded-full border border-border bg-canvas px-3 py-1 text-xs font-semibold text-ink-muted">
                    Eceran &amp; Grosir
                  </span>
                </div>

                <h3 className="mt-3.5 font-display text-xl font-bold leading-snug text-ink sm:text-[22px]">
                  Diamond Egg Suppliers
                </h3>

                <div className="mt-3 flex items-start gap-2.5 border-t border-border/80 pt-3.5 text-sm leading-relaxed text-ink-muted">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <p>
                    Gg. III, Mulyoharjo, Kec. Pemalang, Kabupaten Pemalang, Jawa
                    Tengah 52313
                  </p>
                </div>
              </div>
            </article>
          </div>

          <div
            id="kontak-kami"
            className="mt-4 scroll-mt-[76px] rounded-[20px] border border-border bg-surface p-5 shadow-[0_6px_24px_rgba(0,64,36,0.04)] sm:scroll-mt-24 sm:p-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-ink sm:text-[22px]">
                  Kontak Kami
                </h3>
                <p className="mt-0.5 text-sm text-ink-muted">
                  Hubungi kami untuk pemesanan, informasi stok harian, atau
                  kerja sama pasokan grosir.
                </p>
              </div>
              <a
                href="https://wa.me/6281234567890"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] w-full shrink-0 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover active:bg-primary-hover sm:min-h-[44px] sm:w-auto"
              >
                Hubungi via WhatsApp
              </a>
            </div>

            <div className="mt-4 grid gap-4 border-t border-border/80 pt-4 sm:grid-cols-3">
              <a
                href="tel:+6281234567890"
                className="flex min-h-[44px] items-center gap-3 rounded-[10px] transition-colors hover:text-primary"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle text-primary"
                >
                  <Phone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-muted">
                    WhatsApp / Telepon
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-ink tabular-nums">
                    0812-3456-7890
                  </p>
                </div>
              </a>

              <a
                href="mailto:halo@diamondegg.id"
                className="flex min-h-[44px] items-center gap-3 rounded-[10px] transition-colors hover:text-primary"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle text-primary"
                >
                  <Mail className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-muted">Email</p>
                  <p className="mt-0.5 truncate font-display text-base font-bold text-ink">
                    halo@diamondegg.id
                  </p>
                </div>
              </a>

              <div className="flex min-h-[44px] items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle text-primary"
                >
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-muted">
                    Jam Operasional
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-ink">
                    Setiap hari, 07.00 - 17.00 WIB
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-deep-dark pb-[calc(5rem+env(safe-area-inset-bottom))] text-canvas md:pb-0">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5 border-t border-white/12 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-5">
          <div className="space-y-1.5">
            <Image
              src="/images/diamond-egg-lockup.jpg"
              alt="Diamond Egg Suppliers"
              width={166}
              height={63}
              className="h-9 w-auto rounded-[6px]"
            />
            <p className="text-xs text-ink-dark-muted sm:text-sm">
              Agen Telur Ayam Negeri Eceran dan Grosir
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 border-t border-white/12 pt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2 sm:border-t-0 sm:pt-0">
            <div className="flex flex-col sm:contents">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-accent sm:hidden">
                Halaman
              </p>
              <a
                href="#produk"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-start text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white sm:justify-center sm:px-1"
              >
                Produk
              </a>
              <a
                href="#manfaat-telur"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-start text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white sm:justify-center sm:px-1"
              >
                Manfaat Telur
              </a>
              <a
                href="#tentang-kami"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-start text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white sm:justify-center sm:px-1"
              >
                Tentang Kami
              </a>
              <a
                href="#kontak-kami"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-start text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white sm:justify-center sm:px-1"
              >
                Kontak
              </a>
            </div>

            <div className="flex flex-col sm:contents">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-accent sm:hidden">
                Layanan
              </p>
              <Link
                href="/pesan"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-start text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white sm:justify-center sm:px-1"
              >
                Pesan
              </Link>
              <Link
                href="/riwayat"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-start text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white sm:justify-center sm:px-1"
              >
                Riwayat
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-start text-sm font-medium text-ink-dark-muted transition-colors duration-150 hover:text-white sm:justify-center sm:px-1"
              >
                Masuk
              </Link>
            </div>
          </div>
        </div>
      </footer>

      <BottomNav variant="public" />
    </div>
  );
}
