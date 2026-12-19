export type PhaseOverride = "AUTO" | "PRE_EVENT" | "LIVE_EVENT" | "POST_EVENT";
export type EventPhase = "PRE_EVENT" | "LIVE_EVENT" | "POST_EVENT";
export type RsvpStatus = "PENDING" | "ATTENDING" | "DECLINED";
export type CheckinMethod = "QR_SELF_SCAN" | "ADMIN_MANUAL";
export type AdminRole = "HOST" | "COMMITTEE";

export interface DigitalGiftItem {
  id: string;
  type: "bank" | "ewallet" | "qris";
  provider: string;
  account_name: string;
  account_number: string;
  qris_image_url?: string;
  note?: string;
}

export interface DressCodeSwatch {
  name: string;
  hex: string;
}

export interface DressCodeInfo {
  summary?: string;
  swatches?: DressCodeSwatch[];
  note?: string;
}

export interface EventRecord {
  id: string;
  slug: string;
  couple_names: string;
  event_date: string;
  timezone: string;
  phase_override: PhaseOverride;
  venue_name: string;
  venue_address: string;
  venue_lat: number;
  venue_lng: number;
  venue_qr_secret: string;
  whatsapp_rsvp_number: string;
  bg_music_url: string | null;
  digital_gifts: DigitalGiftItem[];
  dress_code: DressCodeInfo;
  thank_you_message: string | null;
  created_at: string;
  updated_at: string;
}

/** Public-safe version of EventRecord without venue_qr_secret */
export type PublicEventRecord = Omit<EventRecord, "venue_qr_secret">;

export interface EventSession {
  id: string;
  event_id: string;
  name: string;
  start_time: string;
  end_time: string;
  location_detail: string | null;
  sort_order: number;
}

export interface RundownItem {
  id: string;
  event_id: string;
  session_id: string | null;
  title: string;
  start_time: string;
  end_time: string;
  notes: string | null;
  sort_order: number;
}

export interface GuestRecord {
  id: string;
  event_id: string;
  invite_token: string;
  full_name: string;
  salutation: string;
  phone_number: string | null;
  group_label: string | null;
  max_pax: number;
  device_hash: string | null;
  device_locked_at: string | null;
  rsvp_status: RsvpStatus;
  rsvp_pax: number;
  rsvp_message: string | null;
  rsvp_updated_at: string | null;
  is_checked_in: boolean;
  checked_in_at: string | null;
  checked_in_pax: number;
  created_at: string;
  updated_at: string;
}

export interface GuestWithSessions extends GuestRecord {
  session_ids: string[];
  sessions: EventSession[];
  manual_code: string;
}

export interface SongRequestRecord {
  id: string;
  event_id: string;
  guest_id: string;
  guest_name?: string;
  song_title: string;
  artist_name: string | null;
  created_at: string;
}

export interface CheckinLogRecord {
  id: string;
  event_id: string;
  guest_id: string;
  guest_name?: string;
  method: CheckinMethod;
  pax_entered: number;
  device_hash: string | null;
  verified_by: string | null;
  created_at: string;
}

export interface GalleryPhotoRecord {
  id: string;
  event_id: string;
  image_url: string;
  blur_data_url: string | null;
  aspect_ratio: string;
  caption: string | null;
  sort_order: number;
}

export interface AdminUserRecord {
  id: string;
  event_id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  created_at: string;
}

export interface GuestInvitePayload {
  event: PublicEventRecord;
  guest: {
    id: string;
    invite_token: string;
    full_name: string;
    salutation: string;
    group_label: string | null;
    max_pax: number;
    rsvp_status: RsvpStatus;
    rsvp_pax: number;
    rsvp_message: string | null;
    rsvp_updated_at: string | null;
    is_checked_in: boolean;
    checked_in_at: string | null;
    checked_in_pax: number;
    manual_code: string;
  };
  sessions: EventSession[];
  rundown: RundownItem[];
  gallery: GalleryPhotoRecord[];
  songRequests: SongRequestRecord[];
  phase: EventPhase;
  activeRundownId: string | null;
  serverTime: string;
}

export interface CheckinTicketPayload {
  guestId: string;
  guestName: string;
  salutation: string;
  sessions: string[];
  checkedInPax: number;
  maxPax: number;
  checkedInAt: string;
  venueName: string;
  method: CheckinMethod;
}

export interface CheckinResult {
  ok: boolean;
  reason?: "NOT_FOUND" | "ALREADY_CHECKED_IN";
  ticket?: CheckinTicketPayload;
}

export interface WeatherForecast {
  source: "open_meteo" | "seasonal_estimate" | "unavailable";
  locationLabel: string;
  targetTimeLabel: string;
  temperatureC: number | null;
  precipitationProbability: number | null;
  conditionLabel: string;
  note: string;
  fetchedAt: string;
}

export interface AdminDashboardSnapshot {
  storageMode: "supabase" | "local";
  event: EventRecord;
  phase: EventPhase;
  sessions: EventSession[];
  rundown: RundownItem[];
  guests: GuestWithSessions[];
  songRequests: SongRequestRecord[];
  checkinLogs: CheckinLogRecord[];
  stats: {
    totalGuests: number;
    totalQuotaPax: number;
    rsvpAttendingCount: number;
    rsvpAttendingPax: number;
    rsvpDeclinedCount: number;
    rsvpPendingCount: number;
    checkedInGuests: number;
    checkedInPax: number;
    lockedDevices: number;
  };
}

export interface CreateGuestInput {
  full_name: string;
  salutation?: string;
  phone_number?: string | null;
  group_label?: string | null;
  max_pax: number;
  session_ids: string[];
}

export type UpdateGuestInput = Partial<CreateGuestInput>;

export interface RsvpUpdateInput {
  status: "ATTENDING" | "DECLINED";
  pax: number;
  message?: string | null;
  songTitle?: string | null;
  artistName?: string | null;
}

export interface AdminStreamEvent {
  type: "attendance" | "rsvp" | "phase" | "guest" | "device_reset" | "rundown";
  timestamp: string;
  message: string;
}
