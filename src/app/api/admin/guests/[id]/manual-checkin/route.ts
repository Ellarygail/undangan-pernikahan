import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

const manualSchema = z.object({
  pax: z.number().int().min(1).max(20),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }

  const { id } = await context.params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = manualSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Masukkan jumlah tamu yang valid." }, { status: 400 });
  }

  const repo = getRepository();
  const guest = await repo.getGuestById(id);
  if (!guest) {
    return NextResponse.json({ message: "Tamu tidak ditemukan." }, { status: 404 });
  }

  const result = await repo.atomicCheckin({
    guestId: guest.id,
    pax: Math.min(Math.max(parsed.data.pax, 1), guest.max_pax),
    method: "ADMIN_MANUAL",
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        code: "ALREADY_CHECKED_IN",
        message: "Tamu ini sudah tercatat check-in sebelumnya.",
        ticket: result.ticket,
      },
      { status: 409 }
    );
  }

  emitAdminEvent({
    type: "attendance",
    timestamp: new Date().toISOString(),
    message: `${guest.full_name} check-in manual oleh ${session.name} (${result.ticket?.checkedInPax ?? 1} org)`,
  });

  return NextResponse.json({ ok: true, ticket: result.ticket }, { status: 200 });
}
