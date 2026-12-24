---
name: Diamond Egg Suppliers
description: Official brand identity and UI design system for Diamond Egg Suppliers (Project Toko) combining Primary Green, Deep Dark, Warm Cream, Soft Sage, and Egg Yolk Gold with Outfit Bold and Plus Jakarta Sans.
colors:
  primary: "#015B34"
  primary-hover: "#004024"
  deep-dark: "#004024"
  canvas: "#F6F4EA"
  surface: "#FFFFFF"
  surface-subtle: "#E5F0EA"
  accent: "#D99B26"
  ink: "#111F18"
  ink-muted: "#4B5E54"
  ink-dark-muted: "#A7C7B7"
  border: "#D5E2DA"
  warning: "#8A5A0A"
  warning-wash: "#FFF8E6"
  danger: "#B91C1C"
typography:
  headline-display:
    fontFamily: Outfit
    fontSize: 56px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Outfit
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.03em
  headline-md:
    fontFamily: Outfit
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.02em
  subheading:
    fontFamily: Outfit
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.01em
  price-metric:
    fontFamily: Outfit
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.2
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.33
  mono-metric:
    fontFamily: JetBrains Mono
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.2
rounded:
  buttons: 8px
  inputs: 8px
  cards: 16px
  feature-cards: 24px
  hero-panels: 48px
  full: 9999px
spacing:
  xs: 8px
  sm: 16px
  md: 24px
  lg: 32px
  xl: 48px
  section: 80px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.buttons}"
    padding: 12px
    height: 44px
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.buttons}"
    padding: 12px
    height: 44px
  card-default:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.cards}"
    padding: 24px
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.inputs}"
    height: 44px
---

# Diamond Egg Suppliers Design System

## Overview
- **Brand Identity**: Sistem etalase telur real-time, kasir kios tablet/HP, dan analitik pemilik untuk **Diamond Egg Suppliers** (Telur Ayam Negeri eceran kg dan grosir peti 10 kg).
- **Audience**: Pembeli eceran dan grosir di Mobile/Desktop, Karyawan kasir di Tablet/HP, serta Admin dan Owner di Desktop.
- **Design Read & Dials**: Reading this as a real-time egg supply storefront and kiosk POS for retail buyers, wholesale crate buyers, and shop staff, in a warm-cream and deep forest-green brand identity with crisp flat surfaces and gold highlights, dial `ENERGY 2 / RHYTHM 2 / MOTION 1`.

## Brand Identity & Logo
- **Logo Lengkap (`public/images/diamond-egg-logo.jpg`)**: Master logo resmi Diamond Egg Suppliers berlatar hijau tua (`2000 x 2000`).
- **Lockup Horizontal (`public/images/diamond-egg-lockup.jpg`)**: Logo simbol telur + wordmark `Diamond Egg Suppliers` untuk footer gelap dan kop dokumen/nota.
- **Ikon Emblem (`public/images/diamond-egg-mark.jpg`)**: Simbol telur bersih untuk mark navbar (`40 x 40`) dan favicon aplikasi.
- **Aturan Penggunaan**: Letakkan aset logo di atas latar `#015B34` / `#004024` atau dalam bingkai beradius `8px` agar menyatu rapi tanpa memotong ruang kosong di sekitar simbol.

## Colors
- **Primary Green (`#015B34`)**: Warna utama tombol aksi (`#FFFFFF` di atasnya 8.24:1 AAA, `#F6F4EA` 7.48:1 AAA), tautan aktif, dan focus ring.
- **Deep Dark (`#004024`)**: Status hover tombol utama (`11.94:1` dengan teks putih), panel status gelap, dan footer penuh (*full-bleed*).
- **Warm Cream (`#F6F4EA`)**: Latar kanvas utama halaman yang hangat dan lembut di mata.
- **Paper White (`#FFFFFF`)**: Permukaan kartu produk, navbar atas, dan input form.
- **Soft Sage (`#E5F0EA`)**: Latar sekunder lembut, hover permukaan, serta pill status aktif (`#015B34` di atas `#E5F0EA` mencapai 7.06:1 AAA).
- **Egg Yolk Gold (`#D99B26`)**: Aksen sorotan kuning telur untuk blok ikon fitur dan penekanan visual; selalu dipasangkan dengan teks gelap Deep Dark `#004024` (rasio 4.93:1 AA), jangan pernah memakai teks putih di atasnya.
- **Ink (`#111F18`) & Ink Muted (`#4B5E54`)**: Teks utama dan teks sekunder di atas kanvas Warm Cream (15.45:1 dan 6.29:1) maupun kartu putih (6.93:1).
- **Ink Dark Muted (`#A7C7B7`)**: Teks metadata dan tautan sekunder di atas permukaan Deep Dark `#004024` (6.54:1 AA).
- **Border (`#D5E2DA`)**: Garis batas hairline `1px` bernuansa sage lembut.
- **Semantic Status**:
  - **Warning (`#8A5A0A` di atas `#FFF8E6`)**: Peringatan stok menipis atau menunggu konfigurasi/pembayaran (5.59:1 AA).
  - **Danger (`#B91C1C`)**: Stok habis, telur pecah/susut, dan pembatalan/void (6.47:1 AA di atas putih).

