# Diamond Egg Suppliers (Project Toko) — Tracker Implementasi Bertahap

## Overview
Membangun **Website Penjualan Telur & Manajemen Toko Real-Time** (Mobile-First, Tablet, Desktop) untuk **Diamond Egg Suppliers** menggunakan **Next.js App Router** dan **Firebase Spark Full Client SDK** (100% gratis, tanpa Admin SDK, tanpa Firebase Storage berbayar, dan tanpa Midtrans).

**Project Type:** WEB (`frontend-specialist` + `backend-specialist` + `database-architect` + `security-auditor`)

## Success Criteria
- 100% gratis di Vercel Free + Firebase Spark Full Client SDK (tanpa kartu kredit / Cloud Functions berbayar).
- Stok real-time berbasis `kg` dengan konversi `1 peti = 10 kg` dan harga terpisah (`pricePerKg` vs `pricePerCrate`) untuk 1 produk utama (`Telur Ayam Negeri`).
- Transaksi atomik (`runTransaction`) tanpa stok minus; HPP modal terakhir + catatan telur pecah/susut tampil di laporan Owner (Harian, Bulanan, Custom + Export CSV).
- UX mobile-first cepat: Bottom Nav 1-tangan, indikator sinyal offline, Pesan Cepat via WA (tanpa login) di etalase, Preset Cepat 1-tap di Kasir Kios, Transfer/QRIS Toko + Salin No. Rek + Kirim Bukti WA, serta Kartu Kurir Lapangan (Google Maps, 1-tap WA/Telepon, Selesai & Terima COD).
- Kontrol ketat Karyawan (tidak bisa edit/hapus transaksi atau ubah harga; Void khusus Admin/Owner + audit log).

---

## Task Breakdown

