import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

const importSchema = z.object({
  rows: z
    .array(
      z.object({
        full_name: z.string().min(2).max(150),
        salutation: z.string().max(50).optional(),
        phone_number: z.string().max(25).optional().nullable(),
        group_label: z.string().max(80).optional().nullable(),
        max_pax: z.number().int().min(1).max(20),
        session_names: z.string().optional(),
      })
    )
    .min(1)
    .max(500),
});

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }
  if (session.role !== "HOST") {
    return NextResponse.json(
      { message: "Hanya pemilik acara (Host) yang dapat mengimpor tamu CSV." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Data CSV tidak valid." }, { status: 400 });
  }

  const repo = getRepository();
  const snapshot = await repo.getAdminSnapshot();

  const inputs = parsed.data.rows.map((row) => {
    const tokens = (row.session_names ?? "")
      .toLowerCase()
      .split(/[;|+]/)
      .map((t) => t.trim())
      .filter(Boolean);

    let matchedIds = snapshot.sessions
      .filter((s) =>
        tokens.some((tok) => s.name.toLowerCase().includes(tok))
      )
      .map((s) => s.id);

    if (matchedIds.length === 0) {
      matchedIds = snapshot.sessions.map((s) => s.id);
    }

    return {
      full_name: row.full_name,
      salutation: row.salutation || "Bapak/Ibu/Saudara/i",
      phone_number: row.phone_number || null,
      group_label: row.group_label || null,
      max_pax: row.max_pax,
      session_ids: matchedIds,
    };
  });

  const result = await repo.importGuests(snapshot.event.id, inputs);

  emitAdminEvent({
    type: "guest",
    timestamp: new Date().toISOString(),
    message: `Impor CSV selesai: ${result.created.length} tamu ditambahkan`,
  });

  return NextResponse.json(
    { createdCount: result.created.length, skipped: result.skipped, created: result.created },
    { status: 201 }
  );
}
