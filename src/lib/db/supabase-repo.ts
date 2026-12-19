import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { resolveEventPhase } from "../phase";
import { generateInviteToken, getManualCheckinCode } from "../security";
import type {
  AdminDashboardSnapshot,
  CheckinLogRecord,
  CheckinMethod,
  CheckinResult,
  CreateGuestInput,
  EventRecord,
  EventSession,
  GalleryPhotoRecord,
  GuestRecord,
  GuestWithSessions,
  PhaseOverride,
  RsvpUpdateInput,
  RundownItem,
  SongRequestRecord,
  UpdateGuestInput,
} from "../types";
import type { AtelierRepository, InviteContextData } from "./repository";

export class SupabaseRepository implements AtelierRepository {
  readonly mode = "supabase" as const;
  private readonly client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async getDefaultEvent(): Promise<EventRecord> {
    const { data, error } = await this.client
      .from("events")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(1)
      .single();
    if (error || !data) {
      throw new Error(`Failed to load default event: ${error?.message ?? "Not found"}`);
    }
    return data as EventRecord;
  }

  async getEventById(eventId: string): Promise<EventRecord | null> {
    const { data, error } = await this.client
      .from("events")
      .select("*")
      .eq("id", eventId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as EventRecord | null) ?? null;
  }

  async getInviteContextByToken(token: string): Promise<InviteContextData | null> {
    const { data: guest, error: guestErr } = await this.client
      .from("guests")
      .select("*")
      .eq("invite_token", token)
      .maybeSingle();
    if (guestErr) throw new Error(guestErr.message);
    if (!guest) return null;

    const event = await this.getEventById(guest.event_id);
    if (!event) return null;

    const [linksRes, sessionsRes, rundownRes, galleryRes, songsRes] = await Promise.all([
      this.client.from("guest_sessions").select("session_id").eq("guest_id", guest.id),
      this.client
        .from("event_sessions")
        .select("*")
        .eq("event_id", event.id)
        .order("sort_order", { ascending: true }),
      this.client
        .from("rundown_items")
        .select("*")
        .eq("event_id", event.id)
        .order("sort_order", { ascending: true }),
      this.client
        .from("gallery_photos")
        .select("*")
        .eq("event_id", event.id)
        .order("sort_order", { ascending: true }),
      this.client
        .from("song_requests")
        .select("*")
        .eq("guest_id", guest.id)
        .order("created_at", { ascending: false }),
    ]);

    const allowedIds = new Set((linksRes.data ?? []).map((r) => r.session_id as string));
    const sessions = ((sessionsRes.data ?? []) as EventSession[]).filter((s) =>
      allowedIds.has(s.id)
    );
    const rundown = ((rundownRes.data ?? []) as RundownItem[]).filter(
      (r) => !r.session_id || allowedIds.has(r.session_id)
    );

    return {
      event,
      guest: guest as GuestRecord,
      sessions,
      rundown,
      gallery: (galleryRes.data ?? []) as GalleryPhotoRecord[],
      songRequests: (songsRes.data ?? []) as SongRequestRecord[],
    };
  }

  async getGuestById(guestId: string): Promise<GuestWithSessions | null> {
    const { data: guest, error } = await this.client
      .from("guests")
      .select("*")
      .eq("id", guestId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!guest) return null;

    const [linksRes, sessionsRes] = await Promise.all([
      this.client.from("guest_sessions").select("session_id").eq("guest_id", guest.id),
      this.client
        .from("event_sessions")
        .select("*")
        .eq("event_id", guest.event_id)
        .order("sort_order", { ascending: true }),
    ]);

    const sessionIds = (linksRes.data ?? []).map((r) => r.session_id as string);
    const sessions = ((sessionsRes.data ?? []) as EventSession[]).filter((s) =>
      sessionIds.includes(s.id)
    );
    return {
      ...(guest as GuestRecord),
      session_ids: sessionIds,
      sessions,
      manual_code: getManualCheckinCode((guest as GuestRecord).invite_token),
    };
  }

  async bindDeviceHash(guestId: string, deviceHash: string): Promise<GuestRecord> {
    const now = new Date().toISOString();
    const { data, error } = await this.client
      .from("guests")
      .update({ device_hash: deviceHash, device_locked_at: now, updated_at: now })
      .eq("id", guestId)
      .is("device_hash", null)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data as GuestRecord;

    const { data: existing, error: fetchErr } = await this.client
      .from("guests")
      .select("*")
      .eq("id", guestId)
      .single();
    if (fetchErr || !existing) throw new Error(fetchErr?.message ?? "Guest not found");
    return existing as GuestRecord;
  }

  async resetDeviceLock(guestId: string): Promise<GuestRecord | null> {
    const { data, error } = await this.client
      .from("guests")
      .update({ device_hash: null, device_locked_at: null, updated_at: new Date().toISOString() })
      .eq("id", guestId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as GuestRecord | null) ?? null;
  }