### Tahap 0 — Finalisasi Dokumen & Design System
- [x] **T0.1** Perbarui [PRD.md](file:///D:/2_Tugasaqi/my%20project/Project%20Toko/PRD.md) ke v2.1 hasil `/grill-me` → Verify: scope Full Client SDK (tanpa Midtrans/FCM/Audit terpisah), fitur UX/mobility, dan standar Git Section 7 tercatat lengkap.
- [x] **T0.2** Sesuaikan [DESIGN.md](file:///D:/2_Tugasaqi/my%20project/Project%20Toko/DESIGN.md) dengan logo resmi Diamond Egg Suppliers, palet 5 warna (`#015B34`, `#004024`, `#F6F4EA`, `#E5F0EA`, `#D99B26`), & tipografi (`Outfit Bold` + `Plus Jakarta Sans`).
- [x] **T0.3** Buat panduan setup [SETUP_FIREBASE.md](file:///D:/2_Tugasaqi/my%20project/Project%20Toko/SETUP_FIREBASE.md) → Verify: langkah Firebase Spark (Auth Google + Email/Pass, Firestore Rules Full Client SDK, & inject data awal di Console) jelas.

### Tahap 1 — Fondasi Next.js, Firebase Spark, Domain Logic & Unit Tests
- [x] **T1.1** Buat konfigurasi proyek Next.js (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `pnpm-workspace.yaml`, `.env.example`, `.gitignore`) & install dependensi via `pnpm install`.
- [x] **T1.2** Buat `firestore.rules`, `firestore.indexes.json`, dan `src/lib/firebase/client.ts` (Full Client SDK RBAC).
- [x] **T1.3** Buat tipe & validator (`src/types/domain.ts`, `src/types/api.ts`) + logika domain murni (`src/lib/domain/{stock,pricing,phone}.ts`) + unit tests (`src/lib/domain/__tests__/*.test.ts`) → Verify: `pnpm test` lulus 100% (15/15 test).
- [x] **T1.4** Buat endpoint `/api/health` (mode Full Client SDK) & konfigurasi `.env` langsung tanpa Service Account/bootstrap.
- [x] **T1.5** Terapkan identitas brand Diamond Egg Suppliers ke UI shell awal (`src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `public/images/diamond-egg-*.jpg`) sesuai `DESIGN.md`.

### Tahap 2 — Pembersihan Sisa Kode Usang, Autentikasi Multi-Role & Stok Real-Time
- [x] **T2.0** Pembersihan sisa kode hasil `/grill-me`: hapus `src/lib/firebase/messaging.ts` & `public/firebase-messaging-sw.js`, bersihkan `reservedStockKg` / `StockReservation` / `fcmTokens` / `midtrans` / `yearly` dari `src/types/domain.ts`, `src/lib/domain/stock.ts`, `src/app/api/health/route.ts`, `firestore.rules`, `firestore.indexes.json`, dan `SETUP_FIREBASE.md` (termasuk update `page.tsx` menghilangkan Tahap 5).
- [x] **T2.1** Auth Context (`onAuthStateChanged` + profil & role `users/{uid}`) + role guard halaman dashboard + **Bottom Navigation Bar 1-Tangan (Mobile)** + **Offline-Aware Connection Banner**.
- [x] **T2.2** Login Pembeli (Google 1-klik + wajib Nama & No. HP) & Login Staff (`/staff/login`) + daftar user (`/dashboard/users` untuk toggle aktif/role; tambah akun staff tetap di Firebase Console).
- [x] **T2.3** Manajemen Stok Real-Time (`/dashboard/stok`): `onSnapshot` kg/peti, restock (+HPP modal terakhir) via `runTransaction`, catat telur pecah/susut (`DAMAGED`), ubah harga (Admin/Owner), dan riwayat mutasi `stock_logs`.

### Tahap 3 — Kasir Kios (POS), Pemesanan Online, Kartu Kurir & Nota Digital (PDF + WA)
- [x] **T3.1** Menu Kasir Kios (`/dashboard/kasir`, `runTransaction` Client SDK) dengan **Preset Cepat 1-Tap** (berat `0,5/1/2/5 kg` & `1/2/5 peti`, plus tombol **Uang Pas / 50rb / 100rb / 200rb**) & *sticky bottom bar* HP/Tablet.
- [x] **T3.2** Etalase Pembeli & Checkout Online (`/`, `/pesan`, `/riwayat`, `runTransaction` Client SDK): dukungan **Pesan Cepat via WA** (tanpa login) di etalase, pilihan Ambil di Kios / Antar Alamat, dan pembayaran **COD** atau **Transfer Bank / QRIS Toko** (tampil info rekening + tombol **Salin No. Rek** + tombol **Kirim Bukti via WA**).
- [x] **T3.3** Antrean Pesanan & **Kartu Kurir Mobile-First** (`/dashboard/pesanan`): tombol **Google Maps**, **1-tap WA/Telepon Pembeli**, tombol besar **"Selesai & Terima COD"**, penyesuaian ongkir manual, dan Void transaksi khusus Admin/Owner.
- [x] **T3.4** Halaman Nota Digital bertoken (`/nota/[receiptId]`), Unduh PDF standar (`jsPDF`), & tombol Kirim Pesan WA (`wa.me`).

### Tahap 4 — Laporan Penjualan (Harian/Bulanan/Custom + CSV), Notifikasi In-App & Pengaturan Toko
- [x] **T4.1** Halaman Laporan Multi-Periode (`/dashboard/laporan`) membaca `sales_summaries` (**Harian, Bulanan, & Rentang Tanggal Custom** — Omzet Kios vs Online, HPP, Laba Kotor, Kerugian Susut, Laba Bersih) + **Export CSV** + tab **Log Sensitif (`audit_logs`)** terintegrasi (plus Ringkasan Shift Harian tanpa HPP/Laba untuk Karyawan).
- [x] **T4.2** Notifikasi Real-Time In-App (`onSnapshot` + badge lonceng + suara alert) & Pengaturan Toko (`/dashboard/pengaturan` termasuk info Rekening Bank & QRIS Toko, kontrol Owner penuh vs Admin terbatas + audit log).

---

## Phase X: Verification Log (Tahap 0, Tahap 1, Tahap 2, Tahap 3 & Tahap 4)
- [x] `pnpm test` (13 file, 62 test lulus termasuk domain reports/CSV/shift isolation, defensive `breakdownByPaymentMethod ?? {}`, validasi tanggal/bulan & batas WIB harian, hidrasi multi-stream notifikasi tanpa bunyi palsu, audit snapshot pengaturan Owner/Admin termasuk QRIS & pemilik rekening, orders, pricing rounding, RBAC, settings fail-closed, dan generator PDF `jsPDF`)
- [x] `pnpm run typecheck` (`tsc --noEmit`, 0 error)
- [x] `pnpm run lint` (`eslint .`, 0 error)
- [x] `pnpm run build` (Next.js 16.5.3 Turbopack sukses: `/`, `/_not-found`, `/api/health`, `/login`, `/staff/login`, `/pesan`, `/riwayat`, `/nota/[receiptId]`, `/dashboard`, `/dashboard/kasir`, `/dashboard/laporan`, `/dashboard/pengaturan`, `/dashboard/pesanan`, `/dashboard/stok`, `/dashboard/users`)
- [x] Smoke test HTTP `next start` (`GET /`, `/api/health`, `/login`, `/staff/login`, `/pesan`, `/riwayat`, `/nota/smoke-check`, `/dashboard`, `/dashboard/kasir`, `/dashboard/pesanan`, `/dashboard/stok`, `/dashboard/users`, `/dashboard/laporan`, `/dashboard/pengaturan` -> 200, `emDash=False`)
- Date: 2026-12-25
