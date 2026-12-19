-- Atelier Invite — PostgreSQL Schema (Supabase)
-- Sesuai PRD v1.0 bagian 6 + hardening keamanan & performa

-- 1. Konfigurasi Utama Acara
CREATE TABLE IF NOT EXISTS public.events (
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
CREATE TABLE IF NOT EXISTS public.event_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    location_detail VARCHAR(200),
    sort_order INT NOT NULL DEFAULT 1
);

-- 3. Susunan Acara Hari-H (Mode Undangan Hidup: LIVE_EVENT)
CREATE TABLE IF NOT EXISTS public.rundown_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    session_id UUID REFERENCES public.event_sessions(id) ON DELETE SET NULL,
    title VARCHAR(150) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    notes TEXT,
    sort_order INT NOT NULL DEFAULT 1
);

-- 4. Daftar Tamu & Status Personal
CREATE TABLE IF NOT EXISTS public.guests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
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
CREATE TABLE IF NOT EXISTS public.guest_sessions (
    guest_id UUID NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES public.event_sessions(id) ON DELETE CASCADE,
    PRIMARY KEY (guest_id, session_id)
);

-- 6. Daftar Request Lagu dari Tamu
CREATE TABLE IF NOT EXISTS public.song_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    guest_id UUID NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
    song_title VARCHAR(150) NOT NULL,
    artist_name VARCHAR(150),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Audit Log Check-in (Riwayat Scan QR & Manual)
CREATE TABLE IF NOT EXISTS public.checkin_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    guest_id UUID NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
    method VARCHAR(20) NOT NULL CHECK (method IN ('QR_SELF_SCAN', 'ADMIN_MANUAL')),
    pax_entered INT NOT NULL,
    device_hash VARCHAR(128),
    verified_by UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Galeri Foto Editorial
CREATE TABLE IF NOT EXISTS public.gallery_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    blur_data_url TEXT,
    aspect_ratio VARCHAR(20) DEFAULT '3:4',
    caption VARCHAR(200),
    sort_order INT NOT NULL DEFAULT 1
);

-- 9. Akun Pengelola (Mempelai & Panitia)
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    email VARCHAR(150) UNIQUE NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('HOST', 'COMMITTEE')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index Performa & Foreign Keys
CREATE INDEX IF NOT EXISTS idx_guests_token ON public.guests(invite_token);
CREATE INDEX IF NOT EXISTS idx_guests_event_checkin ON public.guests(event_id, is_checked_in);
CREATE INDEX IF NOT EXISTS idx_song_requests_event ON public.song_requests(event_id);
CREATE INDEX IF NOT EXISTS idx_song_requests_guest ON public.song_requests(guest_id);
CREATE INDEX IF NOT EXISTS idx_checkin_logs_event ON public.checkin_logs(event_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkin_logs_guest ON public.checkin_logs(guest_id);
CREATE INDEX IF NOT EXISTS idx_event_sessions_event ON public.event_sessions(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_rundown_items_event ON public.rundown_items(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_rundown_items_session ON public.rundown_items(session_id);
CREATE INDEX IF NOT EXISTS idx_guest_sessions_session ON public.guest_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_gallery_photos_event ON public.gallery_photos(event_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_admin_users_event ON public.admin_users(event_id);

-- Fungsi Transaksi Atomik Check-in (Anti-Duplikasi)
CREATE OR REPLACE FUNCTION public.perform_atomic_checkin(
    p_guest_id UUID,
    p_pax INT,
    p_method VARCHAR(20),
    p_device_hash VARCHAR(128) DEFAULT NULL,
    p_verified_by UUID DEFAULT NULL
)
RETURNS TABLE (
    ok BOOLEAN,
    reason TEXT,
    guest_id UUID,
    checked_in_at TIMESTAMPTZ,
    checked_in_pax INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_guest public.guests%ROWTYPE;
BEGIN
    UPDATE public.guests
    SET is_checked_in = TRUE,
        checked_in_at = NOW(),
        checked_in_pax = LEAST(GREATEST(p_pax, 1), max_pax),
        updated_at = NOW()
    WHERE id = p_guest_id
      AND is_checked_in = FALSE
    RETURNING * INTO v_guest;

    IF NOT FOUND THEN
        SELECT * INTO v_guest FROM public.guests WHERE id = p_guest_id;
        IF NOT FOUND THEN
            RETURN QUERY SELECT FALSE, 'NOT_FOUND'::TEXT, p_guest_id, NULL::TIMESTAMPTZ, 0;
            RETURN;
        END IF;
        RETURN QUERY SELECT FALSE, 'ALREADY_CHECKED_IN'::TEXT, v_guest.id, v_guest.checked_in_at, v_guest.checked_in_pax;
        RETURN;
    END IF;

    INSERT INTO public.checkin_logs (event_id, guest_id, method, pax_entered, device_hash, verified_by)
    VALUES (v_guest.event_id, v_guest.id, p_method, v_guest.checked_in_pax, p_device_hash, p_verified_by);

    RETURN QUERY SELECT TRUE, 'OK'::TEXT, v_guest.id, v_guest.checked_in_at, v_guest.checked_in_pax;
END;
$$;

-- Hanya server (service_role) yang boleh mengeksekusi fungsi atomic check-in
REVOKE ALL ON FUNCTION public.perform_atomic_checkin(UUID, INT, VARCHAR, VARCHAR, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.perform_atomic_checkin(UUID, INT, VARCHAR, VARCHAR, UUID) TO service_role;

-- Row Level Security (RLS): default deny untuk anon; seluruh mutasi & baca privat melewati server API (service_role)
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rundown_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.song_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Kebijakan baca terbatas bagi admin Supabase Auth terautentikasi (opsional; dashboard PIN tetap membaca lewat server API service_role)
DROP POLICY IF EXISTS "admin_read_guests" ON public.guests;
CREATE POLICY "admin_read_guests" ON public.guests FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_users WHERE admin_users.email = (SELECT auth.jwt() ->> 'email') AND admin_users.event_id = guests.event_id));

DROP POLICY IF EXISTS "admin_read_checkin_logs" ON public.checkin_logs;
CREATE POLICY "admin_read_checkin_logs" ON public.checkin_logs FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_users WHERE admin_users.email = (SELECT auth.jwt() ->> 'email') AND admin_users.event_id = checkin_logs.event_id));

DROP POLICY IF EXISTS "admin_read_song_requests" ON public.song_requests;
CREATE POLICY "admin_read_song_requests" ON public.song_requests FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_users WHERE admin_users.email = (SELECT auth.jwt() ->> 'email') AND admin_users.event_id = song_requests.event_id));

-- Aktifkan publikasi Supabase Realtime untuk tabel kehadiran dan log check-in (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'guests'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.guests;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'checkin_logs'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.checkin_logs;
    END IF;
END;
$$;
