# Product Requirements Document (PRD)
# Website Penjualan Telur & Manajemen Toko Real-Time

| Informasi | Detail |
| :--- | :--- |
| **Nama Proyek** | Diamond Egg Suppliers ("Project Toko") |
| **Versi Dokumen** | 2.1 (Final Revisi — Full Client SDK, Scope Ramping & Mobile-First UX) |
| **Tanggal** | 24 Desember 2026 |
| **Status** | Final / Siap Eksekusi Bertahap (Tahap 0–4) |
| **Tech Stack Utama** | Next.js (App Router + TypeScript + Tailwind CSS v4), Firebase Spark Full Client SDK (Gratis: Auth & Firestore) |
| **Identitas & Design System** | `DESIGN.md` (Diamond Egg Suppliers — Primary Green `#015B34`, Deep Dark `#004024`, Warm Cream `#F6F4EA`, Soft Sage `#E5F0EA`, Egg Yolk Gold `#D99B26`; `Outfit Bold` & `Plus Jakarta Sans`) |
| **Target Hosting** | Vercel (Free) + Firebase Spark (Gratis — Tanpa Kartu Kredit, Tanpa Admin SDK & Tanpa Cloud Functions Berbayar) |
| **Target Perangkat** | Responsive Web — Mobile-First (Navigasi 1-Tangan), Tablet (Kasir Split-View), dan Desktop |

---

## 1. Ringkasan Eksekutif & Latar Belakang

### 1.1 Pernyataan Masalah (Problem Statement)
Penjualan telur di kios maupun pemesanan jarak jauh secara konvensional sering mengalami kendala pencatatan manual yang rawan selisih stok antara penjualan eceran (`kg`) dan grosir (`peti`), tidak tercatatnya kerugian akibat telur pecah/susut serta naik-turunnya harga modal dari peternak, kesulitan merekap omzet harian/bulanan, keterlambatan informasi pesanan antar ke karyawan, serta pembuatan dan pengiriman nota kepada pembeli yang memakan waktu.

### 1.2 Tujuan Produk (Goals)
Membangun aplikasi web responsif berbasis **Next.js** dan **Firebase Spark (Full Client SDK)** dengan biaya operasional **Rp 0 (100% gratis)** yang mampu:
1. Mengelola **stok telur real-time** untuk 1 produk utama (**Telur Ayam Negeri**) berbasis satuan dasar **kilogram (`stockInKg`)** dengan konversi otomatis **1 peti = 10 kg**, agar stok kios dan online selalu sinkron tanpa *overselling*.
2. Memudahkan pembeli memesan online melalui **Login Google 1-klik** (diikuti **wajib melengkapi Nama & No. HP** saat pertama masuk) untuk checkout di aplikasi & melihat riwayat nota, maupun jalur **Pesan Cepat via WhatsApp** di etalase bagi pembeli yang enggan login.
3. Menyediakan opsi pembayaran online sederhana **Rp 0 potongan**: **COD (Bayar di Tempat)** dan **Transfer Bank / QRIS Toko** (menampilkan nomor rekening/QRIS toko + tombol **Salin No. Rek** + tombol **Kirim Bukti via WA**, tanpa Firebase Storage).
4. Menyediakan **Menu Kasir Kios (POS)** berkecepatan tinggi bagi Karyawan/Admin/Owner dengan **Preset Cepat 1-Tap** (berat `kg`/`peti` & nominal uang pas/pecahan) untuk transaksi lunas (**Tunai, Transfer, QRIS toko**, tanpa kasbon).
5. Memudahkan mobilitas lapangan dengan **Navigasi Bottom Bar 1-Tangan** di HP, **Kartu Kurir Pengantaran Mobile-First** (buka Google Maps, 1-tap WA/Telepon pembeli, & tombol besar **"Selesai & Terima COD"**), serta **Indikator Sinyal / Offline-Aware Banner**.
6. Mencatat **Harga Modal Terakhir (`latestCostPerKg`)** saat stok masuk dan menyediakan menu cepat **"Catat Telur Pecah/Susut (kg)"** agar Owner dapat memantau **Omzet, Estimasi Laba Kotor, Kerugian Susut, dan Laba Bersih setelah Susut** pada laporan **Harian, Bulanan, dan Rentang Tanggal Custom + Export CSV**.
7. Menghasilkan **nota/struk digital** standar yang dapat diunduh sebagai **PDF** dan **dikirim langsung ke WhatsApp pelanggan (`wa.me`)**.
8. Menerapkan kontrol internal ketat berbasis **Role (`owner`, `admin`, `karyawan`, `customer`)** melalui **Firestore Security Rules** serta **Notifikasi In-App Real-Time** (`onSnapshot` + badge lonceng + suara alert).

