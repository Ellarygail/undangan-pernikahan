import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emitAdminEvent } from "@/lib/db/events-bus";
import { getRepository } from "@/lib/db/repository";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

const phaseSchema = z.object({
  phase_override: z.enum(["AUTO", "PRE_EVENT", "LIVE_EVENT", "POST_EVENT"]).optional(),
  rundown_update: z
    .object({
      id: z.string().min(1),
      title: z.string().min(2).max(150),
      start_time: z.string().datetime({ offset: true }).optional(),
      end_time: z.string().datetime({ offset: true }).optional(),
      notes: z.string().max(400).optional().nullable(),
    })
    .optional(),
});

export async function PATCH(request: Request) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = phaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Periksa kembali pilihan fase acara." }, { status: 400 });
  }

  const repo = getRepository();
  const event = await repo.getDefaultEvent();

  let updatedEvent = event;
  if (parsed.data.phase_override) {
    updatedEvent = await repo.updatePhaseOverride(event.id, parsed.data.phase_override);
    emitAdminEvent({
      type: "phase",
      timestamp: new Date().toISOString(),
      message: `Mode undangan diubah ke ${parsed.data.phase_override}`,
    });
  }

  let updatedRundown = null;
  if (parsed.data.rundown_update) {
    updatedRundown = await repo.updateRundownItem(parsed.data.rundown_update.id, {
      title: parsed.data.rundown_update.title,
      ...(parsed.data.rundown_update.start_time
        ? { start_time: parsed.data.rundown_update.start_time }
        : {}),
      ...(parsed.data.rundown_update.end_time
        ? { end_time: parsed.data.rundown_update.end_time }
        : {}),
      notes: parsed.data.rundown_update.notes ?? null,
    });
    emitAdminEvent({
      type: "rundown",
      timestamp: new Date().toISOString(),
      message: `Rundown diperbarui: ${parsed.data.rundown_update.title}`,
    });
  }

  return NextResponse.json(
    { ok: true, event: updatedEvent, rundownItem: updatedRundown },
    { status: 200 }
  );
}