## Typography
- **Outfit Bold (`Outfit`, bobot `700`, fallback `500`/`600`)**: Font resmi untuk seluruh **judul, heading bagian, dan nominal harga** (`tabular-nums`), dengan letter-spacing ketat (`-0.03em` untuk judul utama/hero dan `-0.02em` untuk heading bagian).
- **Plus Jakarta Sans (`Plus Jakarta Sans`, bobot `400`/`500`/`600`)**: Font resmi untuk seluruh **teks UI, paragraf, navigasi, tombol, label formulir, dan sel tabel**.
- **JetBrains Mono (`JetBrains Mono`)**: Font utilitas opsional dengan `tabular-nums` khusus untuk nomor nota (`INV-20261224-0001`), badge status kode, dan metrik teknis.

## Layout
- **Container**: Lebar maksimal `1200px` terpusat (`mx-auto max-w-[1200px]`), ritme antar bagian `64px-80px`, padding kartu `24px-32px`, dan unit dasar `8px`.
- **Mobile (`< 768px`)**: Satu kolom tanpa *horizontal overflow*, area sentuh minimal `44px x 44px`.
- **Tablet (`768px - 1024px`)**: Layout *split-view* untuk Menu Kasir Kios (input kg/peti di kiri, ringkasan pembayaran di kanan).
- **Desktop (`>= 1280px`)**: Hero 2 kolom (headline kiri + panel status Deep Dark kanan), baris 4 tile fitur rata, panduan & roadmap asimetris (5/7), serta footer penuh `#004024`.

## Elevation & Depth
- **Flat Surface Contrast**: Pemisahan bidang dibangun melalui kontras `#F6F4EA` (Warm Cream), `#FFFFFF` (Paper), `#E5F0EA` (Soft Sage), dan `#004024` (Deep Dark) dengan border hairline `1px solid #D5E2DA`.
- **No Card Drop Shadows**: Kartu konten tidak memakai bayangan jatuh. Bayangan ringan (`0 1px 2px 0 rgba(0, 64, 36, 0.08)`) hanya dipakai pada tombol dan kontrol input.

## Shapes
- **Radius Cadence (`8 - 16 - 24 - 48`)**: `8px` untuk tombol, input, dan ikon tile; `16px` untuk kartu fitur; `24px` untuk panel utama dan kartu panduan; `48px` untuk panel hero berukuran besar; dan `9999px` hanya untuk pill status ringkas.

## Components
- **Primary Green Button**: Latar `#015B34` (hover `#004024`), teks `#FFFFFF`, `Plus Jakarta Sans` weight `600`, radius `8px`, tinggi minimal `44px`.
- **Outline Button**: Latar `#FFFFFF`, teks `#111F18`, border `1px solid #D5E2DA`, radius `8px`, tinggi minimal `44px`.
- **Feature Tile**: Kartu `#FFFFFF` (`16px` radius, `24px` padding, border `1px solid #D5E2DA`) dengan blok ikon `32px x 32px` memakai palet resmi (`#D99B26` + `#004024`, `#E5F0EA` + `#015B34`, `#015B34` + `#F6F4EA`, `#004024` + `#F6F4EA`), judul `Outfit Bold`, dan deskripsi `Plus Jakarta Sans`.
- **Deep Dark Panel & Footer**: Latar `#004024`, teks `#F6F4EA`, metadata `#A7C7B7`, pemisah hairline `rgba(255, 255, 255, 0.12)`.

## Do's and Don'ts
- **Do**: Gunakan `Outfit Bold` (`font-display font-bold`) untuk semua judul dan angka harga, serta `Plus Jakarta Sans` (`font-sans`) untuk teks UI dan tabel.
- **Do**: Gunakan `tabular-nums` untuk seluruh nominal harga Rupiah, berat `kg`/`peti`, dan kolom laporan.
- **Do**: Pastikan seluruh pasangan warna memenuhi WCAG AA (`>= 4.5:1` teks normal) dan hormati `prefers-reduced-motion`.
- **Don't**: Jangan letakkan teks putih di atas Egg Yolk Gold (`#D99B26`); gunakan teks gelap `#004024`.
- **Don't**: Jangan gunakan warna ungu/violet, gradien AI, drop shadow pada kartu, atau karakter em dash pada copywriting UI.
- **Don't**: Jangan tampilkan angka, testimoni, atau tautan palsu sebelum terhubung ke data nyata.
