# Product Requirements Document (PRD)
# Website Penjualan Telur & Manajemen Toko Real-Time

| Informasi | Detail |
| :--- | :--- |
| **Nama Proyek** | Website Penjualan Telur ("Project Toko") |
| **Versi Dokumen** | 2.0 (Final Teruji — Seluruh Keputusan Uji Konsep Terkunci) |
| **Tanggal** | 23 Desember 2026 |
| **Status** | Final / Siap Eksekusi Bertahap (Tahap 0–5) |
| **Tech Stack Utama** | Next.js (App Router + TypeScript + Tailwind CSS v4), Firebase Spark (Gratis: Auth, Firestore, FCM), Midtrans Snap Sandbox (Tahap 5 / Akhir) |
| **Target Hosting** | Vercel (Free) + Firebase Spark (Gratis — Tanpa Kartu Kredit & Tanpa Cloud Functions Berbayar) |
| **Target Perangkat** | Responsive Web — Mobile, Tablet, dan Desktop |

---

## 1. Ringkasan Eksekutif & Latar Belakang

### 1.1 Pernyataan Masalah (Problem Statement)
Penjualan telur di kios maupun pemesanan jarak jauh secara konvensional sering mengalami kendala pencatatan manual yang rawan selisih stok antara penjualan eceran (kg) dan grosir (peti), tidak tercatatnya kerugian akibat telur pecah/susut serta naik-turunnya harga modal dari peternak, kesulitan merekap omzet harian/bulanan/tahunan, keterlambatan informasi pesanan antar ke karyawan, serta pembuatan dan pengiriman nota kepada pembeli yang memakan waktu.

### 1.2 Tujuan Produk (Goals)
Membangun aplikasi web responsif berbasis **Next.js**, **Firebase Spark**, dan **Midtrans** dengan biaya operasional awal **100% gratis** yang mampu:
1. Mengelola **stok telur real-time** untuk 1 produk utama (**Telur Ayam Negeri**) berbasis satuan dasar **kilogram (`stockInKg`)** dengan konversi otomatis **1 peti = 10 kg**, agar stok kios dan online selalu sinkron tanpa *overselling*.
2. Memudahkan pembeli memesan online melalui **Login Google 1-klik** (gratis di Firebase Spark) diikuti **wajib melengkapi Nama & No. HP** saat pertama masuk, dengan opsi **Ambil di Kios** maupun **Antar ke Alamat** (ongkir fleksibel).
3. Menyediakan **Menu Kasir Kios (POS)** bagi Karyawan/Admin/Owner untuk melayani penjualan langsung di kios (**Lunas**: Tunai, Transfer, QRIS toko, tanpa kasbon), baik per **kg** (desimal mulai `0,5 kg`) maupun per **peti (10 kg)**.
4. Mencatat **Harga Modal Terakhir (`latestCostPerKg`)** saat stok masuk dan menyediakan menu cepat **"Catat Telur Pecah/Susut (kg)"** agar Owner dapat melihat **Omzet, Estimasi Laba Kotor, Kerugian Susut, dan Laba Bersih setelah Susut** pada laporan **Harian, Bulanan, dan Tahunan**.
5. Menghasilkan **nota/struk digital** standar yang dapat diunduh sebagai **PDF** dan **dikirim langsung ke WhatsApp pelanggan (`wa.me`)**.
6. Menerapkan kontrol internal ketat berbasis **Role (Owner, Admin, Karyawan, Pembeli)** serta mencatat seluruh aksi sensitif ke **Audit Log**.
7. Mengirimkan **notifikasi real-time** berbasis Firebase (In-App + FCM Web Push).
8. Mengaktifkan **pembayaran online via Midtrans Snap Sandbox** pada **Tahap 5 (Tahap Akhir)** dengan mekanisme **Soft Reserve 30 menit** tanpa Cloud Functions berbayar.

