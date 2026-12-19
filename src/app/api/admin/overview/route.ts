import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }

  const repo = getRepository();
  const snapshot = await repo.getAdminSnapshot();

  return NextResponse.json(
    { ...snapshot, currentRole: session.role },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
