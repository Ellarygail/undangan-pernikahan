import { getRepository } from "./db/repository";
import { resolveActiveRundownId, resolveEventPhase } from "./phase";
import { getManualCheckinCode, hashDeviceToken, safeEqual } from "./security";
import type { EventRecord, GuestInvitePayload, PublicEventRecord } from "./types";

export function sanitizeEvent(event: EventRecord): PublicEventRecord {
  const { venue_qr_secret: _secret, ...rest } = event;
  void _secret;
  return rest;
}

export interface InviteGateResult {
  status: "NOT_FOUND" | "DEVICE_LOCKED" | "OK";
  payload?: GuestInvitePayload;
  lockedMeta?: {
    guestName: string;
    salutation: string;
    coupleNames: string;
    whatsappNumber: string;
    inviteToken: string;
  };
  newDeviceTokenToSet?: string;
}

export async function loadInviteWithDeviceCheck(params: {
  token: string;
  deviceCookie?: string | null;
  userAgent?: string | null;
  bindIfUnlocked: boolean;
  newToken?: string;
}): Promise<InviteGateResult> {
  const repo = getRepository();
  const context = await repo.getInviteContextByToken(params.token);
  if (!context) {
    return { status: "NOT_FOUND" };
  }

  const { event, guest, sessions, rundown, gallery, songRequests } = context;

  // Check device lock status (FR-01)
  if (guest.device_hash) {
    if (!params.deviceCookie) {
      return {
        status: "DEVICE_LOCKED",
        lockedMeta: {
          guestName: guest.full_name,
          salutation: guest.salutation,
          coupleNames: event.couple_names,
          whatsappNumber: event.whatsapp_rsvp_number,
          inviteToken: guest.invite_token,
        },
      };
    }

    const incomingHash = hashDeviceToken(params.deviceCookie, params.userAgent);
    if (!safeEqual(guest.device_hash, incomingHash)) {
      return {
        status: "DEVICE_LOCKED",
        lockedMeta: {
          guestName: guest.full_name,
          salutation: guest.salutation,
          coupleNames: event.couple_names,
          whatsappNumber: event.whatsapp_rsvp_number,
          inviteToken: guest.invite_token,
        },
      };
    }
  } else if (params.bindIfUnlocked && params.newToken) {
    const hash = hashDeviceToken(params.newToken, params.userAgent);
    await repo.bindDeviceHash(guest.id, hash);
  }

  const now = new Date();
  const phase = resolveEventPhase(event, sessions, now);
  const activeRundownId = resolveActiveRundownId(rundown, phase, now);

  return {
    status: "OK",
    newDeviceTokenToSet: !guest.device_hash && params.bindIfUnlocked ? params.newToken : undefined,
    payload: {
      event: sanitizeEvent(event),
      guest: {
        id: guest.id,
        invite_token: guest.invite_token,
        full_name: guest.full_name,
        salutation: guest.salutation,
        group_label: guest.group_label,
        max_pax: guest.max_pax,
        rsvp_status: guest.rsvp_status,
        rsvp_pax: guest.rsvp_pax,
        rsvp_message: guest.rsvp_message,
        rsvp_updated_at: guest.rsvp_updated_at,
        is_checked_in: guest.is_checked_in,
        checked_in_at: guest.checked_in_at,
        checked_in_pax: guest.checked_in_pax,
        manual_code: getManualCheckinCode(guest.invite_token),
      },
      sessions,
      rundown,
      gallery,
      songRequests,
      phase,
      activeRundownId,
      serverTime: now.toISOString(),
    },
  };
}
