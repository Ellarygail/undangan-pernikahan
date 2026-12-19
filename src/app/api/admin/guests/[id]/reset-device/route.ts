import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }

  const { id } = await context.params;
  const repo = getRepository();
  const updated = await repo.resetDeviceLock(id);

  if (!updated) {
    return NextResponse.json({ message: "Data tamu tidak ditemukan." }, { status: 404 });
  }

  emitAdminEvent({
    type: "device_reset",
    timestamp: new Date().toISOString(),
    message: `Kunci perangkat direset untuk ${updated.full_name}`,
  });

  return NextResponse.json({ ok: true, guest: updated }, { status: 200 });
}
