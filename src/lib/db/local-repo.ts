import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { resolveEventPhase } from "../phase";
import { generateInviteToken, getManualCheckinCode } from "../security";
import type {
  AdminDashboardSnapshot,
  CheckinMethod,
  CheckinResult,
  CreateGuestInput,
  EventRecord,
  GuestRecord,
  GuestWithSessions,
  PhaseOverride,
  RsvpUpdateInput,
  RundownItem,
  SongRequestRecord,
  UpdateGuestInput,
} from "../types";
import type { AtelierRepository, InviteContextData } from "./repository";
import { createSeedStore, DEFAULT_EVENT_ID, type LocalStoreData } from "./seed-data";

const DEFAULT_STORE_PATH = path.join(process.cwd(), ".data", "atelier-store.json");

export class LocalJsonRepository implements AtelierRepository {
  readonly mode = "local" as const;
  private readonly storePath: string;
  private memoryStore: LocalStoreData | null = null;

  constructor(customPath?: string) {
    this.storePath = customPath ?? DEFAULT_STORE_PATH;
  }

  private loadStore(): LocalStoreData {
    if (this.memoryStore) return this.memoryStore;

    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, "utf8");
        this.memoryStore = JSON.parse(raw) as LocalStoreData;
        return this.memoryStore;
      }
    } catch {
      // Corrupt or unreadable store falls back to fresh seed below
    }

    const seeded = createSeedStore();
    this.memoryStore = seeded;
    this.persistStore(seeded);
    return seeded;
  }

  private persistStore(store: LocalStoreData): void {
    const dir = path.dirname(this.storePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.storePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmpPath, this.storePath);
  }

  private hydrateGuest(store: LocalStoreData, guest: GuestRecord): GuestWithSessions {
    const sessionIds = store.guest_sessions
      .filter((link) => link.guest_id === guest.id)
      .map((link) => link.session_id);
    const sessions = store.event_sessions
      .filter((s) => sessionIds.includes(s.id))
      .sort((a, b) => a.sort_order - b.sort_order);
    return {
      ...guest,
      session_ids: sessionIds,
      sessions,
      manual_code: getManualCheckinCode(guest.invite_token),
    };
  }

  async getDefaultEvent(): Promise<EventRecord> {
    const store = this.loadStore();
    return store.events[0];
  }

  async getEventById(eventId: string): Promise<EventRecord | null> {
    const store = this.loadStore();
    return store.events.find((e) => e.id === eventId) ?? null;
  }

  async getInviteContextByToken(token: string): Promise<InviteContextData | null> {
    const store = this.loadStore();
    const guest = store.guests.find((g) => g.invite_token === token);
    if (!guest) return null;
    const event = store.events.find((e) => e.id === guest.event_id);
    if (!event) return null;

    const allowedIds = new Set(
      store.guest_sessions
        .filter((l) => l.guest_id === guest.id)
        .map((l) => l.session_id)
    );
    const sessions = store.event_sessions
      .filter((s) => s.event_id === event.id && allowedIds.has(s.id))
      .sort((a, b) => a.sort_order - b.sort_order);

    const rundown = store.rundown_items
      .filter((r) => r.event_id === event.id && (!r.session_id || allowedIds.has(r.session_id)))
      .sort((a, b) => a.sort_order - b.sort_order);

    const gallery = store.gallery_photos
      .filter((p) => p.event_id === event.id)
      .sort((a, b) => a.sort_order - b.sort_order);

    const songRequests = store.song_requests
      .filter((sr) => sr.guest_id === guest.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    return {
      event: { ...event },
      guest: { ...guest },
      sessions,
      rundown,
      gallery,
      songRequests,
    };
  }

  async getGuestById(guestId: string): Promise<GuestWithSessions | null> {
    const store = this.loadStore();
    const guest = store.guests.find((g) => g.id === guestId);
    if (!guest) return null;
    return this.hydrateGuest(store, guest);
  }

  async bindDeviceHash(guestId: string, deviceHash: string): Promise<GuestRecord> {
    const store = this.loadStore();
    const guest = store.guests.find((g) => g.id === guestId);
    if (!guest) {
      throw new Error("Guest not found");
    }
    if (!guest.device_hash) {
      guest.device_hash = deviceHash;
      guest.device_locked_at = new Date().toISOString();
      guest.updated_at = guest.device_locked_at;
      this.persistStore(store);
    }
    return { ...guest };
  }

  async resetDeviceLock(guestId: string): Promise<GuestRecord | null> {
    const store = this.loadStore();
    const guest = store.guests.find((g) => g.id === guestId);
    if (!guest) return null;
    guest.device_hash = null;
    guest.device_locked_at = null;
    guest.updated_at = new Date().toISOString();
    this.persistStore(store);
    return { ...guest };
  }

  async updateRsvp(
    guestId: string,
    input: RsvpUpdateInput
  ): Promise<{ guest: GuestRecord; songRequest: SongRequestRecord | null }> {
    const store = this.loadStore();
    const guest = store.guests.find((g) => g.id === guestId);
    if (!guest) {
      throw new Error("Guest not found");
    }

    const now = new Date().toISOString();
    guest.rsvp_status = input.status;
    guest.rsvp_pax =
      input.status === "ATTENDING"
        ? Math.min(Math.max(input.pax, 1), guest.max_pax)
        : 0;
    guest.rsvp_message = input.message?.trim() || null;
    guest.rsvp_updated_at = now;
    guest.updated_at = now;

    let songRequest: SongRequestRecord | null = null;
    const cleanTitle = input.songTitle?.trim();
    if (cleanTitle) {
      const existing = store.song_requests.find(
        (sr) =>
          sr.guest_id === guest.id &&
          sr.song_title.toLowerCase() === cleanTitle.toLowerCase()
      );
      if (existing) {
        existing.artist_name = input.artistName?.trim() || existing.artist_name;
        songRequest = { ...existing, guest_name: guest.full_name };
      } else {
        const created: SongRequestRecord = {
          id: crypto.randomUUID(),
          event_id: guest.event_id,
          guest_id: guest.id,
          song_title: cleanTitle,
          artist_name: input.artistName?.trim() || null,
          created_at: now,
        };
        store.song_requests.push(created);
        songRequest = { ...created, guest_name: guest.full_name };
      }
    }

    this.persistStore(store);
    return { guest: { ...guest }, songRequest };
  }

  async atomicCheckin(params: {
    guestId: string;
    pax: number;
    method: CheckinMethod;
    deviceHash?: string | null;
    verifiedBy?: string | null;
  }): Promise<CheckinResult> {
    // Node.js single-threaded execution guarantees no await yields between check and mutate
    const store = this.loadStore();
    const guest = store.guests.find((g) => g.id === params.guestId);
    if (!guest) {
      return { ok: false, reason: "NOT_FOUND" };
    }

    const event = store.events.find((e) => e.id === guest.event_id);
    const hydrated = this.hydrateGuest(store, guest);
    const sessionNames = hydrated.sessions.map((s) => s.name);

    if (guest.is_checked_in) {
      return {
        ok: false,
        reason: "ALREADY_CHECKED_IN",
        ticket: {
          guestId: guest.id,
          guestName: guest.full_name,
          salutation: guest.salutation,
          sessions: sessionNames,
          checkedInPax: guest.checked_in_pax,
          maxPax: guest.max_pax,
          checkedInAt: guest.checked_in_at ?? new Date().toISOString(),
          venueName: event?.venue_name ?? "",
          method: params.method,
        },
      };
    }

    const now = new Date().toISOString();
    const safePax = Math.min(Math.max(Math.round(params.pax), 1), guest.max_pax);
    guest.is_checked_in = true;
    guest.checked_in_at = now;
    guest.checked_in_pax = safePax;
    guest.updated_at = now;

    store.checkin_logs.unshift({
      id: crypto.randomUUID(),
      event_id: guest.event_id,
      guest_id: guest.id,
      method: params.method,
      pax_entered: safePax,
      device_hash: params.deviceHash ?? null,
      verified_by: params.verifiedBy ?? null,
      created_at: now,
    });

    this.persistStore(store);

    return {
      ok: true,
      ticket: {
        guestId: guest.id,
        guestName: guest.full_name,
        salutation: guest.salutation,
        sessions: sessionNames,
        checkedInPax: safePax,
        maxPax: guest.max_pax,
        checkedInAt: now,
        venueName: event?.venue_name ?? "",
        method: params.method,
      },
    };
  }

  async getAdminSnapshot(eventId: string = DEFAULT_EVENT_ID): Promise<AdminDashboardSnapshot> {
    const store = this.loadStore();
    const event =
      store.events.find((e) => e.id === eventId) ?? store.events[0];
    const sessions = store.event_sessions
      .filter((s) => s.event_id === event.id)
      .sort((a, b) => a.sort_order - b.sort_order);
    const rundown = store.rundown_items
      .filter((r) => r.event_id === event.id)
      .sort((a, b) => a.sort_order - b.sort_order);
    const guests = store.guests
      .filter((g) => g.event_id === event.id)
      .map((g) => this.hydrateGuest(store, g))
      .sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));

    const guestNameMap = new Map(guests.map((g) => [g.id, g.full_name]));

    const songRequests = store.song_requests
      .filter((sr) => sr.event_id === event.id)
      .map((sr) => ({ ...sr, guest_name: guestNameMap.get(sr.guest_id) ?? "Tamu" }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    const checkinLogs = store.checkin_logs
      .filter((log) => log.event_id === event.id)
      .map((log) => ({ ...log, guest_name: guestNameMap.get(log.guest_id) ?? "Tamu" }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    const stats = {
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
    };

    return {
      storageMode: this.mode,
      event: { ...event },
      phase: resolveEventPhase(event, sessions),
      sessions,
      rundown,
      guests,
      songRequests,
      checkinLogs,
      stats,
    };
  }

  async createGuest(
    eventId: string,
    input: CreateGuestInput
  ): Promise<GuestWithSessions> {
    const store = this.loadStore();
    const now = new Date().toISOString();
    const existingTokens = new Set(store.guests.map((g) => g.invite_token));
    let token = generateInviteToken(input.full_name.split(/\s+/)[0]);
    while (existingTokens.has(token)) {
      token = generateInviteToken(input.full_name.split(/\s+/)[0]);
    }

    const validSessionIds = store.event_sessions
      .filter((s) => s.event_id === eventId && input.session_ids.includes(s.id))
      .map((s) => s.id);
    const assignedSessionIds =
      validSessionIds.length > 0
        ? validSessionIds
        : store.event_sessions.filter((s) => s.event_id === eventId).map((s) => s.id);

    const guest: GuestRecord = {
      id: crypto.randomUUID(),
      event_id: eventId,
      invite_token: token,
      full_name: input.full_name.trim(),
      salutation: input.salutation?.trim() || "Bapak/Ibu/Saudara/i",
      phone_number: input.phone_number?.trim() || null,
      group_label: input.group_label?.trim() || null,
      max_pax: Math.max(1, Math.min(20, Math.round(input.max_pax))),
      device_hash: null,
      device_locked_at: null,
      rsvp_status: "PENDING",
      rsvp_pax: 0,
      rsvp_message: null,
      rsvp_updated_at: null,
      is_checked_in: false,
      checked_in_at: null,
      checked_in_pax: 0,
      created_at: now,
      updated_at: now,
    };

    store.guests.push(guest);
    for (const sid of assignedSessionIds) {
      store.guest_sessions.push({ guest_id: guest.id, session_id: sid });
    }
    this.persistStore(store);

    return this.hydrateGuest(store, guest);
  }

  async importGuests(
    eventId: string,
    inputs: CreateGuestInput[]
  ): Promise<{ created: GuestWithSessions[]; skipped: number }> {
    const store = this.loadStore();
    const existingNames = new Set(
      store.guests
        .filter((g) => g.event_id === eventId)
        .map((g) => g.full_name.trim().toLowerCase())
    );
    const created: GuestWithSessions[] = [];
    let skipped = 0;

    for (const item of inputs) {
      const cleanName = item.full_name.trim();
      if (!cleanName || existingNames.has(cleanName.toLowerCase())) {
        skipped++;
        continue;
      }
      const added = await this.createGuest(eventId, item);
      existingNames.add(cleanName.toLowerCase());
      created.push(added);
    }

    return { created, skipped };
  }

  async updateGuest(
    guestId: string,
    patch: UpdateGuestInput
  ): Promise<GuestWithSessions | null> {
    const store = this.loadStore();
    const guest = store.guests.find((g) => g.id === guestId);
    if (!guest) return null;

    if (patch.full_name !== undefined) guest.full_name = patch.full_name.trim();
    if (patch.salutation !== undefined) {
      guest.salutation = patch.salutation.trim() || "Bapak/Ibu/Saudara/i";
    }
    if (patch.phone_number !== undefined) {
      guest.phone_number = patch.phone_number?.trim() || null;
    }
    if (patch.group_label !== undefined) {
      guest.group_label = patch.group_label?.trim() || null;
    }
    if (patch.max_pax !== undefined) {
      guest.max_pax = Math.max(1, Math.min(20, Math.round(patch.max_pax)));
      if (guest.rsvp_pax > guest.max_pax) {
        guest.rsvp_pax = guest.max_pax;
      }
      if (guest.checked_in_pax > guest.max_pax) {
        guest.checked_in_pax = guest.max_pax;
      }
    }
    if (patch.session_ids !== undefined) {
      const validIds = store.event_sessions
        .filter((s) => s.event_id === guest.event_id && patch.session_ids!.includes(s.id))
        .map((s) => s.id);
      if (validIds.length > 0) {
        store.guest_sessions = store.guest_sessions.filter((l) => l.guest_id !== guest.id);
        for (const sid of validIds) {
          store.guest_sessions.push({ guest_id: guest.id, session_id: sid });
        }
      }
    }
    guest.updated_at = new Date().toISOString();
    this.persistStore(store);
    return this.hydrateGuest(store, guest);
  }

  async deleteGuest(guestId: string): Promise<boolean> {
    const store = this.loadStore();
    const idx = store.guests.findIndex((g) => g.id === guestId);
    if (idx === -1) return false;
    store.guests.splice(idx, 1);
    store.guest_sessions = store.guest_sessions.filter((l) => l.guest_id !== guestId);
    store.song_requests = store.song_requests.filter((sr) => sr.guest_id !== guestId);
    store.checkin_logs = store.checkin_logs.filter((cl) => cl.guest_id !== guestId);
    this.persistStore(store);
    return true;
  }

  async updatePhaseOverride(
    eventId: string,
    phaseOverride: PhaseOverride
  ): Promise<EventRecord> {
    const store = this.loadStore();
    const event = store.events.find((e) => e.id === eventId) ?? store.events[0];
    event.phase_override = phaseOverride;
    event.updated_at = new Date().toISOString();
    this.persistStore(store);
    return { ...event };
  }

  async updateRundownItem(
    itemId: string,
    patch: Partial<Pick<RundownItem, "title" | "start_time" | "end_time" | "notes">>
  ): Promise<RundownItem | null> {
    const store = this.loadStore();
    const item = store.rundown_items.find((r) => r.id === itemId);
    if (!item) return null;
    if (patch.title !== undefined) item.title = patch.title.trim();
    if (patch.start_time !== undefined) item.start_time = patch.start_time;
    if (patch.end_time !== undefined) item.end_time = patch.end_time;
    if (patch.notes !== undefined) item.notes = patch.notes;
    this.persistStore(store);
    return { ...item };
  }

  async getSongRequests(eventId: string = DEFAULT_EVENT_ID): Promise<SongRequestRecord[]> {
    const store = this.loadStore();
    const guestMap = new Map(store.guests.map((g) => [g.id, g.full_name]));
    return store.song_requests
      .filter((sr) => sr.event_id === eventId)
      .map((sr) => ({ ...sr, guest_name: guestMap.get(sr.guest_id) ?? "Tamu" }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
}