### 1.3 Metrik Keberhasilan (Success Metrics)
- **Biaya Infrastruktur Awal Rp 0**: Berjalan utuh di **Vercel Free** + **Firebase Spark** tanpa kartu kredit, tanpa biaya SMS, dan tanpa Cloud Functions berbayar.
- **Akurasi Stok Real-Time**: 100% sinkronisasi stok antar perangkat (< 2 detik tanpa refresh) dengan konversi presisi `1 peti = 10 kg` dan 0 kasus stok minus.
- **Kecepatan Transaksi Kasir**: Karyawan dapat menyelesaikan transaksi kios (input kg/peti → hitung kembalian → simpan → unduh PDF / kirim WA) dalam ≤ 20 detik di Tablet/HP/Desktop.
- **Integritas Laporan Owner**: 100% transaksi lunas kios dan online serta kerugian telur pecah otomatis terefleksi pada laporan Harian, Bulanan, dan Tahunan.
- **Responsivitas Multi-Device**: Semua halaman bebas *horizontal scroll* di Mobile (≥ 360px), Tablet (768px–1024px), dan Desktop (≥ 1280px) dengan *touch target* minimal `44×44px`.

---

## 2. Target Pengguna & Matriks Hak Akses (RBAC & Kontrol Internal Ketat)

### 2.1 Persona Pengguna
1. **Owner (Pemilik Toko)**
   - Memantau omzet, estimasi laba kotor, kerugian susut telur pecah, dan laba bersih harian/bulanan/tahunan; mengaudit mutasi stok & aktivitas staff; mengontrol penuh seluruh akun dan pengaturan toko.
2. **Admin**
   - Mengelola harga jual (`pricePerKg` & `pricePerCrate`), aturan ongkir, stok masuk (+ harga modal), penyesuaian stok, void/pembatalan pesanan dengan alasan wajib, akun karyawan/pelanggan, serta meninjau & mengekspor laporan.
3. **Karyawan**
   - Menjalankan **Menu Kasir Kios** (jual per kg / per peti), menerima notifikasi pesanan online & pengantaran, memproses pesanan, memperbarui status pengiriman, menyesuaikan ongkir manual bila diizinkan, mengirim nota (PDF/WA), mencatat stok masuk & telur pecah/susut.
   - **Kontrol Internal Ketat**: Karyawan **tidak dapat** mengedit atau menghapus transaksi yang sudah selesai, **tidak dapat** mengubah harga jual produk, dan **tidak dapat** melakukan *Void/Pembatalan* transaksi (hanya Admin/Owner yang berhak melakukan Void dengan alasan wajib tercatat di `audit_logs`).
4. **Pembeli (Customer)**
   - Masuk dengan **Login Google 1-klik** lalu melengkapi **Nama & No. HP**, memantau stok real-time, memesan telur (kg atau peti) untuk diambil di kios atau diantar ke alamat, memantau status pesanan, serta mengunduh nota PDF dari riwayatnya.

### 2.2 Matriks Hak Akses (Role-Based Access Control)

| Modul / Fitur | Owner | Admin | Karyawan | Pembeli |
| :--- | :---: | :---: | :---: | :---: |
| Katalog Telur Ayam Negeri & Stok Real-Time (Kg & Peti) | ✅ | ✅ | ✅ | ✅ |
| Pemesanan Online (Kg/Peti — Ambil di Kios / Antar Alamat) | ✅ | ✅ | ❌ | ✅ |
| Menu Kasir Kios (POS Offline — Lunas Tunai/Transfer/QRIS) | ✅ | ✅ | ✅ | ❌ |
| Lihat Riwayat Pesanan Sendiri & Unduh Nota PDF | ✅ | ✅ | ❌ | ✅ |
| Lihat Semua Pesanan & Antrean Pengantaran | ✅ | ✅ | ✅ | ❌ |
| Update Status Pesanan / Pengiriman | ✅ | ✅ | ✅ | ❌ |
| Penyesuaian Ongkir Manual (Sebelum Lunas/Kirim) | ✅ | ✅ | ✅ (Tercatat Audit Log) | ❌ |
| Void / Batalkan Transaksi Selesai atau Pesanan Aktif | ✅ | ✅ | ❌ (Terkunci Ketat) | ❌ |
| Kirim Nota ke WhatsApp Pelanggan & Unduh/Cetak PDF | ✅ | ✅ | ✅ | ⬇️ (Unduh milik sendiri) |
| Ubah Harga Jual (`pricePerKg` & `pricePerCrate`) & Threshold | ✅ | ✅ | ❌ (Terkunci Ketat) | ❌ |
| Input Stok Masuk (+ Harga Modal Terakhir) | ✅ | ✅ | ✅ | ❌ |
| Menu Cepat "Catat Telur Pecah/Susut (kg)" | ✅ | ✅ | ✅ | ❌ |
| Lihat Riwayat Mutasi Stok (`stock_logs`) | ✅ | ✅ | 👁️ (Lihat daftar) | ❌ |
| Laporan Penjualan Harian (Omzet & Berat) | ✅ | ✅ | 👁️ (Ringkasan Shift, tanpa HPP/Laba) | ❌ |
| Laporan Harian, Bulanan & Tahunan (+ HPP, Laba, Susut) + Export | ✅ | ✅ | ❌ | ❌ |
| Lihat Audit Log (`audit_logs`) | ✅ | ✅ | ❌ | ❌ |
| Manajemen User (Owner/Admin/Karyawan/Customer) | ✅ (Semua Role) | ⚠️ (Karyawan & Customer) | ❌ | ❌ |
| Konfigurasi Toko, Ongkir & Midtrans Sandbox (Tahap 5) | ✅ | ⚠️ (Terbatas) | ❌ | ❌ |

