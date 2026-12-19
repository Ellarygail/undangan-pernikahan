import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import { buildRsvpWhatsappUrl } from "@/lib/format";
import {
  checkRateLimit,
  getClientIp,
  getDeviceCookieName,
  hashDeviceToken,
  safeEqual,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const rsvpSchema = z.object({
  status: z.enum(["ATTENDING", "DECLINED"]),
  pax: z.number().int().min(0).max(20),
  message: z.string().max(600).optional().nullable(),
  songTitle: z.string().max(150).optional().nullable(),
  artistName: z.string().max(150).optional().nullable(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const ip = getClientIp(request);
  const limit = checkRateLimit(`rsvp:${token}:${ip}`, 10, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        message: `Terlalu banyak percobaan. Silakan coba lagi dalam ${limit.retryAfterSec} detik.`,
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "INVALID_JSON", message: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = rsvpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Periksa kembali isian konfirmasi kehadiran Anda." },
      { status: 400 }
    );
  }

  const repo = getRepository();
  const invite = await repo.getInviteContextByToken(token);
  if (!invite) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Undangan tidak ditemukan." }, { status: 404 });
  }

  const { event, guest, sessions } = invite;

  // Verify device binding if already locked
  if (guest.device_hash) {
    const cookieStore = await cookies();
    const deviceCookie = cookieStore.get(getDeviceCookieName(token))?.value;
    const incomingHash = deviceCookie
      ? hashDeviceToken(deviceCookie, request.headers.get("user-agent"))
      : "";
    if (!deviceCookie || !safeEqual(guest.device_hash, incomingHash)) {
      return NextResponse.json(
        { code: "DEVICE_LOCKED", message: "Undangan ini terikat pada perangkat lain." },
        { status: 403 }
      );
    }
  }

  if (parsed.data.status === "ATTENDING") {
    if (parsed.data.pax < 1 || parsed.data.pax > guest.max_pax) {
      return NextResponse.json(
        {
          code: "PAX_OUT_OF_RANGE",
          message: `Jumlah tamu harus antara 1 sampai ${guest.max_pax} orang sesuai kuota undangan Anda.`,
        },
        { status: 400 }
      );
    }
  }

  const { guest: updated, songRequest } = await repo.updateRsvp(guest.id, {
    status: parsed.data.status,
    pax: parsed.data.status === "ATTENDING" ? parsed.data.pax : 0,
    message: parsed.data.message,
    songTitle: parsed.data.songTitle,
    artistName: parsed.data.artistName,
  });

  emitAdminEvent({
    type: "rsvp",
    timestamp: new Date().toISOString(),
    message: `${updated.full_name} mengisi RSVP: ${
      updated.rsvp_status === "ATTENDING"
        ? `Hadir (${updated.rsvp_pax} org)`
        : "Berhalangan"
    }`,
  });

  const whatsappUrl = buildRsvpWhatsappUrl({
    whatsappNumber: event.whatsapp_rsvp_number,
    coupleNames: event.couple_names,
    guestName: updated.full_name,
    salutation: updated.salutation,
    status: updated.rsvp_status,
    pax: updated.rsvp_pax,
    sessions: sessions.map((s) => s.name),
    message: updated.rsvp_message,
    songTitle: songRequest?.song_title,
    artistName: songRequest?.artist_name,
  });

  return NextResponse.json(
    {
      guest: {
        rsvp_status: updated.rsvp_status,
        rsvp_pax: updated.rsvp_pax,
        rsvp_message: updated.rsvp_message,
        rsvp_updated_at: updated.rsvp_updated_at,
      },
      songRequest,
      whatsappUrl,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