### 1.3 Ringkasan Keputusan Penyederhanaan Scope (Hasil `/grill-me`)
Agar proyek tetap ramping, 100% berjalan di **Firebase Spark Full Client SDK** tanpa kartu kredit, dan bebas fitur berlebihan:
- **Dihapus — Midtrans Sandbox & Soft Reserve 30 Menit:** Tidak memakai payment gateway/webhook server; diganti **COD** dan **Transfer Bank / QRIS Toko** (konfirmasi bukti via WA).
- **Dihapus — FCM Web Push (`firebase-messaging-sw.js`):** Push antar-perangkat tidak dapat berjalan tanpa server Admin SDK / Cloud Functions; diganti **Notifikasi In-App Real-Time** (`onSnapshot` + suara alert) dan tautan WA.
- **Dihapus — Firebase Admin SDK, Session Cookie Server, & `/api/bootstrap`:** Seluruh autentikasi dan transaksi atomik berjalan via **Client SDK** + **`firestore.rules`**, sedangkan akun Owner/Admin/Karyawan dibuat langsung di **Firebase Console**.
- **Disederhanakan — Manajemen User & Audit:** Penambahan akun staff baru tetap dilakukan melalui Firebase Console; halaman `/dashboard/users` hanya menampilkan daftar user & toggle aktif/role. Tidak ada halaman `/dashboard/audit` terpisah — catatan log sensitif (Void, ubah harga, ubah ongkir manual) tampil pada tab khusus di halaman Laporan/Riwayat Owner & Admin.
- **Disederhanakan — Laporan & Export:** Laporan fokus pada **Harian, Bulanan, dan Rentang Tanggal Custom + Export CSV (Excel)**. Export **PDF** difokuskan khusus untuk **Nota Pelanggan**.
- **Belum Dibutuhkan Sekarang:** PWA Manifest (cukup Bottom Nav 1-tangan di HP) dan Multi-Produk (tetap fokus pada 1 produk utama **Telur Ayam Negeri**).

### 1.4 Metrik Keberhasilan (Success Metrics)
- **Biaya Infrastruktur Rp 0:** Berjalan utuh di **Vercel Free** + **Firebase Spark** tanpa kartu kredit, tanpa Admin SDK, dan tanpa Firebase Storage berbayar.
- **Akurasi Stok Real-Time:** 100% sinkronisasi stok antar perangkat (< 2 detik tanpa refresh) dengan konversi presisi `1 peti = 10 kg` dan 0 kasus stok minus.
- **Kecepatan Transaksi Kasir:** Karyawan dapat menyelesaikan transaksi kios (1-tap preset kg/peti → 1-tap uang pas/pecahan → simpan → unduh PDF / kirim WA) dalam ≤ 15 detik di Tablet/HP/Desktop.
- **Integritas Laporan Owner:** 100% transaksi lunas kios dan online serta kerugian telur pecah otomatis terefleksi pada laporan Harian, Bulanan, dan Rentang Tanggal Custom.
- **Responsivitas Multi-Device:** Semua halaman bebas *horizontal scroll* di Mobile (≥ 360px), Tablet (768px–1024px), dan Desktop (≥ 1280px) dengan *touch target* minimal `44×44px` serta indikator offline bila koneksi terputus.

---

## 2. Target Pengguna & Matriks Hak Akses (RBAC & Kontrol Internal Ketat)

### 2.1 Persona Pengguna
1. **Owner (Pemilik Toko)**
   - Memantau omzet, estimasi laba kotor, kerugian susut telur pecah, dan laba bersih (Harian/Bulanan/Custom); mengekspor CSV; meninjau tab log sensitif (Void, ubah harga); serta mengelola status aktif/role user.
2. **Admin**
   - Mengelola harga jual (`pricePerKg` & `pricePerCrate`), aturan ongkir & info rekening/QRIS toko, stok masuk (+ harga modal), penyesuaian stok, void/pembatalan pesanan dengan alasan wajib, status aktif karyawan/pelanggan, serta meninjau & mengekspor laporan CSV.
