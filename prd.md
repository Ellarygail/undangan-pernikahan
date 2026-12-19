# Product Requirements Document (PRD) — Atelier Invite

**Nama Proyek:** Atelier Invite (Website Undangan Digital Editorial)  
**Versi Dokumen:** 1.0  
**Target Platform:** Mobile-First Web Application (Optimal di WhatsApp In-App Browser iOS & Android)  
**Bahasa & Stack Utama:** TypeScript (Full-Stack) — Next.js, Tailwind CSS, Motion, PostgreSQL (Supabase)

## 1. Ringkasan Eksekutif & Visi Produk

### 1.1 Latar Belakang & Tujuan
Sebagian besar undangan digital saat ini terlalu padat informasi, penuh ornamen berat, dan lambat dimuat. **Atelier Invite** dirancang untuk menghadirkan undangan pernikahan digital berstandar *editorial* yang terasa setenang, seringkas, dan sepersonal undangan cetak *fine paper*, namun memiliki sistem cerdas di balik layar untuk personalisasi tamu, fase acara otomatis, hingga check-in *real-time* di hari-H.

### 1.2 Prinsip Desain (Quiet Luxury & Minimalism)
- **Editorial Print-on-Web:** Minimal 40% area layar adalah *whitespace*. Menggunakan kombinasi tipografi *serif* klasik untuk nama/judul dan *sans-serif* bersih untuk informasi praktis, dengan palet monokrom hangat (*alabaster*, *warm ivory*, *charcoal*, aksen *muted gold*).
- **Progressive Disclosure:** Kanvas utama hanya memuat informasi esensial agar mudah dipindai dalam 5 detik. Fitur fungsional (Amplop Digital, Cuaca & Transportasi, Request Lagu, Check-in QR) disembunyikan rapi di balik tombol minimalis yang membuka *bottom sheet* atau *modal*.
- **Zero Friction:** Tamu tidak perlu mengunduh aplikasi atau membuat akun. Semua interaksi bekerja mulus langsung dari tautan WhatsApp.

### 1.3 Metrik Keberhasilan (KPI)

| Metrik | Target | Indikator Kualitas |
| :--- | :--- | :--- |
| **Kecepatan Muat (LCP)** | < 1,5 detik | Halaman awal ringan (< 500 KB) pada koneksi 4G mobile. |
| **Penyelesaian RSVP** | > 75% | Persentase tamu yang membuka link lalu mengirim konfirmasi. |
| **Kecepatan Check-in** | < 5 detik / tamu | Dari klik tombol Check-in hingga layar hijau bukti panitia muncul. |
| **Akurasi Akses Tamu** | 0% Double Entry | Satu link hanya bisa check-in 1 kali sesuai kuota tertulis. |

## 2. Peran Pengguna (User Roles)

| Peran | Deskripsi | Hak Akses Utama |
| :--- | :--- | :--- |
| **Tamu (Guest)** | Penerima link undangan pribadi via WhatsApp. | Melihat undangan sesuai sesi & kuota, RSVP, request lagu, peta/transportasi/cuaca, amplop digital, dan scan QR check-in. |
| **Mempelai (Host)** | Pemilik acara yang mengelola konten dan daftar tamu. | Akses penuh dashboard: kelola tamu, import CSV, generator link WA, atur fase acara, ekspor request lagu, reset kunci perangkat. |
| **Panitia / WO (Committee)** | Petugas meja penerima tamu dan pengatur acara hari-H. | Pantau *Live Attendance*, tampilkan QR meja check-in, lakukan *manual check-in* cadangan, reset kunci perangkat, dan *override* rundown. |

## 3. Arsitektur Informasi & Alur Layar Tamu

Agar tampilan tetap seringkas kartu undangan fisik dan mudah dipahami, halaman tamu disusun ke dalam 5 blok vertikal utama:

1. **Sampul Personal (Cover):** Nama mempelai, tanggal acara, sapaan khusus *"Kepada Yth. [Nama Tamu]"*, dan satu tombol *"Buka Undangan"* (sekaligus memicu pemutaran musik latar secara sah di browser mobile).
2. **Hero & Undangan Hidup (Dynamic State):**
   - *Sebelum Hari-H:* Foto editorial utama + hitung mundur minimalis.
   - *Saat Hari-H:* Otomatis berubah menjadi **Live Rundown** (menyorot sesi yang sedang berlangsung) + tombol cepat **Check-in QR**.
   - *Setelah Acara:* Otomatis berubah menjadi **Halaman Terima Kasih** & kilas balik singkat.
