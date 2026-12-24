# Project Toko — Tracker Implementasi Bertahap

## Overview
Membangun **Website Penjualan Telur & Manajemen Toko Real-Time** (Mobile, Tablet, Desktop) dengan **Next.js App Router**, **Firebase Spark (Gratis)**, dan **Midtrans Snap Sandbox** (diaktifkan di Tahap 5).

**Project Type:** WEB (`frontend-specialist` + `backend-specialist` + `database-architect` + `security-auditor`)

## Success Criteria
- 100% gratis di Vercel Free + Firebase Spark (tanpa kartu kredit / Cloud Functions berbayar).
- Stok real-time berbasis `kg` dengan konversi `1 peti = 10 kg` dan harga terpisah (`pricePerKg` vs `pricePerCrate`).
- Transaksi atomik tanpa stok minus; HPP modal terakhir + catatan telur pecah/susut tampil di laporan Owner.
- Kontrol ketat Karyawan (tidak bisa edit/hapus transaksi atau ubah harga; Void khusus Admin/Owner + audit log).

---

## Task Breakdown

### Tahap 0 — Finalisasi Dokumen & Design System
- [x] **T0.1** Perbarui [PRD.md](file:///D:/2_Tugasaqi/my%20project/Project%20Toko/PRD.md) ke v2.0 final hasil `/grill-me` → Verify: semua 12 keputusan bisnis tercatat lengkap.
- [x] **T0.2** Buat [DESIGN.md](file:///D:/2_Tugasaqi/my%20project/Project%20Toko/DESIGN.md) dengan token YAML & panduan responsivitas → Verify: frontmatter YAML valid, kontras WCAG AA, tanpa ungu/violet.
- [x] **T0.3** Buat panduan setup [SETUP_FIREBASE.md](file:///D:/2_Tugasaqi/my%20project/Project%20Toko/SETUP_FIREBASE.md) → Verify: langkah Firebase Spark (Auth Google + Email/Pass, Firestore Rules Full Client SDK, & inject data awal di Console) jelas.

### Tahap 1 — Fondasi Next.js, Firebase Spark, Domain Logic & Unit Tests
- [x] **T1.1** Buat konfigurasi proyek Next.js (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `pnpm-workspace.yaml`, `.env.example`, `.gitignore`) & install dependensi via `pnpm install` → Verify: `pnpm-lock.yaml` terbentuk & semua paket terpasang.
- [x] **T1.2** Buat `firestore.rules`, `firestore.indexes.json`, `public/firebase-messaging-sw.js`, dan `src/lib/firebase/{client,messaging}.ts` → Verify: rules RBAC per-role (Full Client SDK) siap dipakai & SDK lazy-init aman tanpa `.env`.
- [x] **T1.3** Buat tipe & validator (`src/types/domain.ts`, `src/types/api.ts`) + logika domain murni (`src/lib/domain/{stock,pricing,phone}.ts`) + unit tests (`src/lib/domain/__tests__/*.test.ts`) → Verify: `pnpm test` lulus 100% (15/15 test).
- [x] **T1.4** Buat endpoint `/api/health` (mode Full Client SDK) & konfigurasi `.env` langsung tanpa Service Account/bootstrap → Verify: lolos `tsc --noEmit`, `lint`, & `build`.
- [x] **T1.5** Buat UI shell awal (`src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/lib/utils.ts`) sesuai `DESIGN.md` → Verify: `pnpm run build` sukses, `security_scan.py` bersih, `ux_audit.py` PASS, & `accessibility_checker.py` 0 issues.

### Tahap 2 — Autentikasi Multi-Role & Manajemen Stok Real-Time (Full Client SDK)
- [ ] **T2.1** Auth Context (`onAuthStateChanged` + profil & role `users/{uid}`) + role guard halaman dashboard.
- [ ] **T2.2** Login Pembeli (Google 1-klik + wajib Nama & No. HP) & Login Staff (`/staff/login`) + manajemen user (`/dashboard/users`).
- [ ] **T2.3** Manajemen Stok Real-Time (`/dashboard/stok`): `onSnapshot` kg/peti, restock (+HPP modal terakhir) via `runTransaction`, catat telur pecah/susut (`DAMAGED`), ubah harga (Admin/Owner), dan riwayat mutasi `stock_logs`.

### Tahap 3 — Kasir Kios (POS), Pemesanan Online (COD + Antar), & Nota Digital (PDF + WA)
- [ ] **T3.1** Menu Kasir Kios (`/dashboard/kasir`, `runTransaction` Client SDK) dengan toggle kg/peti & kalkulator tunai/transfer/QRIS toko.
- [ ] **T3.2** Storefront Pembeli & Checkout Online (`/`, `/pesan`, `/riwayat`, `runTransaction` Client SDK) dengan opsi Ambil di Kios / Antar Alamat & COD.
- [ ] **T3.3** Antrean Pesanan (`/dashboard/pesanan`), penyesuaian ongkir manual, dan Void transaksi khusus Admin/Owner.
- [ ] **T3.4** Halaman Nota Digital bertoken (`/nota/[receiptId]`), Unduh PDF standar (`jsPDF`), & tombol Kirim Pesan WA (`wa.me`).

### Tahap 4 — Laporan Penjualan (Harian/Bulanan/Tahunan), Notifikasi Firebase & Audit Log
- [ ] **T4.1** Halaman Laporan Multi-Periode (`/dashboard/laporan`) membaca `sales_summaries` (Omzet Kios vs Online, HPP, Laba Kotor, Kerugian Susut, Laba Bersih) + grafik & Export CSV/PDF.
- [ ] **T4.2** Notifikasi Real-Time In-App (`onSnapshot`) + FCM Web Push + halaman Audit Log (`/dashboard/audit`) & Pengaturan Toko (`/dashboard/pengaturan`).

### Tahap 5 (Tahap Akhir) — Setup Midtrans Sandbox & Menu Pembayaran Online
- [ ] **T5.1** Panduan setup Midtrans Sandbox (`SETUP_MIDTRANS.md`) & env configuration.
- [ ] **T5.2** Mekanisme Soft Reserve 30 menit (`stock_reservations` + lazy-release atomik) + `POST /api/payments/midtrans/create`.
- [ ] **T5.3** Webhook idempotent `POST /api/payments/midtrans/webhook` dengan verifikasi `SHA-512` + uji simulator Midtrans Sandbox.

---

## Phase X: Verification Log (Tahap 0 & Tahap 1)
- [x] `pnpm test` (3 file, 15 test lulus dalam 298ms)
- [x] `pnpm exec tsc --noEmit` (0 error)
- [x] `pnpm run lint` (0 error)
- [x] `pnpm run build` (Next.js 16.5.3 Turbopack sukses: `/`, `/_not-found`, `/api/bootstrap`, `/api/health`)
- [x] `security_scan.py .` (0 temuan, `[OK] SECURE`)
- [x] `ux_audit.py .` (`STATUS: PASS`)
- [x] `accessibility_checker.py .` (0 issues, `passed: true`)
- [x] Smoke test HTTP `next start` (`GET /` -> 200, `GET /api/health` -> 200, `POST /api/bootstrap` -> 503 saat env belum diisi)
- Date: 2026-12-23