---

## 3. Alur Pengguna Utama (User Flows)

### 3.1 Alur Pemesanan Online Pembeli (Google Auth + Nama/No. HP + COD / Midtrans)

```mermaid
flowchart TD
    A[Pembeli Buka Website] --> B[Lihat Harga & Stok Real-Time Telur Ayam Negeri]
    B --> C{Sudah Login Google & Lengkapi Nama/HP?}
    C -- Belum --> D[Klik Masuk dengan Google - 1 Klik]
    D --> E{Nama & No. HP Sudah Ada?}
    E -- Belum --> F[Isi Nama & No. HP -> Normalisasi 628...]
    F --> G[Simpan Profil Customer di Firestore]
    E -- Sudah --> H[Pilih Satuan Kg >= 0.5 kg atau Peti 10 kg & Jumlah]
    C -- Sudah --> H
    G --> H
    H --> I[Pilih Ambil di Kios atau Antar ke Alamat]
    I --> J[Hitung Ongkir Otomatis Flat / Gratis Min Kg]
    J --> K{Tahap Pembayaran}
    K -- Tahap 1-4: COD --> L[Firestore Transaction: Potong Stok Langsung + Buat Order + Nota + Notif Staff]
    K -- Tahap 5: Midtrans Sandbox --> M[Soft Reserve Stok 30 Menit + Snap Token Midtrans]
    M --> N[Webhook SHA-512 Settlement -> Potong Stok Permanen + Update Laporan + Notif]
    L --> O[Halaman Nota Digital PDF + Kirim Pesan WA]
    N --> O
```

### 3.2 Alur Menu Kasir Kios (POS Offline)

```mermaid
flowchart LR
    A[Staff Buka Menu Kasir] --> B[Pilih Satuan: Kg desimal >= 0.5 kg atau Peti 10 kg]
    B --> C[Input Jumlah & Opsional Nama/No. HP Pelanggan]
    C --> D[Pilih Metode Bayar Lunas: Tunai / Transfer / QRIS Toko]
    D --> E[Firestore Transaction: Cek Stok -> Potong stockInKg -> Catat stock_logs -> Buat Order & Nota -> Update sales_summaries]
    E --> F[Unduh/Cetak Nota PDF Standar & Kirim Pesan WA ke Pelanggan]
```

---

## 4. Spesifikasi Fitur Fungsional (MoSCoW)

### Modul A: Autentikasi & Manajemen User (100% Gratis di Firebase Spark)
- **A1. Login Pembeli (Google 1-Klik + Wajib Nama & No. HP)** — `[MUST]`
  - Pembeli masuk dengan **Google Sign-In (Firebase Auth)**.
  - Saat pertama kali login (atau jika kolom `phone` belum terisi), pembeli wajib melengkapi **Nama Lengkap** dan **No. HP Indonesia** (`08xx` / `+628xx`), yang dinormalisasi menjadi format `628...` dan disimpan di koleksi `users` (`role: customer`).
  - Sesi login dipertahankan melalui **HTTP-Only Session Cookie** agar aman dan cepat di perangkat mobile.
- **A2. Login Staff (Owner, Admin, Karyawan)** — `[MUST]`
  - Login aman menggunakan Email & Password via Firebase Auth di `/staff/login`, tervalidasi oleh session cookie dan custom claims / dokumen `users`.
- **A3. Manajemen Akun & Role** — `[MUST]`
  - Owner dapat menambah, mengedit, mengaktifkan/menonaktifkan, dan mengatur role Admin & Karyawan.
  - Admin dapat mengelola Karyawan dan melihat daftar Pembeli beserta riwayat transaksinya.

