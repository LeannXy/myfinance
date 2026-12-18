# Analisis Kebutuhan dan Rancangan Arsitektur

Status: rancangan tahap 1; baseline MVP dikonfirmasi pengguna.

## 1. Tujuan dan ruang lingkup

OTW (Optimalisasi Tunai & Wawasan) adalah aplikasi web responsif untuk mencatat dan memahami arus kas dalam Rupiah. Pengguna dapat mencatat pemasukan dan pengeluaran, mengelompokkan transaksi, lalu melihat ringkasan berdasarkan periode. Aplikasi harus menjaga kerahasiaan data finansial dan membatasi akses berdasarkan identitas serta peran.

Referensi `stitch_next.js_finance_dashboard_platform` memuat rancangan dashboard, autentikasi, pemasukan/pengeluaran, kategori, kas bersama, pengaturan, dan konsol admin. Karena kas bersama dan administrasi lintas pengguna menambah cakupan serta risiko akses data, dokumen ini memisahkan kebutuhan inti dari perluasan tersebut.

### Sasaran tahap pertama (MVP)

- Registrasi, masuk, keluar, dan sesi pengguna.
- Ruang kerja pribadi yang terisolasi per pengguna.
- CRUD transaksi pemasukan/pengeluaran dan kategori.
- Dashboard berisi selisih bersih, pemasukan, pengeluaran, tren enam bulan, distribusi kategori, serta transaksi terbaru.
- Filter periode dan tipe transaksi; pencatatan transaksi cepat.
- Peran dan pemeriksaan otorisasi pada setiap operasi data.
- Audit event untuk autentikasi dan perubahan data penting.
- Pengujian, container aplikasi/database, dan reverse proxy Nginx.

### Prototipe kas bersama yang diminta

- Dari dashboard pengguna, pengguna dapat membuka kas bersama, membuat grup, atau bergabung memakai kode.
- Pembuat grup menjadi admin/pemilik dan dapat membagikan kode undangan.
- Anggota dapat melihat detail catatan dan mengirim pemasukan/pengeluaran untuk konfirmasi admin.
- Admin dapat mengakses pengaturan grup serta menyetujui/menolak pengajuan; transaksi pending belum memengaruhi saldo.

Alur di atas hanya diimplementasikan pada prototipe UI dengan state lokal. Autentikasi, validasi kode di server, penyimpanan persisten, dan kontrol akses backend belum tersedia.

### Fitur perluasan (di luar prototipe saat ini)

- Konsol admin platform untuk pengelolaan akun dan peninjauan audit.
- Ekspor laporan, anggaran, tujuan tabungan, transaksi berulang, serta multi-mata-uang.

Admin platform hanya mengelola akun dan metadata audit; tidak mendapat akses ke isi transaksi finansial.

## 2. SRS ringkas

### 2.1 Aktor dan peran

| Aktor/peran | Hak yang direncanakan |
|---|---|
| Pengunjung | Melihat halaman publik dan membuat akun |
| Pemilik ruang pribadi (`OWNER`) | Mengelola transaksi, kategori, dan pengaturan ruang pribadinya |
| Pemilik/admin grup (`OWNER`/`ADMIN`) | Mengelola pengaturan/kode grup dan mengonfirmasi catatan anggota |
| Anggota (`MEMBER`) | Melihat detail dan mengirim catatan grup yang menunggu konfirmasi admin |
| Pembaca (`VIEWER`) | Jika kas bersama disetujui: hanya membaca ruang grup |
| Admin platform (`PLATFORM_ADMIN`) | Mengelola akun dan operasional; tidak otomatis mendapat akses ke isi transaksi finansial |

Untuk dashboard pribadi, setiap akun memiliki ruang pribadi dan operasi diperiksa terhadap pemiliknya. Prototipe kas bersama menampilkan hak admin/anggota; implementasi backend tetap harus memeriksa keanggotaan dan peran pada server. Hak admin platform terpisah dari hak membaca data finansial pengguna.

### 2.2 Kebutuhan fungsional

