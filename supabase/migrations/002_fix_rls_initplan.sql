-- Fix Supabase auth_rls_initplan warning by evaluating auth.jwt() once per query
DROP POLICY IF EXISTS "admin_read_guests" ON public.guests;
CREATE POLICY "admin_read_guests" ON public.guests FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_users WHERE admin_users.email = ((select auth.jwt()) ->> 'email') AND admin_users.event_id = guests.event_id));

DROP POLICY IF EXISTS "admin_read_checkin_logs" ON public.checkin_logs;
CREATE POLICY "admin_read_checkin_logs" ON public.checkin_logs FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_users WHERE admin_users.email = ((select auth.jwt()) ->> 'email') AND admin_users.event_id = checkin_logs.event_id));

DROP POLICY IF EXISTS "admin_read_song_requests" ON public.song_requests;
CREATE POLICY "admin_read_song_requests" ON public.song_requests FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_users WHERE admin_users.email = ((select auth.jwt()) ->> 'email') AND admin_users.event_id = song_requests.event_id));