3. **Karyawan (Kasir & Kurir)**
   - Menjalankan **Menu Kasir Kios** (jual per kg / per peti dengan preset cepat), menerima notifikasi in-app real-time pesanan baru & pengantaran, memproses pesanan dengan **Kartu Kurir Mobile-First** (Google Maps, 1-tap WA/Telepon, selesai & terima COD), menyesuaikan ongkir manual bila diizinkan, mengirim nota (PDF/WA), serta mencatat stok masuk & telur pecah/susut.
   - **Kontrol Internal Ketat:** Karyawan **tidak dapat** mengedit atau menghapus transaksi yang sudah selesai, **tidak dapat** mengubah harga jual produk, dan **tidak dapat** melakukan *Void/Pembatalan* transaksi (terkunci baik di UI maupun di `firestore.rules`).
4. **Pembeli (Customer)**
   - Melihat harga & stok real-time, memesan via **Login Google 1-klik** (lengkapi Nama & No. HP) untuk checkout COD atau Transfer/QRIS Toko + melacak riwayat & mengunduh nota PDF, atau klik **Pesan Cepat via WA** langsung dari etalase jika enggan login.

### 2.2 Matriks Hak Akses (Role-Based Access Control)

| Modul / Fitur | Owner | Admin | Karyawan | Pembeli |
| :--- | :---: | :---: | :---: | :---: |
| Katalog Telur Ayam Negeri & Stok Real-Time (Kg & Peti) | ✅ | ✅ | ✅ | ✅ |
| Pesan Cepat via WA (Tanpa Login) di Etalase | ✅ | ✅ | ✅ | ✅ |
| Pemesanan Online In-App (COD / Transfer & QRIS Toko) | ✅ | ✅ | ❌ | ✅ |
| Menu Kasir Kios (POS Offline + Preset Cepat 1-Tap) | ✅ | ✅ | ✅ | ❌ |
| Lihat Riwayat Pesanan Sendiri & Unduh Nota PDF | ✅ | ✅ | ❌ | ✅ |
| Lihat Antrean Pesanan & Kartu Kurir Mobile-First | ✅ | ✅ | ✅ | ❌ |
| Update Status Pesanan / Terima COD Lapangan | ✅ | ✅ | ✅ | ❌ |
| Penyesuaian Ongkir Manual (Sebelum Lunas/Kirim) | ✅ | ✅ | ✅ (Tercatat Audit Log) | ❌ |
| Void / Batalkan Transaksi Selesai atau Pesanan Aktif | ✅ | ✅ | ❌ (Terkunci Ketat) | ❌ |
| Kirim Nota ke WhatsApp Pelanggan & Unduh/Cetak PDF | ✅ | ✅ | ✅ | ⬇️ (Unduh milik sendiri) |
| Ubah Harga Jual (`pricePerKg` & `pricePerCrate`) & Threshold | ✅ | ✅ | ❌ (Terkunci Ketat) | ❌ |
| Input Stok Masuk (+ Harga Modal Terakhir) | ✅ | ✅ | ✅ | ❌ |
| Menu Cepat "Catat Telur Pecah/Susut (kg)" | ✅ | ✅ | ✅ | ❌ |
| Lihat Riwayat Mutasi Stok (`stock_logs`) | ✅ | ✅ | 👁️ (Lihat daftar) | ❌ |
| Laporan Shift Harian (Omzet & Berat, tanpa HPP/Laba) | ✅ | ✅ | 👁️ | ❌ |
| Laporan Harian, Bulanan & Custom (+ HPP, Laba, Susut) + Export CSV | ✅ | ✅ | ❌ | ❌ |
| Tab Log Sensitif (`audit_logs`: Void, Ubah Harga, Ongkir) | ✅ | ✅ | ❌ | ❌ |
| Daftar User (Toggle Aktif / Ubah Role — tambah akun di Console) | ✅ (Semua Role) | ⚠️ (Karyawan & Customer) | ❌ | ❌ |
| Pengaturan Toko, Ongkir & Info Rekening/QRIS | ✅ | ⚠️ (Terbatas) | ❌ | ❌ |

---

## 3. Alur Pengguna Utama (User Flows)

### 3.1 Alur Pemesanan Online Pembeli (Google Auth / Pesan Cepat WA + COD / Transfer)

