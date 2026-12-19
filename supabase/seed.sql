-- Atelier Invite — Seed Data
-- Nadia Pramesti & Dimas Pratama · Taman Kajoe, Kemang, Jakarta Selatan

INSERT INTO events (
    id, slug, couple_names, event_date, timezone, phase_override,
    venue_name, venue_address, venue_lat, venue_lng, venue_qr_secret,
    whatsapp_rsvp_number, bg_music_url, digital_gifts, dress_code, thank_you_message
) VALUES (
    '11111111-1111-4111-8111-111111111101',
    'nadia-dimas-2027',
    'Nadia Pramesti & Dimas Pratama',
    '2027-02-14T01:00:00Z',
    'Asia/Jakarta',
    'AUTO',
    'Taman Kajoe',
    'Jl. Melati No. 57–58, Kemang Selatan, Jakarta Selatan 12730',
    -6.2785,
    106.8148,
    'ATELIER-ND-2027-KEMANG',
    '6281234567890',
    '/audio/atelier-ambient.wav',
    '[
      {"id":"bca","type":"bank","provider":"BCA","account_name":"Nadia Pramesti","account_number":"5270819432","note":"Cabang Kemang"},
      {"id":"mandiri","type":"bank","provider":"Mandiri","account_name":"Dimas Pratama","account_number":"1240009184721","note":"Cabang TB Simatupang"},
      {"id":"qris","type":"qris","provider":"QRIS","account_name":"Nadia & Dimas","account_number":"ID10202700194827","note":"Tersedia di meja penerima tamu atau pindai langsung melalui aplikasi bank Anda"}
    ]'::jsonb,
    '{"summary":"Busana semi-formal atau kebaya modern dengan nuansa hangat dan bahan yang nyaman untuk area taman.","swatches":[{"name":"Alabaster","hex":"#F2EFE8"},{"name":"Taupe","hex":"#B7A99A"},{"name":"Sage","hex":"#8E9787"},{"name":"Charcoal","hex":"#2D2A26"}],"note":"Sebaiknya hindari stiletto tipis karena sebagian area acara menggunakan batu taman dan rumput."}'::jsonb,
    'Terima kasih atas kehadiran, doa, dan waktu yang Anda luangkan pada hari pernikahan kami. Kehangatan yang kami rasakan di Taman Kajoe akan selalu kami kenang.'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO event_sessions (id, event_id, name, start_time, end_time, location_detail, sort_order) VALUES
    ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Akad Nikah', '2027-02-14T01:00:00Z', '2027-02-14T03:00:00Z', 'Pendopo Kaca Utama', 1),
    ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Resepsi', '2027-02-14T04:00:00Z', '2027-02-14T07:00:00Z', 'Taman & Paviliun Terbuka', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO rundown_items (id, event_id, session_id, title, start_time, end_time, notes, sort_order) VALUES
    ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Registrasi tamu & minum hangat', '2027-02-14T00:30:00Z', '2027-02-14T01:00:00Z', 'Meja penerima tamu berada di gerbang barat.', 1),
    ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Prosesi Akad Nikah', '2027-02-14T01:00:00Z', '2027-02-14T02:15:00Z', 'Mohon menonaktifkan dering ponsel selama ijab kabul.', 2),
    ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'Sesi foto keluarga inti', '2027-02-14T02:15:00Z', '2027-02-14T03:00:00Z', 'Area beranda selatan Pendopo Kaca.', 3),
    ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'Pembukaan Resepsi & jamuan makan', '2027-02-14T04:00:00Z', '2027-02-14T05:00:00Z', 'Hidangan pembuka tersedia di meja panjang taman.', 4),
    ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'Ramah tamah & akustik', '2027-02-14T05:00:00Z', '2027-02-14T06:30:00Z', 'Daftar lagu pilihan tamu diputar oleh kuartet akustik.', 5),
    ('33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 'Penutupan & pelepasan tamu', '2027-02-14T06:30:00Z', '2027-02-14T07:00:00Z', 'Titik jemput taksi dan kendaraan daring di pintu utama.', 6)
ON CONFLICT (id) DO NOTHING;

INSERT INTO gallery_photos (id, event_id, image_url, aspect_ratio, caption, sort_order) VALUES
    ('44444444-4444-4444-8444-444444444401', '11111111-1111-4111-8111-111111111101', '/images/editorial/hero.jpg', '3:4', 'Sore di pelataran batu Taman Kajoe', 1),
    ('44444444-4444-4444-8444-444444444402', '11111111-1111-4111-8111-111111111101', '/images/editorial/gallery-1.jpg', '3:4', 'Anggrek putih dan ranting zaitun', 2),
    ('44444444-4444-4444-8444-444444444403', '11111111-1111-4111-8111-111111111101', '/images/editorial/gallery-2.jpg', '4:3', 'Meja jamuan di bawah rindang taman', 3),
    ('44444444-4444-4444-8444-444444444404', '11111111-1111-4111-8111-111111111101', '/images/editorial/gallery-3.jpg', '3:4', 'Lengkungan batu menuju pendopo', 4),
    ('44444444-4444-4444-8444-444444444405', '11111111-1111-4111-8111-111111111101', '/images/editorial/gallery-4.jpg', '4:3', 'Cincin emas matte di atas travertine', 5),
    ('44444444-4444-4444-8444-444444444406', '11111111-1111-4111-8111-111111111101', '/images/editorial/gallery-5.jpg', '3:4', 'Cahaya lilin menjelang senja', 6)
ON CONFLICT (id) DO NOTHING;

INSERT INTO guests (id, event_id, invite_token, full_name, salutation, phone_number, group_label, max_pax, device_hash, device_locked_at, rsvp_status, rsvp_pax, rsvp_message, rsvp_updated_at, is_checked_in, checked_in_at, checked_in_pax) VALUES
    ('55555555-5555-4555-8555-555555555501', '11111111-1111-4111-8111-111111111101', 'nadia-vip-01', 'Hendra Wijaya', 'Dr.', '6281112223331', 'Tamu VIP', 2, NULL, NULL, 'PENDING', 0, NULL, NULL, FALSE, NULL, 0),
    ('55555555-5555-4555-8555-555555555502', '11111111-1111-4111-8111-111111111101', 'nadia-res-02', 'Rania Kusuma', 'Saudari', '6281112223332', 'Rekan Kantor', 2, NULL, NULL, 'ATTENDING', 2, 'Selamat menempuh hidup baru untuk Nadia dan Dimas. Sampai bertemu di Taman Kajoe.', '2026-12-10T04:20:00Z', FALSE, NULL, 0),
    ('55555555-5555-4555-8555-555555555503', '11111111-1111-4111-8111-111111111101', 'nadia-akad-03', 'Keluarga Besar Santoso', 'Bapak/Ibu', '6281112223333', 'Keluarga', 4, NULL, NULL, 'PENDING', 0, NULL, NULL, FALSE, NULL, 0),
    ('55555555-5555-4555-8555-555555555504', '11111111-1111-4111-8111-111111111101', 'nadia-fam-04', 'Alya & Reza Mahendra', 'Bapak/Ibu', '6281112223334', 'Keluarga Inti', 2, NULL, NULL, 'ATTENDING', 2, 'Doa terbaik untuk kelancaran seluruh prosesi hari ini.', '2026-12-11T08:15:00Z', TRUE, '2026-12-19T01:05:00Z', 2),
    ('55555555-5555-4555-8555-555555555505', '11111111-1111-4111-8111-111111111101', 'nadia-col-05', 'Budi Hartono', 'Bapak', '6281112223335', 'Rekan Kerja', 1, NULL, NULL, 'DECLINED', 0, 'Mohon maaf belum dapat hadir karena penugasan di Surabaya. Selamat berbahagia.', '2026-12-12T10:30:00Z', FALSE, NULL, 0),
    ('55555555-5555-4555-8555-555555555506', '11111111-1111-4111-8111-111111111101', 'nadia-frd-06', 'Citra Lestari', 'Saudari', '6281112223336', 'Sahabat', 2, NULL, NULL, 'PENDING', 0, NULL, NULL, FALSE, NULL, 0),
    ('55555555-5555-4555-8555-555555555507', '11111111-1111-4111-8111-111111111101', 'nadia-lock-07', 'Fajar Nugroho', 'Bapak', '6281112223337', 'Sahabat', 2, 'locked-demo-hash-9f4e2a1b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f', '2026-12-15T06:00:00Z', 'ATTENDING', 1, 'Siap hadir di sesi resepsi.', '2026-12-15T06:05:00Z', FALSE, NULL, 0),
    ('55555555-5555-4555-8555-555555555508', '11111111-1111-4111-8111-111111111101', 'nadia-vip-08', 'Ratna Dewi', 'Ibu', '6281112223338', 'Tamu VIP', 3, NULL, NULL, 'ATTENDING', 3, 'InsyaAllah hadir bersama keluarga. Semoga menjadi keluarga sakinah.', '2026-12-16T03:00:00Z', FALSE, NULL, 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO guest_sessions (guest_id, session_id) VALUES
    ('55555555-5555-4555-8555-555555555501', '22222222-2222-4222-8222-222222222201'),
    ('55555555-5555-4555-8555-555555555501', '22222222-2222-4222-8222-222222222202'),
    ('55555555-5555-4555-8555-555555555502', '22222222-2222-4222-8222-222222222202'),
    ('55555555-5555-4555-8555-555555555503', '22222222-2222-4222-8222-222222222201'),
    ('55555555-5555-4555-8555-555555555503', '22222222-2222-4222-8222-222222222202'),
    ('55555555-5555-4555-8555-555555555504', '22222222-2222-4222-8222-222222222201'),
    ('55555555-5555-4555-8555-555555555504', '22222222-2222-4222-8222-222222222202'),
    ('55555555-5555-4555-8555-555555555505', '22222222-2222-4222-8222-222222222202'),
    ('55555555-5555-4555-8555-555555555506', '22222222-2222-4222-8222-222222222202'),
    ('55555555-5555-4555-8555-555555555507', '22222222-2222-4222-8222-222222222202'),
    ('55555555-5555-4555-8555-555555555508', '22222222-2222-4222-8222-222222222201'),
    ('55555555-5555-4555-8555-555555555508', '22222222-2222-4222-8222-222222222202')
ON CONFLICT DO NOTHING;

INSERT INTO song_requests (id, event_id, guest_id, song_title, artist_name) VALUES
    ('66666666-6666-4666-8666-666666666601', '11111111-1111-4111-8111-111111111101', '55555555-5555-4555-8555-555555555502', 'La Vie En Rose', 'Louis Armstrong'),
    ('66666666-6666-4666-8666-666666666602', '11111111-1111-4111-8111-111111111101', '55555555-5555-4555-8555-555555555508', 'Cinta Pertama', 'Yura Yunita')
ON CONFLICT (id) DO NOTHING;

INSERT INTO checkin_logs (id, event_id, guest_id, method, pax_entered, created_at) VALUES
    ('77777777-7777-4777-8777-777777777701', '11111111-1111-4111-8111-111111111101', '55555555-5555-4555-8555-555555555504', 'QR_SELF_SCAN', 2, '2026-12-19T01:05:00Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO admin_users (id, event_id, email, full_name, role) VALUES
    ('88888888-8888-4888-8888-888888888801', '11111111-1111-4111-8111-111111111101', 'host@atelier-invite.local', 'Nadia & Dimas', 'HOST'),
    ('88888888-8888-4888-8888-888888888802', '11111111-1111-4111-8111-111111111101', 'committee@atelier-invite.local', 'Tim WO Taman Kajoe', 'COMMITTEE')
ON CONFLICT (id) DO NOTHING;