3. **Kartu Acara (Tersaring Per Tamu):** Hanya menampilkan sesi yang diizinkan untuk tamu tersebut (Akad saja, Resepsi saja, atau keduanya), batas kuota orang, tombol Google Maps, Simpan ke Kalender, serta *drawer* Transportasi (Grab/Gojek), Cuaca jam acara, dan Dress Code singkat.
4. **Galeri Editorial:** Grid bersih berisi 6–10 foto kurasi terbaik dengan *lightbox* layar penuh (*pinch-to-zoom* & *swipe*).
5. **Konfirmasi & Dock Aksi Minimalis:** Form RSVP ringkas (kehadiran, jumlah tamu sesuai kuota, ucapan, dan opsional *Request Lagu*) yang terhubung ke WhatsApp, dilengkapi *floating dock* halus untuk **Amplop Digital** dan kontrol **Musik**.

## 4. Spesifikasi Fungsional (Functional Requirements)

### 4.1 Personalisasi & Akses Tamu
- **FR-01 Link Pribadi & Kunci Perangkat (Device Lock):** Setiap tamu memperoleh URL unik (`/u/[invite_token]`). Pada pembukaan pertama, server membuat *device fingerprint* ringan, menyimpan *HttpOnly Secure Cookie*, dan mencatat `device_hash` di database. Jika link dibuka dari perangkat kedua, sistem menampilkan pemberitahuan sopan bahwa undangan sudah terikat pada perangkat lain. Admin memiliki tombol **Reset Kunci Perangkat** jika tamu salah buka perangkat.
- **FR-02 Undangan Per Tamu (Sesi & Kuota):** Sistem hanya merender sesi (Akad / Resepsi) yang terhubung ke tamu tersebut di database. Batas kuota (`max_pax`) tampil pada kartu undangan dan membatasi input jumlah hadir di RSVP serta tampilan tiket check-in.
- **FR-03 Dynamic WhatsApp Preview (Open Graph):** Metadata `og:title`, `og:description`, dan `og:image` dirender dinamis di server per token agar pratinjau link di chat WhatsApp langsung menyapa nama tamu secara personal.

### 4.2 Fitur Interaktif & Operasional Hari-H
- **FR-04 Undangan Hidup (3 Fase Otomatis):** Tampilan berpindah otomatis berdasarkan waktu server sesuai zona waktu acara: `PRE_EVENT` (hitung mundur), `LIVE_EVENT` (rundown langsung), dan `POST_EVENT` (halaman terima kasih). Admin/WO dapat melakukan *manual override* jika jadwal bergeser.
- **FR-05 RSVP ke WhatsApp & Request Lagu:** Tamu mengisi konfirmasi hadir, jumlah tamu (`1` sampai `max_pax`), ucapan, dan opsional usulan lagu (judul & artis). Data disimpan ke database terlebih dahulu sebelum mengarahkan pengguna ke `wa.me` berisi pesan terformat ke WhatsApp mempelai/WO. Daftar lagu siap diekspor ke CSV/teks untuk DJ atau band.
- **FR-06 Hitung Mundur, Peta & Kalender:** Hitung mundur presisi ke hari acara, tombol 1-ketuk menuju koordinat Google Maps, serta fitur simpan jadwal ke Google Calendar dan unduhan file `.ics` untuk Apple Calendar (iOS).
- **FR-07 Grab / Gojek & Prakiraan Cuaca:** Tombol pesan kendaraan via *deep link* Grab dan Gojek dengan titik lokasi tujuan terisi otomatis (disertai *fallback* jika aplikasi tidak terpasang), serta prakiraan cuaca pada jam acara menggunakan Open-Meteo API yang di-*cache* di server.
- **FR-08 Check-in QR Tamu (Layar Hijau & Live Attendance):** Tamu memindai QR di meja penerima tamu (berisi `venue_qr_secret`) lewat kamera dari undangannya sendiri. Server memvalidasi token, `device_hash`, dan status check-in via transaksi atomik. Jika valid, layar berubah menjadi **Layar Hijau Penuh** menampilkan nama, sesi, kuota, dan jam masuk sebagai bukti panitia, sementara daftar hadir di dashboard terbarui *real-time*.

### 4.3 Estetika & Dashboard Pengelola
- **FR-09 Galeri Foto Editorial:** Foto prewedding dikonversi ke format WebP/AVIF dengan *lazy loading*, *blur placeholder*, dan fitur *lightbox* perbesar layar penuh.
- **FR-10 Amplop Digital:** Tersimpan dalam *bottom sheet* bersih berisi rekening bank, e-wallet, atau QRIS, dilengkapi tombol *"Salin Nomor"* satu ketuk dan notifikasi *"Tersalin"*.
- **FR-11 Musik Latar:** Audio berformat MP3/AAC ringan mulai mengalun lembut setelah tombol *"Buka Undangan"* diketuk, dengan tombol *play/pause* minimalis dan berhenti otomatis saat tab ditutup.
- **FR-12 Dashboard Admin & Panitia:** Mencakup manajemen tamu & import CSV/Excel, generator teks undangan WA siap kirim, statistik kehadiran *real-time*, fitur *Manual Check-in* cadangan, dan ekspor daftar request lagu.