```mermaid
flowchart TD
    A[Pembeli Buka Etalase] --> B[Lihat Harga & Stok Real-Time Telur Ayam Negeri]
    B --> C{Pilih Jalur Pesan}
    C -- Enggan Login --> WA[Klik Pesan Cepat via WA -> Format Pesan Otomatis ke wa.me Toko]
    C -- Checkout In-App --> D{Sudah Login Google & Lengkapi Nama/HP?}
    D -- Belum --> E[Masuk dengan Google 1-Klik -> Isi Nama & No. HP 628...]
    D -- Sudah --> F[Pilih Satuan Kg >= 0.5 kg atau Peti 10 kg & Jumlah]
    E --> F
    F --> G[Pilih Ambil di Kios atau Antar ke Alamat]
    G --> H[Pilih Metode Bayar: COD atau Transfer Bank / QRIS Toko]
    H --> I[Firestore Transaction Client SDK: Cek & Potong Stok + Buat Order + Nota + Notif Staff]
    I -- Transfer/QRIS --> J[Tampil Info Rekening/QRIS + Salin No. Rek + Kirim Bukti via WA]
    I -- COD --> K[Halaman Nota Digital PDF + Pantau Status Pesanan]
    J --> K
```

### 3.2 Alur Menu Kasir Kios (POS Offline)

```mermaid
flowchart LR
    A[Staff Buka Menu Kasir] --> B[1-Tap Preset Berat Kg/Peti atau Input Desimal >= 0.5 kg]
    B --> C[Opsional Nama/No. HP Pelanggan]
    C --> D[Pilih Lunas: Tunai 1-Tap Uang Pas/50rb/100rb/200rb / Transfer / QRIS Toko]
    D --> E[Firestore Transaction Client SDK: Potong stockInKg -> Catat stock_logs -> Order & Nota -> sales_summaries]
    E --> F[Unduh/Cetak Nota PDF Standar & Kirim Pesan WA ke Pelanggan]
```

---

## 4. Spesifikasi Fitur Fungsional (MoSCoW)

### Modul A: Autentikasi & Daftar User (Full Client SDK — Gratis)
- **A1. Login Pembeli (Google 1-Klik + Wajib Nama & No. HP)** — `[MUST]`
  - Pembeli masuk dengan **Google Sign-In (Firebase Auth Client SDK)**.
  - Saat pertama kali login (atau jika kolom `phone` belum terisi), pembeli wajib melengkapi **Nama Lengkap** dan **No. HP Indonesia** (`08xx` / `+628xx`), dinormalisasi ke `628...` dan disimpan di `users/{uid}` (`role: customer`).
- **A2. Login Staff (Owner, Admin, Karyawan)** — `[MUST]`
  - Login menggunakan Email & Password via Firebase Auth Client SDK di `/staff/login`, memverifikasi dokumen `users/{uid}` (`role` & `isActive == true`).
  - Pembuatan akun staff baru dilakukan langsung dari **Firebase Console** (Authentication + `users/{uid}`).
- **A3. Daftar User & Kontrol Status (`/dashboard/users`)** — `[MUST]`
  - Menampilkan daftar staff (`owner`, `admin`, `karyawan`) dan `customer` dengan kontrol ubah role & nonaktifkan akun (`isActive: false`) sesuai kewenangan Owner/Admin.

### Modul B: Katalog Tunggal & Manajemen Stok Real-Time (`kg` & `peti 10 kg`)
- **B1. Fokus 1 Produk Utama (`Telur Ayam Negeri`) dengan Harga Terpisah** — `[MUST]`
  - Dokumen utama `products/telur-ayam-negeri`.
  - Stok disimpan dalam **kilogram (`stockInKg`)** dengan konversi baku **1 peti = 10 kg** (`crateWeightKg = 10`).
  - **Harga Terpisah**: Admin/Owner mengatur `pricePerKg` (eceran) dan `pricePerCrate` (grosir per 10 kg) secara terpisah.
  - Keduanya (**Kasir Kios** dan **Pemesanan Online**) mendukung pembelian **per kg** (bebas desimal mulai **`0,5 kg`**) maupun **per peti (`10 kg`)**.
  - Tampilan stok real-time menampilkan kg dan ekuivalen peti, contoh: **`125,5 kg (12 peti + 5,5 kg)`**.
- **B2. Sinkronisasi Real-Time & Anti-Overselling** — `[MUST]`
  - Pembacaan stok menggunakan listener Firestore `onSnapshot`.
  - Pengurangan stok berjalan di dalam **Firestore `runTransaction`** Client SDK (`stockInKg >= requiredKg`) yang divalidasi oleh `firestore.rules`.
  - Jika stok `< 10 kg`, tombol beli **per peti** otomatis nonaktif sementara beli **per kg** tetap aktif selama `stockInKg >= 0.5`.
  - Saat `stockInKg <= minStockThresholdKg`, status **"Stok Menipis"** aktif dan memicu notifikasi in-app ke staff.