| ID | Kebutuhan |
|---|---|
| FR-01 | Pengunjung dapat mendaftar dengan email dan kata sandi; email harus unik dan diverifikasi sebelum akun digunakan. |
| FR-02 | Pengguna dapat masuk/keluar dan sesi dapat kedaluwarsa atau dicabut. |
| FR-03 | Pengguna hanya dapat membaca atau mengubah data pada ruang kerja yang menjadi anggotanya dengan peran yang sesuai. |
| FR-04 | Pengguna dapat membuat, melihat, mengubah, dan menghapus transaksi; tipe transaksi adalah pemasukan atau pengeluaran. |
| FR-05 | Transaksi memiliki nominal positif, tanggal, keterangan, kategori opsional, pembuat, dan ruang kerja. |
| FR-06 | Pengguna dapat mengelola kategori sesuai tipe arus kasnya. |
| FR-07 | Dashboard menghitung pemasukan, pengeluaran, dan selisih bersih dari transaksi pada ruang kerja serta periode terpilih. |
| FR-08 | Dashboard menyediakan tren enam bulan, distribusi kategori, serta daftar transaksi terbaru. |
| FR-09 | Form pencatatan cepat memvalidasi masukan dan memperbarui ringkasan setelah transaksi berhasil disimpan. |
| FR-10 | Sistem mencatat audit event untuk autentikasi, perubahan transaksi/kategori, perubahan peran, undangan, dan tindakan admin. |
| FR-11 | Pengguna dapat membuat grup (menjadi admin) atau bergabung melalui kode undangan; grup dan keanggotaan dibatasi berdasarkan peran. |
| FR-12 | Konsol admin platform menyajikan metrik agregat, aktivitas operasional, dan audit metadata tanpa akses bawaan ke isi atau nominal transaksi finansial. |
| FR-13 | Catatan anggota berstatus pending sampai admin mengonfirmasi atau menolaknya; hanya catatan disetujui memengaruhi saldo grup. |
| FR-14 | Pengaturan grup dan pengelolaan kode undangan hanya tersedia bagi admin grup. |
| FR-15 | Konsol platform menyediakan pencarian, filter, ringkasan akun, dan detail pengguna yang hanya menampilkan metadata serta audit aktivitas tanpa nominal transaksi. |
| FR-16 | Navigasi konsol platform konsisten lintas halaman dan menyediakan akses ke ringkasan, pengguna, audit trail, dan pengaturan. |
| FR-17 | Pengguna dapat mengatur profil, preferensi pencatatan, notifikasi, dan keamanan akun. |

Pendaftaran menggunakan email OTP. Email tujuan disimpan sementara di `sessionStorage` hanya untuk mengisi halaman verifikasi; kode dikirim melalui SMTP dan diverifikasi di server. Login serta seluruh halaman dashboard pengguna mensyaratkan sesi yang valid.

Route `/admin` dan turunannya serta halaman pengaturan pengguna saat ini merupakan prototipe UI; perubahan hanya berjalan pada tampilan lokal. Autentikasi dan otorisasi server-side tetap menjadi prasyarat sebelum fitur akun digunakan pada lingkungan produksi.

### 2.3 Kebutuhan nonfungsional

- **Keamanan:** hash kata sandi dengan algoritme khusus kata sandi; sesi opaque di cookie `HttpOnly`, `Secure` pada HTTPS, dan `SameSite`; validasi server-side; pembatasan laju endpoint autentikasi; query selalu dibatasi ruang kerja; tidak menyimpan rahasia di repository.
- **Otorisasi:** default-deny, cek keanggotaan dan peran pada server untuk setiap operasi. Menyembunyikan tombol di UI bukan kontrol akses.
- **Integritas finansial:** nominal disimpan sebagai `Decimal`, bukan floating point; jumlah harus positif dan jenis arus ditentukan terpisah; perhitungan dashboard memakai batas tanggal yang eksplisit.
- **Kas bersama:** catatan pending/ditolak tidak ikut agregasi saldo; keputusan konfirmasi menyimpan aktor dan waktu untuk audit.
- **Privasi/audit:** audit bersifat append-only pada jalur aplikasi, tidak memasukkan kata sandi, token sesi, atau payload finansial lengkap. Akses admin ke data finansial tidak diberikan secara implisit.
- **Responsif dan aksesibel:** antarmuka desktop dan mobile mengikuti referensi desain, dapat digunakan dengan keyboard, label formulir jelas, dan kontras memadai.
- **Reliabilitas:** operasi multi-tabel yang harus konsisten dijalankan dalam transaksi database; kegagalan API dilaporkan dengan status dan pesan aman.
- **Kinerja (target rancangan):** endpoint dashboard ditargetkan p95 di bawah 500 ms pada lingkungan deployment dan beban yang disepakati; target ini harus diukur, bukan dianggap hasil pengujian.
- **Operasional:** log terstruktur tanpa data sensitif; health check; migrasi database terkontrol; backup PostgreSQL dan prosedur pemulihan didokumentasikan.

