# Panduan Setup Firebase Spark (100% Gratis — Full Client SDK) — Project Toko

Ikuti panduan ini langkah demi langkah untuk menyiapkan database, autentikasi, akun Owner/Admin, dan data awal di Firebase pada paket **Spark (Gratis, tanpa kartu kredit, tanpa Service Account)**.

---

## Langkah 1: Buat Proyek Firebase (Tetap di Spark Plan)
1. Buka [Firebase Console](https://console.firebase.google.com/) dan login menggunakan akun Google Anda.
2. Klik **Create a project** (atau **Add project**).
3. Beri nama proyek, lalu klik **Continue** → **Create project**.
4. Pastikan di pojok kiri bawah console tertulis **Spark (No-cost)** — **jangan upgrade ke Blaze**.

---

## Langkah 2: Aktifkan Authentication (Email/Password & Google)
1. Di menu kiri Firebase Console, buka **Build → Authentication**, lalu klik **Get started**.
2. Pada tab **Sign-in method**:
   - Aktifkan **Email/Password** (Enable → Save). *(Dipakai untuk login Owner, Admin, dan Karyawan).*
   - Aktifkan **Google** (Enable → pilih Project support email Anda → Save). *(Dipakai untuk login 1-klik Pembeli).*
3. Buka tab **Settings → Authorized domains** (di dalam menu Authentication):
   - Pastikan `localhost` sudah terdaftar.
   - Nanti setelah deploy ke Vercel, tambahkan domain `.vercel.app` atau domain toko Anda di sini.

---

## Langkah 3: Buat Cloud Firestore Database & Terapkan Rules
1. Di menu kiri, buka **Build → Firestore Database**, lalu klik **Create database**.
2. Pilih lokasi terdekat dengan Indonesia: **`asia-southeast2 (Jakarta)`**, lalu klik **Next**.
3. Pilih **Start in production mode**, lalu klik **Create**.
4. Buka tab **Rules** di Firestore:
   - Salin seluruh isi file `firestore.rules` dari root proyek ini ke editor Rules di Firebase Console, lalu klik **Publish**.
   - Rules ini mengatur hak akses langsung per role (`owner`, `admin`, `karyawan`, `customer`) untuk mode Full Client SDK.
5. *(Opsional)* Deploy atau buat composite index sesuai `firestore.indexes.json` saat query membutuhkan.

---

## Langkah 4: Daftarkan Web App & Isi `.env`
1. Klik ikon **Gear (Project settings)** di sebelah **Project Overview** → tab **General**.
2. Gulir ke bagian **Your apps**, klik ikon **Web (`</>`)** dan daftarkan aplikasi web Anda.
3. Salin nilai dari `firebaseConfig` ke file `.env` (atau `.env.local`) di root proyek:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY="..."
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="..."
   NEXT_PUBLIC_FIREBASE_PROJECT_ID="..."
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="..."
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="..."
   NEXT_PUBLIC_FIREBASE_APP_ID="..."
   ```

---

## Langkah 5: Inject Akun Owner / Admin / Karyawan & Data Awal ke Firebase

Anda dapat menginjeksi ketiga akun pengelola (**Owner**, **Admin**, **Karyawan**) beserta produk dan pengaturan toko secara langsung menggunakan skrip **`pnpm seed:staff`** (`scripts/seed-firebase-staff.mjs`).

### Cara Cepat (Otomatis 1 Perintah via Service Account — Tetap Gratis di Spark Plan)
1. Buka Firebase Console → ikon **Gear (Project settings)** → tab **Service accounts** → klik **Generate new private key**.
2. Simpan file JSON tersebut di root proyek dengan nama `serviceAccountKey.json` *(sudah diabaikan di `.gitignore`, tidak akan ter-commit)*.
3. Jalankan perintah berikut di PowerShell (ganti kata sandi sesuai pilihan Anda):
   ```powershell
   $env:SEED_OWNER_PASSWORD="PasswordOwnerAnda123!"
   $env:SEED_ADMIN_PASSWORD="PasswordAdminAnda123!"
   $env:SEED_KARYAWAN_PASSWORD="PasswordKaryawanAnda123!"
   pnpm seed:staff --with-initial-data
   ```
4. Skrip akan otomatis membuat/memperbarui 3 akun di **Firebase Authentication** + dokumen peran di **Firestore `users/{uid}`**:
   - **Owner**: `owner@diamondegg.id` (`role: "owner"`)
   - **Admin**: `admin@diamondegg.id` (`role: "admin"`)
   - **Karyawan**: `karyawan@diamondegg.id` (`role: "karyawan"`)
   - Serta membuat `products/telur-ayam-negeri` dan `settings/store_config` jika belum ada.
5. Setelah selesai, Anda dapat menghapus file `serviceAccountKey.json` dari lokal bila tidak lagi diperlukan.

### Cara Alternatif Tanpa Service Account (Client SDK via `.env`)
1. Pastikan variabel `NEXT_PUBLIC_FIREBASE_*` di `.env` sudah terisi.
2. Jalankan `pnpm seed:staff --with-initial-data` (setelah mengisi `SEED_*_PASSWORD`).
3. Skrip otomatis mendaftarkan ketiga akun ke **Firebase Authentication** dan menampilkan `UID` + JSON dokumen `users/{ownerUid}` untuk ditempel satu kali di Firestore Console.
4. Setelah dokumen `users/{ownerUid}` tersimpan di Firestore, jalankan ulang `pnpm seed:staff --with-initial-data` untuk menginjeksi dokumen **Admin**, **Karyawan**, **Produk**, dan **Pengaturan Toko** secara otomatis.

### Referensi Manual di Firebase Console (Jika Diperlukan)

#### A. Buat Akun Staff di Firebase Authentication
1. Buka **Build → Authentication → Users → Add user**.
2. Masukkan **Email** dan **Password** untuk akun Owner (atau Admin / Karyawan).
3. Setelah tersimpan, salin **User UID** akun tersebut.

#### B. Buat Dokumen Role di Firestore (`users/{User UID}`)
Buka **Build → Firestore Database → Data → Start collection**:
- **Collection ID:** `users`
- **Document ID:** tempel **User UID** dari Langkah A
- **Fields:**
  - `id` *(string)*: `<User UID>`
  - `name` *(string)*: `"Pemilik Diamond Egg"`
  - `phone` *(string)*: `"6281234567890"`
  - `phoneCompleted` *(boolean)*: `true`
  - `email` *(string)*: `"owner@diamondegg.id"` *(sesuai email di Auth)*
  - `authProvider` *(string)*: `"password"`
  - `role` *(string)*: `"owner"` *(isi `"owner"`, `"admin"`, atau `"karyawan"`)*
  - `isActive` *(boolean)*: `true`
  - `createdAt` *(string)*: `"2026-12-28T00:00:00.000Z"`
  - `updatedAt` *(string)*: `"2026-12-28T00:00:00.000Z"`

> Ulangi langkah A & B jika ingin menambah akun `admin` atau `karyawan` secara manual dari Console.

#### C. Buat Produk Utama (`products/telur-ayam-negeri`)
Buat collection **`products`** dengan Document ID **`telur-ayam-negeri`**:
- `id` *(string)*: `"telur-ayam-negeri"`
- `name` *(string)*: `"Telur Ayam Negeri"`
- `sku` *(string)*: `"TELUR-NEGERI-01"`
- `stockInKg` *(number)*: `100` *(sesuaikan stok awal Anda)*
- `crateWeightKg` *(number)*: `10`
- `pricePerKg` *(number)*: `28000`
- `pricePerCrate` *(number)*: `270000`
- `latestCostPerKg` *(number)*: `24500`
- `minStockThresholdKg` *(number)*: `20`
- `isAvailable` *(boolean)*: `true`
- `updatedAt` *(string)*: `"2026-12-28T00:00:00.000Z"`

#### D. Buat Konfigurasi Toko (`settings/store_config`)
Buat collection **`settings`** dengan Document ID **`store_config`**:
- `id` *(string)*: `"store_config"`
- `storeName` *(string)*: `"Diamond Egg Suppliers"`
- `storeAddress` *(string)*: `"Gg. III, Mulyoharjo, Kec. Pemalang, Kabupaten Pemalang, Jawa Tengah 52313"`
- `storeWhatsapp` *(string)*: `"6281234567890"`
- `defaultDeliveryFee` *(number)*: `10000`
- `freeDeliveryMinKg` *(number)*: `20`
- `allowManualDeliveryFee` *(boolean)*: `true`
- `bankName` *(string)*: `"BCA"` *(opsional, isi sesuai rekening toko)*
- `bankAccountNumber` *(string)*: `""`
- `bankAccountHolder` *(string)*: `"Diamond Egg Suppliers"`
- `qrisImageUrl` *(string)*: `""` *(opsional, path gambar QRIS statis di `public/images/...`)*
- `bootstrapped` *(boolean)*: `true`
- `updatedAt` *(string)*: `"2026-12-28T00:00:00.000Z"`