- **B3. Input Stok Masuk (+ Harga Modal Terakhir) & Menu Cepat Telur Pecah/Susut** — `[MUST]`
  - **Stok Masuk**: Staff menginput tambahan stok (`kg` atau `peti`) beserta **Harga Modal/kg (`costPerKg`)**. Sistem memperbarui `latestCostPerKg` dan mencatat `IN` di `stock_logs`.
  - **Catat Telur Pecah/Susut (kg)**: Memotong stok (`type: DAMAGED`), menghitung kerugian `lossAmount = damagedKg × latestCostPerKg`, mencatat di `stock_logs`, dan memperbarui `sales_summaries` (`totalDamagedKg`, `totalDamageLoss`).

### Modul C: Menu Kasir Kios (POS Offline — Tablet, HP & Desktop)
- **C1. Kasir Cepat Kios dengan Preset 1-Tap** — `[MUST]`
  - Dioptimalkan untuk **Tablet** (*split-view*), **Mobile** (*sticky bottom bar*), dan **Desktop** (`/dashboard/kasir`).
  - **Preset Berat 1-Tap**: tombol cepat `0,5 / 1 / 2 / 5 kg` dan `1 / 2 / 5 peti` plus input desimal bebas `>= 0,5 kg`.
  - **Preset Tunai 1-Tap**: tombol **Uang Pas**, `Rp 50.000`, `Rp 100.000`, `Rp 200.000` dengan kalkulator kembalian otomatis, serta pilihan **Transfer Bank** dan **QRIS Toko** (lunas di tempat, tanpa kasbon).
  - Transaksi langsung memotong stok atomik, mencatat `costPerKgAtSale`, menerbitkan nota digital, dan memperbarui rekap penjualan.

### Modul D: Pemesanan Online, Kartu Kurir Lapangan & Pengelolaan Pesanan
- **D1. Dual-Path Pemesanan & Ongkir Fleksibel** — `[MUST]`
  - **Jalur Login (In-App Checkout `/pesan`)**: opsi **Ambil di Kios** (ongkir `Rp 0`) atau **Antar ke Alamat** (alamat lengkap, patokan, catatan kurir, no. HP penerima) dengan tarif flat / gratis ongkir otomatis (`freeDeliveryMinKg`) serta opsi penyesuaian ongkir manual (tercatat di `audit_logs`).
  - **Jalur Tanpa Login ("Pesan Cepat via WA")**: tombol langsung di etalase utama yang menyusun format pesan WhatsApp otomatis (`Nama produk, satuan kg/peti, estimasi harga, alamat/ambil`) menuju nomor WA toko.
- **D2. Pembayaran Online Gratis (COD & Transfer Bank / QRIS Toko)** — `[MUST]`
  - Pembeli dapat memilih **COD (Bayar di Tempat)** atau **Transfer Bank / QRIS Toko**.
  - Untuk **Transfer Bank / QRIS Toko**, aplikasi menampilkan nomor rekening & gambar QRIS statis toko beserta tombol **"Salin No. Rek"** dan **"Kirim Bukti via WA"** (tanpa perlu upload ke Firebase Storage). Staff menandai pembayaran lunas saat bukti masuk atau saat COD diterima.
  - Status pesanan: `Menunggu Konfirmasi` → `Diproses` → `Siap Diambil` / `Sedang Diantar` → `Selesai`.
- **D3. Kartu Kurir Pengantaran Mobile-First** — `[MUST]`
  - Pada tampilan HP/Tablet di `/dashboard/pesanan`, tiap pesanan antar ditampilkan sebagai kartu lapangan praktis dengan:
    1. Tombol **Buka Google Maps** (mengarahkan ke pencarian alamat tujuan).
    2. Tombol **1-Tap WhatsApp / Telepon Pembeli**.
    3. Tombol sentuh besar **"Selesai & Terima COD"** (langsung menandai `completed` + `paid` dan mencatat omzet ke `sales_summaries`).
- **D4. Void / Pembatalan Transaksi (Khusus Admin & Owner)** — `[MUST]`
  - Hanya **Owner** dan **Admin** yang dapat melakukan *Void* dengan **alasan wajib**; mengembalikan stok secara atomik (`ADJUSTMENT`), mengoreksi `sales_summaries` (jika sudah `paid`), dan mencatat detail ke `audit_logs`.

### Modul E: Nota Digital (PDF Standar & Pesan WhatsApp)
- **E1. Halaman Nota Bertoken & Unduh PDF Standar** — `[MUST]`
  - Setiap transaksi menghasilkan dokumen `receipts` (`INV-YYYYMMDD-XXXX`) dengan `accessToken` unik di `/nota/[receiptId]?token=...`, dilengkapi tombol **Unduh Nota PDF** (`jsPDF`, format invoice standar) dan **Cetak**.
