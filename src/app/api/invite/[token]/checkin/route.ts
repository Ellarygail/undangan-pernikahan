import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import {
  checkRateLimit,
  getClientIp,
  getDeviceCookieName,
  hashDeviceToken,
  safeEqual,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const checkinSchema = z.object({
  venueQrSecret: z.string().min(1).max(200),
  pax: z.number().int().min(1).max(20).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const ip = getClientIp(request);
  const limit = checkRateLimit(`checkin:${token}:${ip}`, 15, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        message: `Terlalu banyak percobaan check-in. Coba kembali dalam ${limit.retryAfterSec} detik.`,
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

  const parsed = checkinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Kode QR meja tamu wajib diisi." },
      { status: 400 }
    );
  }

  const repo = getRepository();
  const invite = await repo.getInviteContextByToken(token);
  if (!invite) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Undangan tidak ditemukan." }, { status: 404 });
  }

  const { event, guest } = invite;

  // Validate device hash if locked
  let incomingHash: string | null = null;
  if (guest.device_hash) {
    const cookieStore = await cookies();
    const deviceCookie = cookieStore.get(getDeviceCookieName(token))?.value;
    incomingHash = deviceCookie
      ? hashDeviceToken(deviceCookie, request.headers.get("user-agent"))
      : null;
    if (!incomingHash || !safeEqual(guest.device_hash, incomingHash)) {
      return NextResponse.json(
        {
          code: "DEVICE_LOCKED",
          message: "Check-in hanya dapat dilakukan dari perangkat yang terikat pada undangan ini.",
        },
        { status: 403 }
      );
    }
  }

  // Validate reception QR secret
  const submittedSecret = parsed.data.venueQrSecret.trim();
  if (!safeEqual(submittedSecret, event.venue_qr_secret)) {
    return NextResponse.json(
      {
        code: "INVALID_QR",
        message: "Kode QR tidak cocok dengan meja penerima tamu acara ini.",
      },
      { status: 400 }
    );
  }

  const requestedPax = parsed.data.pax ?? (guest.rsvp_pax > 0 ? guest.rsvp_pax : guest.max_pax);
  const result = await repo.atomicCheckin({
    guestId: guest.id,
    pax: Math.min(Math.max(requestedPax, 1), guest.max_pax),
    method: "QR_SELF_SCAN",
    deviceHash: incomingHash ?? guest.device_hash,
  });

  if (!result.ok) {
    if (result.reason === "ALREADY_CHECKED_IN") {
      return NextResponse.json(
        {
          code: "ALREADY_CHECKED_IN",
          message: "Undangan ini sudah digunakan untuk check-in sebelumnya.",
          ticket: result.ticket,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      { code: "CHECKIN_FAILED", message: "Check-in tidak dapat diproses." },
      { status: 400 }
    );
  }

  emitAdminEvent({
    type: "attendance",
    timestamp: new Date().toISOString(),
    message: `${guest.full_name} check-in via QR (${result.ticket?.checkedInPax ?? 1} org)`,
  });

  return NextResponse.json(
    { ok: true, ticket: result.ticket },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
