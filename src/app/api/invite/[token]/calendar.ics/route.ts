import { createEvents, type EventAttributes } from "ics";
import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

function toDateArray(isoString: string): [number, number, number, number, number] {
  const d = new Date(isoString);
  return [
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
  ];
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const repo = getRepository();
  const invite = await repo.getInviteContextByToken(token);

  if (!invite) {
    return NextResponse.json({ message: "Undangan tidak ditemukan." }, { status: 404 });
  }

  const { event, guest, sessions } = invite;
  const items: EventAttributes[] = sessions.map((session) => ({
    uid: `${session.id}-${guest.invite_token}@atelier-invite`,
    title: `${session.name} — ${event.couple_names}`,
    start: toDateArray(session.start_time),
    startInputType: "utc",
    end: toDateArray(session.end_time),
    endInputType: "utc",
    location: `${event.venue_name}${session.location_detail ? ` (${session.location_detail})` : ""}, ${event.venue_address}`,
    geo: { lat: event.venue_lat, lon: event.venue_lng },
    description: `Undangan pribadi atas nama ${guest.salutation} ${guest.full_name} (kuota ${guest.max_pax} orang).`,
    status: "CONFIRMED",
  }));

  if (items.length === 0) {
    return NextResponse.json({ message: "Tidak ada sesi tersedia." }, { status: 404 });
  }

  const { error, value } = createEvents(items);
  if (error || !value) {
    return NextResponse.json(
      { message: "Gagal membuat berkas kalender." },
      { status: 500 }
    );
  }

  const fileSlug = event.slug.replace(/[^a-z0-9-]/gi, "-");
  return new NextResponse(value, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="undangan-${fileSlug}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
