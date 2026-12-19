import type {
  AdminDashboardSnapshot,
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
import { LocalJsonRepository } from "./local-repo";
import { SupabaseRepository } from "./supabase-repo";

export interface InviteContextData {
  event: EventRecord;
  guest: GuestRecord;
  sessions: EventSession[];
  rundown: RundownItem[];
  gallery: GalleryPhotoRecord[];
  songRequests: SongRequestRecord[];
}

export interface AtelierRepository {
  readonly mode: "supabase" | "local";
  getDefaultEvent(): Promise<EventRecord>;
  getEventById(eventId: string): Promise<EventRecord | null>;
  getInviteContextByToken(token: string): Promise<InviteContextData | null>;
  getGuestById(guestId: string): Promise<GuestWithSessions | null>;
  bindDeviceHash(guestId: string, deviceHash: string): Promise<GuestRecord>;
  resetDeviceLock(guestId: string): Promise<GuestRecord | null>;
  updateRsvp(
    guestId: string,
    input: RsvpUpdateInput
  ): Promise<{ guest: GuestRecord; songRequest: SongRequestRecord | null }>;
  atomicCheckin(params: {
    guestId: string;
    pax: number;
    method: CheckinMethod;
    deviceHash?: string | null;
    verifiedBy?: string | null;
  }): Promise<CheckinResult>;
  getAdminSnapshot(eventId?: string): Promise<AdminDashboardSnapshot>;
  createGuest(eventId: string, input: CreateGuestInput): Promise<GuestWithSessions>;
  updateGuest(guestId: string, patch: UpdateGuestInput): Promise<GuestWithSessions | null>;
  deleteGuest(guestId: string): Promise<boolean>;
  importGuests(
    eventId: string,
    inputs: CreateGuestInput[]
  ): Promise<{ created: GuestWithSessions[]; skipped: number }>;
  updatePhaseOverride(eventId: string, phaseOverride: PhaseOverride): Promise<EventRecord>;
  updateRundownItem(
    itemId: string,
    patch: Partial<Pick<RundownItem, "title" | "start_time" | "end_time" | "notes">>
  ): Promise<RundownItem | null>;
  getSongRequests(eventId?: string): Promise<SongRequestRecord[]>;
}

let cachedRepo: AtelierRepository | null = null;

export function getRepository(): AtelierRepository {
  if (cachedRepo) return cachedRepo;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (supabaseUrl && serviceKey) {
    cachedRepo = new SupabaseRepository(supabaseUrl, serviceKey);
  } else {
    cachedRepo = new LocalJsonRepository();
  }
  return cachedRepo;
}