- **E2. Kirim Pesan WhatsApp (`wa.me`)** — `[MUST]`
  - Tombol **"Kirim via WhatsApp"** membuka `https://wa.me/628...` berisi rincian nota dan tautan nota digital, serta menandai `sentToCustomer = true`.

### Modul F: Pencatatan & Laporan Penjualan (Harian, Bulanan & Custom + CSV)
- **F1. Laporan Omzet, HPP, Laba Kotor, Susut Pecah, & Laba Bersih** — `[MUST]`
  - Periode laporan Owner & Admin: **Harian**, **Bulanan**, dan **Rentang Tanggal Custom** (membaca `sales_summaries` harian/bulanan):
    - **Omzet Total** beserta pecahan **Kasir Kios** vs **Online**.
    - **Total Berat Terjual** (`kg` & ekuivalen `peti`).
    - **Estimasi HPP (`totalCogs`)**, **Laba Kotor (`grossProfit`)**, **Kerugian Telur Pecah/Susut (`totalDamageLoss`)**, dan **Laba Bersih Setelah Susut (`netProfitAfterDamage`)**.
  - Karyawan hanya melihat ringkasan shift harian tanpa akses ke HPP/laba maupun laporan bulanan/custom.
- **F2. Export CSV & Tab Log Sensitif** — `[MUST]`
  - Owner & Admin dapat mengekspor data laporan ke **CSV (Excel)**.
  - Tab **Log Sensitif (`audit_logs`)** ditempatkan langsung di halaman Laporan Owner/Admin (tanpa halaman terpisah) untuk memantau aksi Void, ubah harga, adjustment stok, dan ubah ongkir manual.

### Modul G: Notifikasi In-App Real-Time & Mobilitas 1-Tangan (Offline-Aware)
- **G1. Notifikasi In-App Real-Time (`onSnapshot`)** — `[MUST]`
  - Lonceng notifikasi + *badge* belum dibaca + suara alert ringan saat aplikasi terbuka untuk pesanan online baru, update status, dan peringatan stok menipis (tanpa FCM Web Push).
- **G2. Navigasi 1-Tangan & Indikator Sinyal Offline** — `[MUST]`
  - **Bottom Navigation Bar** khusus layar Mobile (`< 768px`) untuk akses jempol satu tangan pada etalase pembeli dan dashboard staff, serta *sticky CTA bar* di halaman Kasir & Checkout.
  - **Offline-Aware Banner**: mendeteksi status `navigator.onLine` / error sinkronisasi Firestore dan menampilkan banner jelas ketika koneksi HP kurir atau kasir terputus.

---