### 2.4 Batasan dan asumsi

- Locale antarmuka Indonesia, mata uang awal IDR, dan zona waktu awal `Asia/Jakarta`.
- Versi awal tidak menghubungkan rekening bank atau melakukan pembayaran.
- Saldo dan grafik dihitung dari transaksi yang tercatat; tidak menjanjikan sinkronisasi dengan saldo bank.
- Transaksi menyimpan tanggal kalender dan nominal desimal. Multi-mata-uang serta kurs konversi di luar MVP.
- Rancangan visual mengacu pada palet alabaster, hitam, emerald untuk pemasukan, vermilion untuk pengeluaran, serta tipografi Syne/Geist dalam arsip desain.
- Verifikasi email masuk MVP melalui SMTP generik; Mailpit digunakan untuk email lokal. UI pemulihan kata sandi belum termasuk tahap ini.

## 3. Arsitektur aplikasi

### 3.1 Gaya arsitektur

Monolit modular dengan Next.js App Router, TypeScript, PostgreSQL, dan Prisma. Pemisahan domain, use case, adapter, dan UI/API menerapkan dependency rule: domain tidak mengimpor Next.js atau Prisma; adapter mengimplementasikan port yang didefinisikan untuk use case.

Alur request:

1. Route Handler atau Server Component menerima request.
2. Lapisan autentikasi memvalidasi sesi; lapisan otorisasi memeriksa anggota dan peran ruang kerja.
3. Zod (atau validator runtime sejenis) memvalidasi bentuk, rentang, dan aturan input.
4. Use case menjalankan aturan bisnis dan meminta data melalui repository.
5. Adapter Prisma melakukan query terparameterisasi ke PostgreSQL; perubahan yang terkait dijalankan dalam transaksi DB.
6. Hasil dikembalikan melalui DTO aman. Log operasional dan audit event dikirim lewat adapter terpisah.

Dashboard dapat dirender di server untuk menghindari pengiriman data finansial yang tidak diperlukan ke browser. REST API tetap menjadi kontrak untuk operasi mutasi dan integrasi. Otorisasi harus ditegakkan di use case/repository boundary, bukan hanya melalui middleware atau navigasi UI.

### 3.2 Komponen utama

- **Web:** Next.js App Router + React + Tailwind CSS; layout responsif mengikuti referensi.
- **API:** Route Handlers REST ber-prefix `/api/v1`; validasi request, DTO, kode status konsisten, pagination/filter tervalidasi.
- **Application/domain:** use case transaksi, kategori, ringkasan dashboard, sesi, keanggotaan, dan audit.
- **Persistence:** Prisma Client dan migrasi Prisma ke PostgreSQL; indeks berdasarkan workspace, tipe, dan tanggal.
- **Authentication:** Better Auth menangani email/kata sandi, hash kata sandi, OTP, dan sesi server-side; cookie mengikuti konfigurasi origin HTTPS. Kode OTP disimpan sebagai HMAC menggunakan secret server, berlaku 10 menit, maksimal lima percobaan, dengan pembatasan kirim.
- **Email:** SMTP dikonfigurasi melalui environment variables; Compose lokal memakai Mailpit. SMTP produksi harus disediakan operator deployment.
- **Logging/audit:** logger JSON untuk diagnosis; audit trail terpisah untuk tindakan keamanan/bisnis dengan aktor, target, waktu, request ID, dan metadata minimum.
- **Deployment:** container Next.js non-root, PostgreSQL tanpa port publik, Nginx sebagai reverse proxy TLS/HTTP, konfigurasi melalui environment/secrets.

### 3.3 Rancangan endpoint awal

| Metode dan path | Tujuan |
|---|---|
| `POST /api/auth/sign-up/email` | Membuat akun dan mengirim OTP verifikasi |
| `POST /api/auth/email-otp/verify-email` | Memverifikasi email |
| `POST /api/auth/email-otp/send-verification-otp` | Mengirim ulang OTP dengan pembatasan laju |
| `POST /api/auth/sign-in/email` | Membuat sesi setelah email terverifikasi |
| `POST /api/auth/sign-out` | Mencabut sesi aktif |
| `GET /api/auth/get-session` | Membaca sesi aktif |
| `GET /api/v1/me` | Profil dan ruang kerja yang diizinkan |
| `GET/POST /api/v1/transactions` | Daftar dan buat transaksi |
| `GET/PATCH/DELETE /api/v1/transactions/:id` | Baca/ubah/hapus transaksi dengan pemeriksaan scope |
| `GET/POST /api/v1/categories` | Daftar dan buat kategori |
| `GET /api/v1/dashboard/summary?from=...&to=...` | Ringkasan arus kas periode |