  async updateRsvp(
    guestId: string,
    input: RsvpUpdateInput
  ): Promise<{ guest: GuestRecord; songRequest: SongRequestRecord | null }> {
    const { data: existing, error: getErr } = await this.client
      .from("guests")
      .select("*")
      .eq("id", guestId)
      .single();
    if (getErr || !existing) throw new Error(getErr?.message ?? "Guest not found");

    const now = new Date().toISOString();
    const safePax =
      input.status === "ATTENDING"
        ? Math.min(Math.max(input.pax, 1), existing.max_pax as number)
        : 0;

    const { data: updated, error: updErr } = await this.client
      .from("guests")
      .update({
        rsvp_status: input.status,
        rsvp_pax: safePax,
        rsvp_message: input.message?.trim() || null,
        rsvp_updated_at: now,
        updated_at: now,
      })
      .eq("id", guestId)
      .select("*")
      .single();
    if (updErr || !updated) throw new Error(updErr?.message ?? "Failed to update RSVP");

    let songRequest: SongRequestRecord | null = null;
    const cleanTitle = input.songTitle?.trim();
    if (cleanTitle) {
      const { data: sr, error: srErr } = await this.client
        .from("song_requests")
        .insert({
          event_id: existing.event_id,
          guest_id: existing.id,
          song_title: cleanTitle,
          artist_name: input.artistName?.trim() || null,
        })
        .select("*")
        .single();
      if (srErr) throw new Error(srErr.message);
      songRequest = { ...(sr as SongRequestRecord), guest_name: updated.full_name as string };
    }

    return { guest: updated as GuestRecord, songRequest };
  }

  async atomicCheckin(params: {
    guestId: string;
    pax: number;
    method: CheckinMethod;
    deviceHash?: string | null;
    verifiedBy?: string | null;
  }): Promise<CheckinResult> {
    const { data, error } = await this.client.rpc("perform_atomic_checkin", {
      p_guest_id: params.guestId,
      p_pax: Math.round(params.pax),
      p_method: params.method,
      p_device_hash: params.deviceHash ?? null,
      p_verified_by: params.verifiedBy ?? null,
    });
    if (error) throw new Error(error.message);

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || row.reason === "NOT_FOUND") {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const hydrated = await this.getGuestById(params.guestId);
    const event = hydrated ? await this.getEventById(hydrated.event_id) : null;

    return {
      ok: Boolean(row.ok),
      reason: row.ok ? undefined : "ALREADY_CHECKED_IN",
      ticket: hydrated
        ? {
            guestId: hydrated.id,
            guestName: hydrated.full_name,
            salutation: hydrated.salutation,
            sessions: hydrated.sessions.map((s) => s.name),
            checkedInPax: row.checked_in_pax as number,
            maxPax: hydrated.max_pax,
            checkedInAt: (row.checked_in_at as string) ?? new Date().toISOString(),
            venueName: event?.venue_name ?? "",
            method: params.method,
          }
        : undefined,
    };
  }

  async getAdminSnapshot(eventId?: string): Promise<AdminDashboardSnapshot> {
    const event = eventId
      ? (await this.getEventById(eventId)) ?? (await this.getDefaultEvent())
      : await this.getDefaultEvent();

    const [sessionsRes, rundownRes, guestsRes, linksRes, songsRes, logsRes] =
      await Promise.all([
        this.client
          .from("event_sessions")
          .select("*")
          .eq("event_id", event.id)
          .order("sort_order", { ascending: true }),
        this.client
          .from("rundown_items")
          .select("*")
          .eq("event_id", event.id)
          .order("sort_order", { ascending: true }),
        this.client
          .from("guests")
          .select("*")
          .eq("event_id", event.id)
          .order("full_name", { ascending: true }),
        this.client.from("guest_sessions").select("*"),
        this.client
          .from("song_requests")
          .select("*")
          .eq("event_id", event.id)
          .order("created_at", { ascending: false }),
        this.client
          .from("checkin_logs")
          .select("*")
          .eq("event_id", event.id)
          .order("created_at", { ascending: false }),
      ]);

    const sessions = (sessionsRes.data ?? []) as EventSession[];
    const rundown = (rundownRes.data ?? []) as RundownItem[];
    const links = (linksRes.data ?? []) as { guest_id: string; session_id: string }[];

    const guests: GuestWithSessions[] = ((guestsRes.data ?? []) as GuestRecord[]).map((g) => {
      const sessionIds = links.filter((l) => l.guest_id === g.id).map((l) => l.session_id);
      return {
        ...g,
        session_ids: sessionIds,
        sessions: sessions.filter((s) => sessionIds.includes(s.id)),
        manual_code: getManualCheckinCode(g.invite_token),
      };
    });

    const guestNameMap = new Map(guests.map((g) => [g.id, g.full_name]));
    const songRequests = ((songsRes.data ?? []) as SongRequestRecord[]).map((sr) => ({
      ...sr,
      guest_name: guestNameMap.get(sr.guest_id) ?? "Tamu",
    }));
    const checkinLogs = ((logsRes.data ?? []) as CheckinLogRecord[]).map((log) => ({
      ...log,
      guest_name: guestNameMap.get(log.guest_id) ?? "Tamu",
    }));

    return {
      storageMode: this.mode,
      event,
      phase: resolveEventPhase(event, sessions),
      sessions,
      rundown,
      guests,
      songRequests,
      checkinLogs,
      stats: {
        totalGuests: guests.length,
        totalQuotaPax: guests.reduce((acc, g) => acc + g.max_pax, 0),
        rsvpAttendingCount: guests.filter((g) => g.rsvp_status === "ATTENDING").length,
        rsvpAttendingPax: guests
          .filter((g) => g.rsvp_status === "ATTENDING")
          .reduce((acc, g) => acc + g.rsvp_pax, 0),
        rsvpDeclinedCount: guests.filter((g) => g.rsvp_status === "DECLINED").length,
        rsvpPendingCount: guests.filter((g) => g.rsvp_status === "PENDING").length,
        checkedInGuests: guests.filter((g) => g.is_checked_in).length,
        checkedInPax: guests
          .filter((g) => g.is_checked_in)
          .reduce((acc, g) => acc + g.checked_in_pax, 0),
        lockedDevices: guests.filter((g) => Boolean(g.device_hash)).length,
      },
    };
  }