### Modul B: Katalog Tunggal & Manajemen Stok Real-Time (`kg` & `peti 10 kg`)
- **B1. Fokus 1 Produk Utama (`Telur Ayam Negeri`) dengan Harga Terpisah** — `[MUST]`
  - Dokumen utama `products/telur-ayam-negeri` (skema tetap mendukung penambahan produk baru jika diperlukan di masa depan).
  - Stok disimpan dalam satuan dasar **kilogram (`stockInKg`)**; konversi baku **1 peti = 10 kg** (`crateWeightKg = 10`).
  - **Harga Terpisah**: Admin/Owner mengatur `pricePerKg` (eceran) dan `pricePerCrate` (grosir per 10 kg) secara terpisah.
  - **Ketersediaan Satuan**: Keduanya (**Kasir Kios** dan **Pemesanan Online**) mendukung pembelian **per kg** (bebas desimal mulai **`0,5 kg`**) maupun **per peti (`10 kg`)**.
  - Tampilan stok real-time menampilkan kg dan ekuivalen peti, contoh: **`125,5 kg (12 peti + 5,5 kg)`**.
- **B2. Sinkronisasi Real-Time & Anti-Overselling** — `[MUST]`
  - Pembacaan stok menggunakan listener Firestore `onSnapshot`.
  - Seluruh pengurangan stok berjalan di dalam **Firestore Transaction** (`stockInKg >= requiredKg`), menjamin stok tidak pernah minus akibat dua transaksi bersamaan.
  - Jika stok tersedia `< 10 kg`, tombol beli **per peti** otomatis nonaktif sementara beli **per kg** tetap aktif selama `stockInKg >= 0.5`.
  - Saat `availableKg <= minStockThresholdKg`, status **"Stok Menipis"** aktif dan memicu notifikasi ke Owner/Admin/Karyawan.
- **B3. Input Stok Masuk (+ Harga Modal Terakhir) & Menu Cepat Telur Pecah/Susut** — `[MUST]`
  - **Stok Masuk**: Staff menginput tambahan stok dalam **kg** atau **peti (10 kg)** beserta **Harga Modal/kg (`costPerKg`)** dari supplier. Sistem memperbarui `latestCostPerKg` (metode *Latest Purchase Price*) dan mencatat mutasi `IN` di `stock_logs`.
  - **Catat Telur Pecah/Susut (kg)**: Menu cepat untuk memotong stok telur pecah/rusak (`type: DAMAGED`), otomatis menghitung nilai kerugian `lossAmount = damagedKg × latestCostPerKg`, mencatat di `stock_logs`, dan mengakumulasikannya ke `sales_summaries` (`totalDamagedKg`, `totalDamageLoss`) agar langsung terlihat di laporan Owner.

### Modul C: Menu Kasir Kios (POS Offline)
- **C1. Kasir Cepat Kios** — `[MUST]`
  - Dioptimalkan untuk **Tablet** (split-view), **Mobile**, dan **Desktop** (`/dashboard/kasir`).
  - Mendukung pemilihan satuan **Kg** (tombol cepat `0,5`, `1`, `2`, `5` kg + input desimal bebas `>= 0,5 kg`) dan **Peti (10 kg)**.
  - Metode pembayaran **Lunas** di tempat: **Tunai** (dengan kalkulator uang diterima & kembalian), **Transfer Bank**, atau **QRIS Toko**. (Tanpa fitur kasbon/tempo).
  - Transaksi langsung memotong stok atomik, mencatat `costPerKgAtSale`, menerbitkan nota digital, dan memperbarui rekap penjualan.

### Modul D: Pemesanan Online, Antar Alamat, & Pengelolaan Pesanan
- **D1. Pemesanan Online & Ongkir Fleksibel** — `[MUST]`
  - Opsi pemenuhan:
    1. **Ambil di Kios**: ongkir `Rp 0`.
    2. **Antar ke Alamat**: wajib isi alamat lengkap, patokan, catatan kurir, dan nomor HP penerima.
  - Aturan ongkir fleksibel dari `settings/store_config`:
    - Tarif flat default (`defaultDeliveryFee`), **Gratis Ongkir** otomatis jika `totalWeightKg >= freeDeliveryMinKg` (jika diaktifkan), dan opsi **penyesuaian ongkir manual** oleh Admin/Karyawan pada detail pesanan (tercatat di `audit_logs`).
