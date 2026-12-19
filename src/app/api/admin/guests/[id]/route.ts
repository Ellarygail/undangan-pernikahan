import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

const updateGuestSchema = z.object({
  full_name: z.string().min(2).max(150).optional(),
  salutation: z.string().max(50).optional(),
  phone_number: z.string().max(25).optional().nullable(),
  group_label: z.string().max(80).optional().nullable(),
  max_pax: z.number().int().min(1).max(20).optional(),
  session_ids: z.array(z.string().min(1)).min(1).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }
  if (session.role !== "HOST") {
    return NextResponse.json(
      { message: "Hanya pemilik acara (Host) yang dapat mengubah data tamu." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = updateGuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Periksa kembali perubahan data tamu." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const repo = getRepository();
  const updated = await repo.updateGuest(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ message: "Data tamu tidak ditemukan." }, { status: 404 });
  }

  emitAdminEvent({
    type: "guest",
    timestamp: new Date().toISOString(),
    message: `Data tamu diperbarui: ${updated.full_name}`,
  });

  return NextResponse.json({ ok: true, guest: updated }, { status: 200 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }
  if (session.role !== "HOST") {
    return NextResponse.json(
      { message: "Hanya pemilik acara (Host) yang dapat menghapus tamu." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const repo = getRepository();
  const existing = await repo.getGuestById(id);
  if (!existing) {
    return NextResponse.json({ message: "Data tamu tidak ditemukan." }, { status: 404 });
  }

  const deleted = await repo.deleteGuest(id);
  if (!deleted) {
    return NextResponse.json({ message: "Gagal menghapus tamu." }, { status: 400 });
  }

  emitAdminEvent({
    type: "guest",
    timestamp: new Date().toISOString(),
    message: `Tamu dihapus: ${existing.full_name}`,
  });

  return NextResponse.json({ ok: true }, { status: 200 });
}