## 5. Skema Database Firebase Firestore

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    ORDERS ||--|| RECEIPTS : generates
    PRODUCTS ||--o{ STOCK_LOGS : tracks
    ORDERS ||--o{ STOCK_LOGS : triggers
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : performs
    ORDERS ||--o{ SALES_SUMMARIES : aggregates

    USERS {
        string id PK
        string name
        string phone "format 628..."
        boolean phoneCompleted
        string email
        string authProvider "google | password"
        string role "owner | admin | karyawan | customer"
        boolean isActive
        timestamp createdAt
        timestamp updatedAt
    }

    PRODUCTS {
        string id PK "telur-ayam-negeri"
        string name
        string sku
        number stockInKg
        number crateWeightKg "default 10"
        number pricePerKg
        number pricePerCrate
        number latestCostPerKg
        number minStockThresholdKg
        boolean isAvailable
        timestamp updatedAt
    }

    ORDERS {
        string id PK
        string orderNumber UK
        string channel "kios_pos | online"
        string customerId FK
        string customerName
        string customerPhone
        array items "productId, name, unitType(kg|crate), qty, weightKg, unitPrice, costPerKgAtSale, subtotal"
        number totalWeightKg
        number subtotalAmount
        number totalCogs
        number deliveryFee
        number totalAmount
        string deliveryMethod "walk_in | pickup | delivery"
        object deliveryAddress "address, landmark, notes, recipientPhone"
        string paymentMethod "cash | transfer | qris_store | cod"
        string paymentStatus "pending | paid | voided"
        string orderStatus "confirmed | processing | ready | out_for_delivery | completed | cancelled"
        string cashierId FK
        string receiptId FK
        string voidReason
        string voidedBy
        timestamp createdAt
        timestamp updatedAt
    }

    RECEIPTS {
        string id PK
        string receiptNumber UK
        string orderId FK
        string customerId FK
        string accessToken
        string channel
        string customerName
        string customerPhone
        array itemsSnapshot
        number totalWeightKg
        number deliveryFee
        number totalAmount
        string paymentMethod
        string paymentStatus
        string issuedBy
        boolean sentToCustomer
        timestamp sentAt
        timestamp createdAt
    }

    STOCK_LOGS {
        string id PK
        string productId FK
        string productName
        string type "IN | OUT_SALE_KIOS | OUT_SALE_ONLINE | DAMAGED | ADJUSTMENT"
        string unitInput "kg | crate"
        number quantityInput
        number costPerKg
        number lossAmount
        number stockBeforeKg
        number changeKg
        number stockAfterKg
        string referenceOrderId
        string note
        string actorId FK
        string actorName
        timestamp createdAt
    }

    SALES_SUMMARIES {
        string id PK "daily_YYYY-MM-DD | monthly_YYYY-MM"
        string periodType "daily | monthly"
        string periodKey
        number totalRevenue
        number totalCogs
        number grossProfit
        number totalDamagedKg
        number totalDamageLoss
        number netProfitAfterDamage
        number totalOrders
        number totalKgSold
        number kiosRevenue
        number onlineRevenue
        map breakdownByPaymentMethod
        timestamp updatedAt
    }

    NOTIFICATIONS {
        string id PK
        string recipientId FK
        string recipientRole
        string type "new_order | order_status | low_stock"
        string title
        string message
        string referenceId
        boolean isRead
        timestamp createdAt
    }

    AUDIT_LOGS {
        string id PK
        string actorId FK
        string actorRole
        string action
        string targetCollection
        string targetId
        object beforeData
        object afterData
        string reason
        timestamp createdAt
    }

    SETTINGS {
        string id PK "store_config"
        string storeName
        string storeAddress
        string storeWhatsapp
        number defaultDeliveryFee
        number freeDeliveryMinKg
        boolean allowManualDeliveryFee
        string bankName
        string bankAccountNumber
        string bankAccountHolder
        string qrisImageUrl
        boolean bootstrapped
        timestamp updatedAt
    }
```

### Keamanan Firestore (Full Client SDK RBAC)
- **Firestore Security Rules (`firestore.rules`)**:
  - Hak akses baca dan tulis langsung dari Client SDK dikontrol berdasarkan dokumen `users/{request.auth.uid}` (`isActive == true` dan nilai `role`).
  - `karyawan` dibatasi: hanya dapat mengubah stok & `latestCostPerKg` (dilarang mengubah `pricePerKg`/`pricePerCrate`), hanya dapat memperbarui status pemenuhan/pembayaran pesanan (dilarang mengubah item/nominal atau melakukan `void`), dan dilarang menulis `ADJUSTMENT` stok.
  - `customer` hanya dapat membaca/membuat pesanan & profil miliknya sendiri tanpa hak eskalasi role.
  - `sales_summaries` dan `audit_logs` hanya dapat dibaca oleh `owner` dan `admin`; seluruh log (`stock_logs`, `audit_logs`) bersifat *append-only* (dilarang update/delete).

---

## 6. Tahapan Pengembangan (4 Tahap)

1. **Tahap 0 — Finalisasi Dokumen & Design System**: `PRD.md` v2.1, `DESIGN.md` (Diamond Egg Suppliers), `toko-telur-app.md`, `SETUP_FIREBASE.md`.
2. **Tahap 1 — Fondasi Next.js, Firebase Spark Client SDK, Logika Domain & Unit Tests**: Inisialisasi proyek, `firestore.rules`, `firestore.indexes.json`, `client.ts`, logika domain murni (`stock.ts`, `pricing.ts`, `phone.ts`) + Vitest unit tests, `/api/health`, dan beranda awal.
3. **Tahap 2 — Autentikasi Multi-Role, Mobilitas Dasar & Manajemen Stok Real-Time**: Pembersihan sisa kode usang (`T2.0`), Auth Context (`onAuthStateChanged` + `users/{uid}`), Login Pembeli (Google + Nama/No. HP), Login Staff, daftar user (`/dashboard/users`), **Bottom Nav 1-Tangan + Offline Banner**, dan manajemen stok real-time (`kg`/`peti`, restock + HPP, telur pecah/susut, ubah harga Owner/Admin).
4. **Tahap 3 — Menu Kasir Kios (POS), Pemesanan Online & Nota Digital (PDF + WA)**: POS dengan **Preset Cepat 1-Tap**, Etalase Pembeli + **Pesan Cepat via WA**, Checkout Online (**COD** & **Transfer Bank / QRIS Toko + Salin No. Rek + Kirim Bukti WA**), **Kartu Kurir Mobile-First** (Google Maps, 1-tap WA/Telepon, Selesai & Terima COD), Void khusus Admin/Owner, serta halaman nota bertoken (PDF standar + WA).
5. **Tahap 4 — Laporan Penjualan (Harian/Bulanan/Custom + CSV), Log Sensitif, Notifikasi In-App & Pengaturan Toko**: Dashboard laporan (Omzet, HPP, Laba Kotor, Susut Pecah, Laba Bersih) + **Export CSV** + tab **Log Sensitif**, lonceng notifikasi real-time (`onSnapshot` + suara alert), dan pengaturan toko & info rekening/QRIS.

---

## 7. Standar Git Workflow, Branching & Aturan Commit

Seluruh pengembangan fitur dan perbaikan pada proyek ini wajib mengikuti standar Git berikut agar riwayat perubahan rapi, mudah ditinjau, dan mudah dilacak per fitur maupun per file.

### 7.1 Aturan Branching
1. **Satu Branch per Fitur / Perbaikan:**
   - Setiap pengembangan fitur baru atau perbaikan wajib dikerjakan di branch terpisah dari `main` (tidak langsung commit fitur besar ke `main`).
   - Jika beberapa perubahan atau sub-fitur **masih berkaitan erat** dalam satu fitur/ruang lingkup yang sama, diperbolehkan tetap dikerjakan pada **branch yang sama**.
2. **Konvensi Penamaan Branch:**
   - **`feat/<nama-fitur>`** — digunakan untuk pengembangan fitur baru (contoh: `feat/auth-multi-role`, `feat/stok-realtime`, `feat/kasir-pos`, `feat/nota-pdf-wa`).
   - **`fix/<nama-perbaikan>`** — digunakan untuk perbaikan bug, koreksi perilaku fitur, atau penyesuaian atas fitur yang sudah ada (contoh: `fix/kalkulasi-ongkir`, `fix/firestore-rules-karyawan`, `fix/validasi-stok-peti`).
   - Gunakan huruf kecil (*lowercase*) dan tanda hubung (`-`) sebagai pemisah kata.

### 7.2 Aturan Commit Message (Wajib untuk Semua Commit)
Setiap commit wajib memiliki **Header** dan **Body** yang lengkap dengan pembagian tanggung jawab sebagai berikut:

1. **Header (Baris Pertama) — Hanya untuk Scope Branch/Fitur:**
   - Header hanya merangkum konteks pekerjaan pada level **branch/fitur/perbaikan** (misalnya `feat(<scope>): <ringkasan>` atau `fix(<scope>): <ringkasan>`).
   - **Jangan** membuat header per file atau menaruh daftar nama file di bagian header.
2. **Body — Wajib Lengkap per File (Tanpa Header per File):**
   - Seluruh rincian perubahan **per file** wajib ditulis lengkap di dalam **body** commit (cukup di body saja, tidak memakai header per file).
   - Cantumkan setiap file yang ditambah, diubah, atau dihapus beserta penjelasan ringkas namun jelas mengenai apa yang berubah dan tujuannya.
   - Pisahkan Header dan Body dengan 1 baris kosong.

### 7.3 Contoh Format Commit yang Benar

**Contoh pada branch `feat/stok-realtime`:**
```text
feat(stok): tambah halaman manajemen stok real-time dan catat telur pecah

- src/app/dashboard/stok/page.tsx: menambah tampilan stok real-time (kg dan ekuivalen peti 10 kg), form restock + HPP modal terakhir, dan form cepat catat telur pecah/susut.
- src/lib/firebase/stock-service.ts: menambah fungsi Firestore runTransaction untuk restock (IN) dan catat susut (DAMAGED) secara atomik serta mencatat stock_logs.
- src/types/api.ts: menambah skema validasi Zod untuk input restock dan input telur pecah/susut.
```

**Contoh pada branch `fix/kalkulasi-ongkir`:**
```text
fix(pesanan): perbaiki perhitungan gratis ongkir untuk pesanan peti

- src/lib/domain/pricing.ts: memperbaiki pengecekan freeDeliveryMinKg agar menggunakan totalWeightKg hasil konversi peti (1 peti = 10 kg), bukan jumlah qty mentah.
- src/lib/domain/__tests__/pricing.test.ts: menambah unit test skenario gratis ongkir untuk pembelian 3 peti (30 kg).
```