- **D2. Alur Bayar COD (Tahap 1–4) & Status Pengantaran** — `[MUST]`
  - Pada Tahap 1–4, pesanan online menggunakan metode **COD (Bayar di Tempat saat ambil/antar)** dengan pemotongan stok atomik langsung saat pesanan dibuat.
  - Status pesanan: `Menunggu Konfirmasi/Bayar` → `Diproses` → `Siap Diambil` / `Sedang Diantar` → `Selesai` (ketika berubah ke `Selesai`, `paymentStatus` COD menjadi `paid` dan omzet + HPP/laba otomatis tercatat di `sales_summaries`).
- **D3. Void / Pembatalan Transaksi (Khusus Admin & Owner)** — `[MUST]`
  - Hanya **Owner** dan **Admin** yang dapat membatalkan (*Void*) pesanan aktif atau transaksi selesai dengan **alasan wajib**.
  - Sistem mengembalikan stok ke `stockInKg` secara atomik (`ADJUSTMENT`), mengoreksi angka `sales_summaries` (jika sebelumnya sudah `paid`), dan mencatat detailnya di `audit_logs`.

### Modul E: Nota Digital (PDF Standar & Pesan WhatsApp)
- **E1. Halaman Nota Bertoken & Unduh PDF Standar** — `[MUST]`
  - Setiap transaksi menghasilkan dokumen `receipts` (`INV-YYYYMMDD-XXXX`) dengan `accessToken` unik.
  - Dapat diakses di `/nota/[receiptId]?token=...` tanpa perlu login ulang bagi penerima link, dengan tombol **Unduh Nota PDF** (format dokumen/invoice standar rapi, tanpa format thermal) dan **Cetak**.
- **E2. Kirim Pesan WhatsApp (`wa.me`)** — `[MUST]`
  - Tombol **"Kirim via WhatsApp"** langsung membuka `https://wa.me/628...` berisi pesan terformat rapi (nama toko, nomor nota, rincian kg/peti, ongkir, total bayar, status, dan tautan nota digital) serta menandai status `sentToCustomer = true` di database.

### Modul F: Pencatatan & Laporan Penjualan (Harian, Bulanan, Tahunan)
- **F1. Laporan Omzet, HPP, Laba Kotor, Susut Pecah, & Laba Bersih** — `[MUST]`
  - Membaca dokumen agregasi `sales_summaries` (`daily_YYYY-MM-DD`, `monthly_YYYY-MM`, `yearly_YYYY`):
    - **Omzet Total** beserta pecahan **Kasir Kios** vs **Online**.
    - **Total Berat Terjual** (kg & ekuivalen peti).
    - **Estimasi HPP (`totalCogs`)** & **Estimasi Laba Kotor (`grossProfit`)** berdasarkan snapshot `costPerKgAtSale`.
    - **Kerugian Telur Pecah/Susut (`totalDamageLoss`)** & **Estimasi Laba Bersih Setelah Susut (`netProfitAfterDamage`)**.
  - Karyawan hanya melihat ringkasan operasional shift harian tanpa akses ke data HPP/laba maupun laporan bulanan/tahunan.
- **F2. Export Laporan** — `[SHOULD]`
  - Owner & Admin dapat mengekspor laporan Harian/Bulanan/Tahunan ke **CSV** atau **PDF**.

### Modul G: Notifikasi Firebase & Catatan Riwayat
- **G1. Notifikasi Real-Time In-App & Web Push (FCM)** — `[MUST]`
  - Lonceng notifikasi + *badge* belum dibaca (`onSnapshot` koleksi `notifications`) serta dukungan Web Push FCM (`firebase-messaging-sw.js`) untuk pesanan baru, update status, dan peringatan stok menipis.
- **G2. Riwayat & Audit Log** — `[MUST]`
  - Riwayat transaksi & nota bagi pembeli; riwayat mutasi stok (`stock_logs`) dan audit aksi sensitif (`audit_logs`) bagi Owner & Admin.

### Modul H: Integrasi Midtrans Sandbox & Soft Reserve 30 Menit *(Tahap 5 — Akhir)*
- **H1. Panduan Setup & Konfigurasi Midtrans Sandbox** — `[MUST - TAHAP 5]`
  - Mengaktifkan `MIDTRANS_SERVER_KEY`, `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false`.
