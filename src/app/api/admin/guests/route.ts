import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

const createGuestSchema = z.object({
  full_name: z.string().min(2).max(150),
  salutation: z.string().max(50).optional(),
  phone_number: z.string().max(25).optional().nullable(),
  group_label: z.string().max(80).optional().nullable(),
  max_pax: z.number().int().min(1).max(20),
  session_ids: z.array(z.string().min(1)).min(1),
});

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }
  if (session.role !== "HOST") {
    return NextResponse.json(
      { message: "Hanya pemilik acara (Host) yang dapat menambah daftar tamu." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = createGuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Lengkapi nama tamu, kuota, dan minimal satu sesi." },
      { status: 400 }
    );
  }

  const repo = getRepository();
  const event = await repo.getDefaultEvent();
  const guest = await repo.createGuest(event.id, parsed.data);

  emitAdminEvent({
    type: "guest",
    timestamp: new Date().toISOString(),
    message: `Tamu baru ditambahkan: ${guest.full_name}`,
  });

  return NextResponse.json({ guest }, { status: 201 });
}
