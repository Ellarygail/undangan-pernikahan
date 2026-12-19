import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { loadInviteWithDeviceCheck } from "@/lib/invite-service";
import { generateDeviceToken, getDeviceCookieName } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cookieStore = await cookies();
  const cookieName = getDeviceCookieName(token);
  const existingCookie = cookieStore.get(cookieName)?.value ?? null;
  const userAgent = request.headers.get("user-agent");

  const result = await loadInviteWithDeviceCheck({
    token,
    deviceCookie: existingCookie,
    userAgent,
    bindIfUnlocked: true,
    newToken: existingCookie ?? generateDeviceToken(),
  });

  if (result.status === "NOT_FOUND") {
    return NextResponse.json(
      { code: "NOT_FOUND", message: "Tautan undangan tidak ditemukan." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (result.status === "DEVICE_LOCKED") {
    return NextResponse.json(
      {
        code: "DEVICE_LOCKED",
        message: "Undangan ini sudah dibuka pada perangkat lain.",
        meta: result.lockedMeta,
      },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const response = NextResponse.json(result.payload, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");

  if (result.newDeviceTokenToSet) {
    response.cookies.set(cookieName, result.newDeviceTokenToSet, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 180, // 180 days
    });
  }

  return response;
}