- **H2. Checkout Midtrans Snap + Soft Reserve 30 Menit Tanpa Cloud Functions** — `[MUST - TAHAP 5]`
  - Menggunakan field `reservedStockKg` dan koleksi `stock_reservations` (`expiresAt = createdAt + 30 menit`).
  - Pelepasan reservasi kedaluwarsa dilakukan secara **lazy-release atomik** sebelum validasi stok/checkout di server (plus endpoint cron opsional gratis di Vercel), sehingga **tidak membutuhkan Firebase Blaze / Cloud Functions**.
  - Webhook `/api/payments/midtrans/webhook` memverifikasi `SHA-512(order_id + status_code + gross_amount + server_key)` secara *idempotent*.

---

## 5. Skema Database Firebase Firestore

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    ORDERS ||--|| RECEIPTS : generates
    PRODUCTS ||--o{ STOCK_LOGS : tracks
    PRODUCTS ||--o{ STOCK_RESERVATIONS : reserves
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
        array fcmTokens
        timestamp createdAt
        timestamp updatedAt
    }

    PRODUCTS {
        string id PK "telur-ayam-negeri"
        string name
        string sku
        number stockInKg
        number reservedStockKg "default 0"
        number crateWeightKg "default 10"
        number pricePerKg
        number pricePerCrate
        number latestCostPerKg
        number minStockThresholdKg
        boolean isAvailable
        timestamp updatedAt
    }

    STOCK_RESERVATIONS {
        string id PK
        string orderId FK
        string productId FK
        number weightKg
        string status "active | converted | released"
        timestamp expiresAt
        timestamp createdAt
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
        string paymentMethod "cash | transfer | qris_store | cod | midtrans"
        string paymentStatus "pending | paid | failed | expired | voided"
        string orderStatus "waiting_payment | confirmed | processing | ready | out_for_delivery | completed | cancelled"
        object midtrans "snapToken, transactionId, paymentType, settledAt"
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
        string id PK "daily_YYYY-MM-DD | monthly_YYYY-MM | yearly_YYYY"
        string periodType "daily | monthly | yearly"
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
        string type "new_order | payment_success | order_status | low_stock"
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
        boolean bootstrapped
        timestamp updatedAt
    }
```

### Keamanan Firestore & Backend
- **Firestore Security Rules (`firestore.rules`)**:
  - Seluruh penulisan dokumen sensitif (`allow write: if false` dari client) wajib melewati **Next.js API Route Handlers** menggunakan **Firebase Admin SDK** + verifikasi **HTTP-Only Session Cookie**.
  - Pembacaan `sales_summaries` dan `audit_logs` dikunci hanya untuk role `owner` dan `admin`.

---

## 6. Tahapan Pengembangan (5 Tahap)

1. **Tahap 0 — Finalisasi Dokumen & Design System**: `PRD.md` v2.0, `DESIGN.md`, `toko-telur-app.md`, `SETUP_FIREBASE.md`.
2. **Tahap 1 — Fondasi Next.js, Konfigurasi Firebase Spark, Logika Domain & Unit Tests**: Inisialisasi proyek, `firestore.rules`, `firestore.indexes.json`, Firebase Client/Admin SDK, logika domain murni (`stock.ts`, `pricing.ts`, `phone.ts`) + Vitest unit tests, `/api/health`, `/api/bootstrap`, dan UI shell dasar.
3. **Tahap 2 — Autentikasi Multi-Role & Manajemen Stok Real-Time**: Session cookie, `proxy.ts`, Login Pembeli (Google + Nama/No. HP), Login Staff, manajemen user, dan manajemen stok real-time (`kg`/`peti`, restock + HPP, telur pecah/susut, ubah harga + audit log).
4. **Tahap 3 — Menu Kasir Kios (POS), Pemesanan Online (COD + Antar), & Nota Digital (PDF + WA)**: POS Tablet/Mobile/Desktop, checkout online COD, antrean pesanan + ongkir manual + void Admin/Owner, serta halaman nota bertoken (unduh PDF standar + kirim WhatsApp).
5. **Tahap 4 — Laporan Harian/Bulanan/Tahunan, Notifikasi Firebase, & Audit Log**: Dashboard laporan (Omzet, HPP, Laba Kotor, Susut Pecah, Laba Bersih) + export CSV/PDF, lonceng notifikasi real-time + FCM Web Push, audit log, dan pengaturan toko.
6. **Tahap 5 (Tahap Akhir) — Panduan Setup Midtrans Sandbox & Menu Pembayaran Online**: Panduan setup Midtrans Sandbox, Soft Reserve 30 menit (lazy-release), Midtrans Snap Create API, dan Webhook SHA-512 idempotent.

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