## 5. Arsitektur Teknis & Rekomendasi Tech Stack

| Lapisan | Teknologi Utama | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Bahasa Pemrograman** | TypeScript | *Type-safe* untuk frontend & backend, meminimalkan bug logika kuota, sesi, dan status check-in. |
| **Framework Web** | Next.js (App Router) | Mendukung SSR untuk *Dynamic Open Graph* WhatsApp, API Routes, dan performa tinggi. |
| **Styling & Animasi** | Tailwind CSS + Motion | Presisi tipografi & *whitespace* editorial dengan animasi 60fps yang sangat ringan. |
| **Database & Realtime** | PostgreSQL (Supabase) | Transaksi ACID untuk anti-duplikasi Check-in QR dan *Supabase Realtime* untuk papan kehadiran. |
| **Media & Hosting** | Cloudflare R2 + Vercel | Optimasi foto ke WebP/AVIF serta distribusi CDN cepat untuk wilayah Indonesia. |
| **Library Pendukung** | `html5-qrcode`, `ics`, Open-Meteo | Scanner QR ringan di browser HP, generator jadwal kalender, dan API cuaca gratis. |

### Ringkasan Endpoint API Inti
- `GET /api/invite/[token]` — Validasi token, cek/ikat `device_hash`, kembalikan data acara & sesi khusus tamu.
- `POST /api/invite/[token]/rsvp` — Simpan RSVP, validasi `pax <= max_pax`, simpan `song_request`, kembalikan payload WA.
- `POST /api/invite/[token]/checkin` — Validasi QR meja + transaksi atomik check-in, kembalikan tiket layar hijau.
- `GET /api/weather?event_id=...` — Ambil data cuaca ter-*cache* untuk lokasi dan jam acara.
- `POST /api/admin/guests/[id]/reset-device` — Reset `device_hash` agar tamu dapat membuka ulang di perangkat baru.
- `POST /api/admin/guests/[id]/manual-checkin` — Check-in cadangan oleh panitia meja penerima tamu.

## 6. Desain Database (PostgreSQL Schema)

Skema relasional berikut dirancang untuk PostgreSQL (Supabase) dengan dukungan transaksi atomik, integritas referensial, dan indeks performa tinggi untuk trafik serentak saat hari-H.

