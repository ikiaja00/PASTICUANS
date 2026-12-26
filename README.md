# Cuanterus — SaaS Dashboard Pengelolaan WhatsApp, Referral & Penarikan Dana

**Cuanterus** adalah platform aplikasi web SaaS full-stack modern untuk pengelolaan akun **WhatsApp Business Platform**, program **referral bertingkat** berbasis transaksi nyata, **buku besar saldo (transaction ledger)** anti-penarikan ganda, dan **panel administrasi** terpusat.

---

## Fitur Utama

1. **Dashboard Real-Time**:
   - Welcome banner personal, 4 indikator utama (`Aktif`, `Offline`, `Blast`, `Earning`) dengan grafik mini sparkline, kartu `TOTAL BALANCE` dalam format Rupiah, `Quick Link`, grafik aktivitas pesan 12 hari, serta kartu `Informasi Akun` dengan penyamaran privasi.
2. **Pengelolaan WhatsApp Patuh Kebijakan**:
   - Tambah/hapus perangkat WhatsApp, ubah status koneksi (`Aktif` / `Offline`), detail akun WABA, pencarian instan, filter status, dan paginasi.
   - Pengiriman pesan template resmi berbasis **persetujuan penerima (opt-in)** dengan batas kuota harian.
   - Berjalan otomatis pada **Mode Demo** berlabel jelas apabila `WHATSAPP_CLOUD_API_TOKEN` belum dikonfigurasi di server.
3. **Sistem Referral Bertingkat Valid**:
   - Kode referral & tautan undangan siap salin (`Copy`).
   - Mendukung komisi 2 level (Level 1 & Level 2) yang dikonfigurasi Admin dan dihitung **100% dari transaksi valid** pada buku besar.
4. **Withdraw & Transaction Ledger**:
   - Kartu progress menuju minimum withdraw beserta persentase & kalkulasi kekurangan saldo.
   - Validasi saldo, minimum withdraw, kunci baris database (`SELECT ... FOR UPDATE`) untuk mencegah penarikan ganda, penyamaran nomor rekening pada riwayat, serta status lengkap (`Pending`, `Diproses`, `Disetujui`, `Ditolak` dengan refund otomatis ke buku besar).
5. **Profil Pengguna**:
   - Progress bar kelengkapan profil dinamis, username terkunci permanen, pengelolaan rekening bank, dan fitur ubah password terverifikasi.
6. **Admin Panel Terproteksi**:
   - Statistik global, persetujuan withdraw, manajemen pengguna, manajemen perangkat WhatsApp, monitoring buku besar transaksi, manajemen referral, pengaturan sistem/komisi/minimum withdraw, dan log aktivitas admin.

---

## Struktur Folder

```text
├── src/
│   ├── app/
│   │   ├── api/                 # Backend Route Handlers (Auth, Dashboard, WA, Referral, Withdraw, Profile, Admin)
│   │   ├── admin/page.tsx       # Halaman Panel Administrator
│   │   ├── login/page.tsx       # Halaman Login + Quick Switcher Pengujian
│   │   ├── register/page.tsx    # Halaman Registrasi + Dukungan Kode Referral (?ref=...)
│   │   ├── profil/page.tsx      # Halaman Kelengkapan & Edit Profil
│   │   ├── referral/page.tsx    # Halaman Referral & Riwayat Komisi
│   │   ├── whatsapp/page.tsx    # Halaman Pengelolaan WhatsApp & Opt-In Template
│   │   ├── withdraw/page.tsx    # Halaman Withdraw & Buku Besar Saldo
│   │   ├── globals.css          # Sistem Desain Emerald & Mint SaaS
│   │   ├── layout.tsx           # Root Layout + Font Plus Jakarta Sans
│   │   └── page.tsx             # Halaman Utama Dashboard
│   ├── components/
│   │   ├── AppShell.tsx         # Navigasi Desktop Sidebar & Mobile Fixed Bottom Bar (5 Menu)
│   │   ├── AuthContext.tsx      # Provider Sesi Pengguna
│   │   ├── ConfirmModal.tsx     # Modal Konfirmasi Reusable
│   │   └── ToastProvider.tsx    # Sistem Notifikasi Toast
│   ├── db/
│   │   ├── index.ts             # Koneksi PostgreSQL Pool + Drizzle ORM
│   │   └── schema.ts            # Definisi 10 Tabel Ber-UUID Primary Key
│   └── lib/
│       ├── auth.ts              # Hashing Scrypt, Cookie Sesi Bertanda Tangan HMAC, Guard Admin
│       ├── format.ts            # Utilitas Format Rupiah, Tanggal, & Masking Privasi
│       ├── ledger.ts            # Mesin Buku Besar Atomik, Komisi Referral, & Lock Withdraw
│       └── seed.ts              # Seeder Data Awal Idempoten
├── supabase/
│   └── schema.sql               # DDL PostgreSQL/Supabase Lengkap + Row Level Security (RLS)
├── .env.example                 # Contoh Konfigurasi Environment Variable
└── drizzle.config.json          # Konfigurasi Drizzle Kit
```

---

## Panduan Instalasi & Menjalankan di VS Code

1. **Buka Folder Proyek di VS Code**:
   - Buka VS Code → `File` → `Open Folder...` → pilih direktori proyek `Cuanterus`.
   - Buka terminal terintegrasi (`Ctrl + ~`).

2. **Konfigurasi Environment Variable**:
   - Salin `.env.example` menjadi `.env`:
     ```bash
     cp .env.example .env
     ```
   - Sesuaikan `DATABASE_URL` dengan koneksi PostgreSQL lokal atau URI koneksi Supabase PostgreSQL Anda, serta isi `AUTH_SECRET`.

3. **Instalasi Dependensi & Migrasi Skema Database**:
   ```bash
   npm install
   npx drizzle-kit push
   ```
   *(Atau jalankan file `supabase/schema.sql` pada SQL Editor Supabase untuk mengaktifkan tabel beserta kebijakan RLS).*

4. **Menjalankan Server Pengembangan**:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` pada browser. Data awal akan diinisialisasi otomatis saat pertama kali diakses.

---

## Akun Pengujian Bawaan


---

## Panduan Deployment (Vercel / Railway / VPS + Supabase PostgreSQL)

1. Buat database PostgreSQL pada **Supabase** dan jalankan skrip `supabase/schema.sql` pada menu **SQL Editor**.
2. Hubungkan repositori Git proyek ke **Vercel** atau platform pilihan Anda.
3. Tambahkan Environment Variables pada pengaturan proyek hosting:
   - `DATABASE_URL`: Connection string PostgreSQL Supabase (Transaction/Session Pooler).
   - `AUTH_SECRET`: String acak minimal 32 karakter.
   - `WHATSAPP_CLOUD_API_TOKEN` *(Opsional)*: Token resmi Meta WhatsApp Cloud API (hanya diakses di backend server, tidak pernah dikirim ke browser).
4. Jalankan perintah build `npm run build` dan aplikasi siap diakses secara publik dengan HTTPS.