Implementasi kategori pribadi saat ini tersedia melalui `GET/POST /api/user/categories` dan `PATCH/DELETE /api/user/categories/:id`. Kategori bawaan dipasok aplikasi; kategori kustom terikat workspace dan hanya dapat dihapus jika belum dipakai transaksi.

Endpoint grup dan admin ditambahkan hanya setelah scope dan aturan perannya disetujui.

## 4. Model data konseptual dan ERD

Model menggunakan `Workspace` sebagai batas otorisasi bersama. Setiap pengguna mendapat workspace pribadi; grup (jika masuk scope) menggunakan workspace bertipe `GROUP`. Transaksi dan kategori selalu terikat ke workspace, sehingga query dapat dibatasi dengan satu kunci scope.

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ ACCOUNT : authenticates
    USER ||--o{ VERIFICATION : verifies
    USER ||--o{ WORKSPACE_MEMBER : joins
    WORKSPACE ||--o{ WORKSPACE_MEMBER : contains
    WORKSPACE ||--o{ CATEGORY : owns
    WORKSPACE ||--o{ TRANSACTION : records
    USER ||--o{ TRANSACTION : creates
    USER o|--o{ TRANSACTION : reviews
    CATEGORY o|--o{ TRANSACTION : classifies
    WORKSPACE ||--o{ GROUP_INVITATION : invites
    USER o|--o{ GROUP_INVITATION : issues
    USER o|--o{ AUDIT_EVENT : triggers
    WORKSPACE o|--o{ AUDIT_EVENT : scopes

    USER {
        string id PK
        string email UK
        string name
        boolean emailVerified
        string role
        datetime createdAt
        datetime updatedAt
    }
    SESSION {
        string id PK
        string userId FK
        string token UK
        datetime expiresAt
        datetime createdAt
    }
    ACCOUNT {
        string id PK
        string userId FK
        string providerId
        string accountId
        string passwordHash
    }
    VERIFICATION {
        string id PK
        string identifier
        string hashedValue
        datetime expiresAt
        datetime createdAt
    }
    WORKSPACE {
        uuid id PK
        string name
        string type
        string currency
        datetime createdAt
    }
    WORKSPACE_MEMBER {
        uuid workspaceId PK,FK
        string userId PK,FK
        string role
        datetime joinedAt
    }
    CATEGORY {
        uuid id PK
        uuid workspaceId FK
        string name
        string transactionType
        boolean archived
    }
    TRANSACTION {
        uuid id PK
        uuid workspaceId FK
        uuid createdByUserId FK
        uuid categoryId FK
        string type
        decimal amount
        date occurredOn
        string description
        string status
        uuid reviewedByUserId FK
        datetime reviewedAt
        datetime createdAt
        datetime updatedAt
    }
    GROUP_INVITATION {
        uuid id PK
        uuid workspaceId FK
        uuid invitedByUserId FK
        string email
        string tokenHash UK
        datetime expiresAt
        datetime acceptedAt
    }
    AUDIT_EVENT {
        uuid id PK
        uuid actorUserId FK
        uuid workspaceId FK
        string action
        string targetType
        string targetId
        string requestId
        json metadata
        datetime createdAt
    }
```

Entitas dan relasi grup adalah rancangan fase lanjutan; diagram menunjukkan arah desain yang dapat dikembangkan, bukan migrasi yang sudah dibuat. Implementasi MVP dapat menunda tabel undangan grup. Relasi transaksi-kategori harus memastikan kategori berasal dari workspace yang sama, melalui pemeriksaan domain dan constraint database yang sesuai. Nominal diserialisasi sebagai string desimal pada batas API untuk menghindari kehilangan presisi.

## 5. Struktur direktori yang diusulkan

```text
src/
  app/
    (public)/
    (auth)/
    (dashboard)/
    admin/
    api/v1/
  features/
    auth/
      domain/
      application/
      infrastructure/
      presentation/
    workspaces/
    transactions/
    categories/
    dashboard/
    audit/
  components/
    ui/
    layout/
  lib/
    auth/
    db/
    http/
    logging/
    validation/
  test/
prisma/
  schema.prisma
  migrations/
  seed.ts
tests/
  integration/
  e2e/
docker/
  nginx/
```

Folder hanya dibuat ketika fitur terkait memasuki tahap implementasi. Use case tidak bergantung pada komponen UI; route handler menjadi adapter HTTP tipis; adapter Prisma berada di infrastructure; komponen bersama tidak memiliki aturan bisnis finansial.

## 6. Rencana tahapan dan gerbang verifikasi

| Tahap | Hasil kerja | Gerbang sebelum lanjut |
|---|---|---|
| 1. Analisis dan arsitektur | Dokumen ini, keputusan scope, ERD konseptual | Baseline scope dikonfirmasi sebelum fondasi aplikasi |
| 2. Fondasi aplikasi | Struktur modul, konfigurasi env, Prisma/PostgreSQL, migrasi awal | Typecheck, lint, build, migrasi lokal |
| 3. Authentication/RBAC | Registrasi, verifikasi email, sesi aman, workspace pribadi, kebijakan akses | Unit test domain dan integration test isolasi antar-user |
| 4. Transaksi, kategori, audit | REST API tervalidasi, operasi CRUD, audit event untuk perubahan penting | Uji validasi, otorisasi, audit, batas tanggal, dan presisi nominal |
| 5. Dashboard | Agregasi dan UI desktop/mobile sesuai referensi | Uji agregasi pada dataset terkontrol dan pemeriksaan responsif |
| 6. Prototipe kas bersama | Buat/join kode, pengaturan admin, detail dan konfirmasi catatan anggota | Uji browser untuk role admin/member, saldo approved-only, dan tampilan responsif |
| 7. Deployment dan hardening | Dockerfile, Compose, Nginx, logging, backup/deployment docs | Build image, smoke test layanan, konfigurasi secret, dan checklist keamanan |
| 8. Backend kas bersama dan admin | Persistensi grup, invitation, transaksi pending, audit persetujuan, konsol admin platform | Integration test isolasi, kedaluwarsa kode, izin admin, dan agregasi saldo |

Setiap tahap harus menjalankan pengujian yang relevan dan memperbaiki kegagalan sebelum tahap berikutnya. Belum ada hasil test atau deployment yang diklaim pada tahap analisis ini.

## 7. Keputusan scope yang dikonfirmasi

1. **MVP:** dashboard pribadi dahulu; kas bersama dan konsol admin menjadi fase lanjutan.
2. **Privasi admin:** admin platform hanya dapat mengelola akun dan metadata audit; tidak dapat membaca transaksi finansial pengguna.
3. **Autentikasi:** Better Auth + Prisma/PostgreSQL; email OTP memakai SMTP generik dan Mailpit untuk pengembangan lokal. OTP 6 digit berlaku 10 menit dan maksimal lima percobaan.

## 8. Status implementasi autentikasi dan deployment awal

- Registrasi, verifikasi OTP, login, logout, dan sesi sudah memakai Better Auth serta PostgreSQL/Prisma.
- Password dikelola dan di-hash oleh Better Auth; nilai OTP disimpan sebagai HMAC keyed digest. Akun mendapatkan workspace pribadi dengan peran `OWNER`.
- Dashboard pengguna dialihkan ke login jika sesi tidak valid. Pencatatan dan daftar pemasukan serta pengeluaran dipersistensikan pada workspace pribadi melalui API yang memeriksa sesi aktif, mode maintenance, origin request, dan scope workspace; nominal disimpan sebagai `Decimal`. Kategori kustom juga disimpan per workspace melalui API terautentikasi; perubahan nama memperbarui label kategori pada transaksi terkait, sementara penghapusan ditolak jika kategori masih digunakan. Data transaksi dan kategori kustom pribadi tersedia pada ekspor akun. Kas bersama serta halaman admin masih memiliki bagian prototipe yang belum tersimpan atau belum seluruhnya dilindungi sebagai fitur RBAC server.
- Compose menjalankan Mailpit, aplikasi Next.js non-root, migrasi Prisma, dan Nginx reverse proxy; PostgreSQL development menggunakan server Windows melalui Docker Desktop. Backup manual memakai custom archive PostgreSQL yang divalidasi dan disimpan di direktori lokal yang diabaikan Git. Backup terjadwal, penyimpanan off-site, PostgreSQL produksi, SMTP produksi, dan terminasi TLS tetap harus dikonfigurasi operator deployment.
- Workflow GitHub Actions menjalankan lint, unit/integration test, build aplikasi/image; image hanya diterbitkan ke GHCR setelah verifikasi berhasil. Deployment ke host produksi belum diaktifkan karena target hosting belum ditentukan.