```sql
-- 1. Konfigurasi Utama Acara
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(100) UNIQUE NOT NULL,
    couple_names VARCHAR(150) NOT NULL,
    event_date TIMESTAMPTZ NOT NULL,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Jakarta',
    phase_override VARCHAR(20)
        CHECK (phase_override IN ('AUTO', 'PRE_EVENT', 'LIVE_EVENT', 'POST_EVENT'))
        DEFAULT 'AUTO',
    venue_name VARCHAR(200) NOT NULL,
    venue_address TEXT NOT NULL,
    venue_lat DOUBLE PRECISION NOT NULL,
    venue_lng DOUBLE PRECISION NOT NULL,
    venue_qr_secret VARCHAR(100) NOT NULL,
    whatsapp_rsvp_number VARCHAR(20) NOT NULL,
    bg_music_url TEXT,
    digital_gifts JSONB DEFAULT '[]'::jsonb,
    dress_code JSONB DEFAULT '{}'::jsonb,
    thank_you_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Daftar Sesi Acara (Akad, Resepsi 1, Resepsi 2, dll.)
CREATE TABLE event_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    location_detail VARCHAR(200),
    sort_order INT NOT NULL DEFAULT 1
);

-- 3. Susunan Acara Hari-H (Mode Undangan Hidup: LIVE_EVENT)
CREATE TABLE rundown_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    session_id UUID REFERENCES event_sessions(id) ON DELETE SET NULL,
    title VARCHAR(150) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    notes TEXT,
    sort_order INT NOT NULL DEFAULT 1
);

-- 4. Daftar Tamu & Status Personal
CREATE TABLE guests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    invite_token VARCHAR(32) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    salutation VARCHAR(50) DEFAULT 'Bapak/Ibu/Saudara/i',
    phone_number VARCHAR(25),
    group_label VARCHAR(80),
    max_pax INT NOT NULL DEFAULT 2 CHECK (max_pax >= 1),
    device_hash VARCHAR(128),
    device_locked_at TIMESTAMPTZ,
    rsvp_status VARCHAR(20)
        CHECK (rsvp_status IN ('PENDING', 'ATTENDING', 'DECLINED'))
        DEFAULT 'PENDING',
    rsvp_pax INT DEFAULT 0 CHECK (rsvp_pax >= 0),
    rsvp_message TEXT,
    rsvp_updated_at TIMESTAMPTZ,
    is_checked_in BOOLEAN NOT NULL DEFAULT FALSE,
    checked_in_at TIMESTAMPTZ,
    checked_in_pax INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Relasi Sesi yang Tampil Per Tamu (Many-to-Many)
CREATE TABLE guest_sessions (
    guest_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES event_sessions(id) ON DELETE CASCADE,
    PRIMARY KEY (guest_id, session_id)
);

-- 6. Daftar Request Lagu dari Tamu
CREATE TABLE song_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    guest_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
    song_title VARCHAR(150) NOT NULL,
    artist_name VARCHAR(150),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Audit Log Check-in (Riwayat Scan QR & Manual)
CREATE TABLE checkin_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    guest_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
    method VARCHAR(20) NOT NULL CHECK (method IN ('QR_SELF_SCAN', 'ADMIN_MANUAL')),
    pax_entered INT NOT NULL,
    device_hash VARCHAR(128),
    verified_by UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Galeri Foto Editorial
CREATE TABLE gallery_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    blur_data_url TEXT,
    aspect_ratio VARCHAR(20) DEFAULT '3:4',
    caption VARCHAR(200),
    sort_order INT NOT NULL DEFAULT 1
);

-- 9. Akun Pengelola (Mempelai & Panitia)
CREATE TABLE admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    email VARCHAR(150) UNIQUE NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('HOST', 'COMMITTEE')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index Performa
CREATE INDEX idx_guests_token ON guests(invite_token);
CREATE INDEX idx_guests_event_checkin ON guests(event_id, is_checked_in);
CREATE INDEX idx_song_requests_event ON song_requests(event_id);
CREATE INDEX idx_checkin_logs_event ON checkin_logs(event_id, created_at DESC);
```

### Integritas Anti-Duplikasi Check-in (Atomic Lock)
Untuk mencegah satu undangan masuk dua kali meski dipindai bersamaan, gunakan query kondisional atomik berikut:

```sql
UPDATE guests
SET is_checked_in = TRUE,
    checked_in_at = NOW(),
    checked_in_pax = $1
WHERE id = $2
  AND is_checked_in = FALSE
RETURNING *;
```

Jika `0` baris berubah, server langsung menolak dengan status *Sudah Check-in Sebelumnya*.

## 7. Persyaratan Non-Fungsional & Penanganan Edge Cases

- **Keamanan & Privasi:** Header `X-Robots-Tag: noindex, nofollow` wajib aktif agar nama tamu dan nomor rekening tidak terindeks mesin pencari. Row Level Security (RLS) aktif pada seluruh tabel Supabase disertai *rate limiting* pada endpoint RSVP dan Check-in.
- **Kompatibilitas WhatsApp In-App Browser:** Menggunakan tinggi layar `100dvh` agar sampul tidak terpotong bilah alamat browser mobile. Jika izin kamera ditolak pada WebView tertentu, sediakan panduan 1-ketuk buka di Safari/Chrome serta kode cadangan untuk *Manual Check-in* panitia.
- **Kesiapan Sinyal Lemah di Ballroom:** Aset statis dan data inti undangan di-*cache* ringan dengan Service Worker sehingga jadwal, lokasi, dan info kuota tetap dapat dibuka meski sinyal seluler di dalam gedung tidak stabil.

## 8. Roadmap Pengembangan (4 Minggu)

1. **Minggu 1 — Design System & Core UI:** Setup Next.js + Supabase, tipografi editorial, sampul personal, *bottom sheet*, galeri, amplop digital, musik latar, dan *Dynamic Open Graph*.
2. **Minggu 2 — Personalisasi & Integrasi:** Implementasi skema database, sistem *Device Lock* + Reset, filter sesi & kuota, RSVP ke WhatsApp + Request Lagu, Maps, Kalender (`.ics`), Grab/Gojek, dan Cuaca.
3. **Minggu 3 — Fitur Hari-H & Dashboard:** Logika *Undangan Hidup* (3 fase), Check-in QR layar hijau (*atomic lock*) + *Realtime Attendance*, dan Dashboard Admin/Panitia.
4. **Minggu 4 — QA Lapangan & Optimasi:** Uji coba lintas perangkat di WhatsApp WebView (iOS & Android), simulasi sinyal lemah, dan *stress test* scan QR serentak.
