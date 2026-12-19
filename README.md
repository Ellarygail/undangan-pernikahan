# Atelier Invite

Aplikasi web undangan pernikahan digital berstandar editorial (*quiet luxury*, mobile-first, optimal di WhatsApp In-App Browser) yang dibangun menggunakan Next.js App Router, TypeScript, Tailwind CSS v4, Motion, dan PostgreSQL (Supabase).

## Menjalankan Secara Lokal

Prasyarat: Node.js 20+.

```bash
npm.cmd install
npm.cmd run dev
```

Untuk build dan menjalankan mode produksi:

```bash
npm.cmd run build
npm.cmd start
```

Buka `http://localhost:3000`. Tanpa konfigurasi Supabase, aplikasi otomatis berjalan memakai penyimpanan JSON lokal di `.data/atelier-store.json` (lengkap dengan data seed dan pembaruan *real-time* via SSE di `/admin`).

## Tautan Contoh

- Halaman awal: `http://localhost:3000/`
- Tamu VIP (Akad dan Resepsi): `http://localhost:3000/u/nadia-vip-01`
- Tamu khusus Resepsi (sudah RSVP + request lagu): `http://localhost:3000/u/nadia-res-02`
- Tamu sudah check-in (tiket layar hijau): `http://localhost:3000/u/nadia-fam-04`
- Simulasi tautan terkunci perangkat lain: `http://localhost:3000/u/nadia-lock-07`
- Dashboard Pengelola dan Panitia: `http://localhost:3000/admin`

PIN demo lokal (ubah melalui `.env.local` sebelum produksi):
- Mempelai (`HOST`): `123456`
- Panitia / WO (`COMMITTEE`): `654321`
- Kode QR meja tamu seed: `ATELIER-ND-2027-KEMANG`

## Konfigurasi Supabase (Produksi)

Salin `.env.example` menjadi `.env.local` lalu isi variabel berikut:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_ACCESS_PIN=
COMMITTEE_ACCESS_PIN=
ADMIN_SESSION_SECRET=
NEXT_PUBLIC_SITE_URL=
```

Jalankan migrasi dan seed di Supabase SQL Editor:
1. `supabase/migrations/001_initial_schema.sql` (9 tabel, index, fungsi `perform_atomic_checkin`, dan RLS)
2. `supabase/seed.sql` (data contoh Nadia Pramesti & Dimas Pratama di Taman Kajoe)

Saat `NEXT_PUBLIC_SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` aktif, server otomatis beralih ke `SupabaseRepository` dan `/admin` mengaktifkan langganan *Supabase Realtime* pada tabel `guests` dan `checkin_logs`.

## Perintah Pemeriksaan

```bash
npm.cmd run typecheck   # tsc --noEmit
npm.cmd test            # vitest run
npm.cmd run lint        # next lint
npm.cmd run build       # next build
npm.cmd run slop-scan   # node skills/kill-ai-slop/scripts/scan.mjs src
```

## Fitur Utama

- **Tamu:** Sampul personal `100dvh` dan musik latar lokal, *Dynamic Open Graph* WhatsApp, *Undangan Hidup* 3 fase (`PRE_EVENT`, `LIVE_EVENT`, `POST_EVENT`), jadwal tersaring per tamu + Maps + `.ics` / Google Calendar, bottom sheet cuaca (Open-Meteo), Grab/Gojek, dress code, galeri lightbox (swipe dan zoom), RSVP ke WhatsApp + request lagu, amplop digital, scanner QR check-in dengan fallback kode cadangan 6 karakter, layar hijau tiket masuk, serta Service Worker untuk sinyal lemah.
- **Pengelola & Panitia (`/admin`):** Kehadiran *real-time* (pencarian nama/grup/token/kode cadangan), check-in manual atomik, reset kunci perangkat, tambah tamu & impor CSV, generator pesan WhatsApp, tampilan QR meja tamu layar penuh/cetak, override fase & edit jadwal rundown langsung, serta ekspor request lagu (CSV/teks).