  async createGuest(eventId: string, input: CreateGuestInput): Promise<GuestWithSessions> {
    const token = generateInviteToken(input.full_name.split(/\s+/)[0]);
    const { data, error } = await this.client
      .from("guests")
      .insert({
        event_id: eventId,
        invite_token: token,
        full_name: input.full_name.trim(),
        salutation: input.salutation?.trim() || "Bapak/Ibu/Saudara/i",
        phone_number: input.phone_number?.trim() || null,
        group_label: input.group_label?.trim() || null,
        max_pax: Math.max(1, Math.min(20, Math.round(input.max_pax))),
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Failed to create guest");

    if (input.session_ids.length > 0) {
      await this.client
        .from("guest_sessions")
        .insert(input.session_ids.map((session_id) => ({ guest_id: data.id, session_id })));
    }
    const hydrated = await this.getGuestById(data.id as string);
    if (!hydrated) throw new Error("Failed to hydrate created guest");
    return hydrated;
  }

  async importGuests(
    eventId: string,
    inputs: CreateGuestInput[]
  ): Promise<{ created: GuestWithSessions[]; skipped: number }> {
    const created: GuestWithSessions[] = [];
    let skipped = 0;
    for (const input of inputs) {
      if (!input.full_name.trim()) {
        skipped++;
        continue;
      }
      const guest = await this.createGuest(eventId, input);
      created.push(guest);
    }
    return { created, skipped };
  }

  async updateGuest(
    guestId: string,
    patch: UpdateGuestInput
  ): Promise<GuestWithSessions | null> {
    const existing = await this.getGuestById(guestId);
    if (!existing) return null;

    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.full_name !== undefined) dbPatch.full_name = patch.full_name.trim();
    if (patch.salutation !== undefined) {
      dbPatch.salutation = patch.salutation.trim() || "Bapak/Ibu/Saudara/i";
    }
    if (patch.phone_number !== undefined) {
      dbPatch.phone_number = patch.phone_number?.trim() || null;
    }
    if (patch.group_label !== undefined) {
      dbPatch.group_label = patch.group_label?.trim() || null;
    }
    if (patch.max_pax !== undefined) {
      const nextMax = Math.max(1, Math.min(20, Math.round(patch.max_pax)));
      dbPatch.max_pax = nextMax;
      if (existing.rsvp_pax > nextMax) dbPatch.rsvp_pax = nextMax;
      if (existing.checked_in_pax > nextMax) dbPatch.checked_in_pax = nextMax;
    }

    const { error } = await this.client.from("guests").update(dbPatch).eq("id", guestId);
    if (error) throw new Error(error.message);

    if (patch.session_ids !== undefined && patch.session_ids.length > 0) {
      await this.client.from("guest_sessions").delete().eq("guest_id", guestId);
      await this.client
        .from("guest_sessions")
        .insert(patch.session_ids.map((session_id) => ({ guest_id: guestId, session_id })));
    }

    return this.getGuestById(guestId);
  }

  async deleteGuest(guestId: string): Promise<boolean> {
    const { data, error } = await this.client
      .from("guests")
      .delete()
      .eq("id", guestId)
      .select("id");
    if (error) throw new Error(error.message);
    return Array.isArray(data) && data.length > 0;
  }

  async updatePhaseOverride(eventId: string, phaseOverride: PhaseOverride): Promise<EventRecord> {
    const { data, error } = await this.client
      .from("events")
      .update({ phase_override: phaseOverride, updated_at: new Date().toISOString() })
      .eq("id", eventId)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Failed to update phase");
    return data as EventRecord;
  }

  async updateRundownItem(
    itemId: string,
    patch: Partial<Pick<RundownItem, "title" | "start_time" | "end_time" | "notes">>
  ): Promise<RundownItem | null> {
    const { data, error } = await this.client
      .from("rundown_items")
      .update(patch)
      .eq("id", itemId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as RundownItem | null) ?? null;
  }

  async getSongRequests(eventId?: string): Promise<SongRequestRecord[]> {
    const snapshot = await this.getAdminSnapshot(eventId);
    return snapshot.songRequests;
  }
}
