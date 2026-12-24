---
name: Fresh Egg Mart
description: Warm, trustworthy, high-clarity design system for Project Toko (Telur Ayam Negeri real-time storefront, tablet kiosk POS, and owner analytics).
colors:
  canvas: "#FAF7F2"
  surface: "#FFFFFF"
  surface-subtle: "#F3EDE2"
  ink: "#1F1B16"
  ink-muted: "#5C544B"
  primary: "#B84D14"
  primary-hover: "#963D0E"
  secondary: "#1E6B45"
  warning: "#9A5B06"
  danger: "#B91C1C"
  border: "#E4DDD2"
typography:
  headline-display:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.3
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
  mono-metric:
    fontFamily: JetBrains Mono
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.2
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  xl: 18px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  card-default:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 20px
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: 44px
---

# Fresh Egg Mart (Project Toko) Design System

## Overview
- **Product Identity**: Toko Telur Ayam Negeri modern yang menggabungkan kehangatan pasar pangan segar dengan kejelasan sistem kasir dan analitik toko yang akurat.
- **Audience**: Pembeli harian & pembeli grosir (peti) di Mobile, Karyawan kasir di Tablet/HP, serta Admin dan Owner di Desktop.
- **Dials**: `ENERGY 2 / RHYTHM 2 / MOTION 1` (seimbang, terstruktur jelas, fokus pada kecepatan baca stok, harga, dan tindakan transaksi tanpa animasi berlebihan).

## Colors
- **Canvas (`#FAF7F2`)**: Latar hangat bernuansa cangkang telur (*warm eggshell*) agar layar nyaman dilihat lama oleh kasir maupun pembeli.
- **Surface (`#FFFFFF`) & Surface Subtle (`#F3EDE2`)**: Kartu produk, panel kasir, dan area sorotan ringkas.
- **Ink (`#1F1B16`) & Ink Muted (`#5C544B`)**: Teks kontras tinggi di atas latar hangat (memenuhi WCAG AA >= 4.5:1).
- **Primary (`#B84D14`) / Hover (`#963D0E`)**: Warna terakota kuning telur yang hangat dan tegas untuk tombol aksi utama (kontras teks putih > 5.0:1).
- **Semantic Status**:
  - **Secondary (`#1E6B45`)**: Stok tersedia, transaksi lunas, dan status berhasil.
  - **Warning (`#9A5B06`)**: Stok menipis atau menunggu pembayaran/pengantaran.
  - **Danger (`#B91C1C`)**: Stok habis, telur pecah/susut, atau aksi void/batal.
- **Border (`#E4DDD2`)**: Garis batas halus yang memisahkan panel tanpa perlu bayangan berat.

## Typography
- **Primary Font (`Plus Jakarta Sans`)**: Keterbacaan tinggi untuk label berbahasa Indonesia, katalog, dan tombol sentuh.
- **Numeric & Receipt Font (`JetBrains Mono`)**: Dipakai khusus pada angka stok (`125,5 kg`), harga Rupiah (`Rp 28.000`), nomor nota (`INV-20261223-0001`), dan angka laporan agar kolom sejajar rapi (`tabular-nums`).

## Layout
- **Mobile (`< 768px`)**: Konten 1 kolom dengan jarak nyaman, tombol sentuh minimal `44px × 44px`, tanpa *horizontal overflow*.
- **Tablet (`768px - 1024px`)**: Layout *split-view* untuk Menu Kasir Kios (input satuan kg/peti di kiri, ringkasan keranjang & pembayaran di kanan).
- **Desktop (`>= 1280px`)**: Container maksimal `1280px` pada etalase pembeli, serta sidebar + area kerja penuh pada dashboard staff.

## Elevation & Depth
- Mengutamakan pemisahan bidang melalui kontras warna latar (`#FAF7F2` vs `#FFFFFF`) dan garis batas `1px solid #E4DDD2`.
- Bayangan lembut (`0 1px 2px rgba(31, 27, 22, 0.05)`) hanya dipakai pada kartu interaktif utama atau dialog/modal.

## Shapes
- Sudut membulat sedang (`10px` untuk tombol & input, `14px` untuk kartu, `9999px` hanya untuk badge status ringkas).

## Components
- Seluruh kontrol interaktif (`button`, `a[href]`, `input`, `select`) wajib memiliki tinggi minimal `44px` atau area sentuh setara, fokus ring yang jelas (`2px solid #B84D14`), dan status disabled yang kontras.
- Kartu stok real-time selalu menampilkan berat `kg` dan ekuivalen `peti (10 kg)` secara berdampingan.

## Do's and Don'ts
- **Do**: Gunakan angka `tabular-nums` untuk seluruh nominal harga, berat telur, dan laporan keuangan.
- **Do**: Pastikan kontras teks memenuhi standar WCAG AA (`>= 4.5:1` untuk teks normal, `>= 3:1` untuk teks besar).
- **Don't**: Jangan gunakan warna ungu/violet atau gradien mencolok yang mengaburkan keterbacaan angka kasir.
- **Don't**: Jangan tampilkan statistik palsu atau label dummy pada layar yang belum terhubung ke data nyata.
