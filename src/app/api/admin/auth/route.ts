import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  checkRateLimit,
  createAdminSession,
  getClientIp,
  getExpectedAdminPin,
  isUsingDefaultPins,
  safeEqual,
  verifyAdminSession,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  role: z.enum(["HOST", "COMMITTEE"]),
  pin: z.string().min(4).max(32),
});

export async function GET() {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  return NextResponse.json(
    {
      authenticated: Boolean(session),
      session,
      demoPinsHint: isUsingDefaultPins(),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`admin-auth:${ip}`, 8, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        message: `Terlalu banyak percobaan PIN. Coba kembali dalam ${limit.retryAfterSec} detik.`,
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Pilih peran dan masukkan PIN dengan benar." }, { status: 400 });
  }

  const expectedPin = getExpectedAdminPin(parsed.data.role);
  if (!safeEqual(parsed.data.pin.trim(), expectedPin)) {
    return NextResponse.json(
      { message: "PIN tidak sesuai untuk peran yang dipilih." },
      { status: 401 }
    );
  }

  const token = createAdminSession(parsed.data.role);
  const response = NextResponse.json(
    {
      authenticated: true,
      session: {
        role: parsed.data.role,
        name: parsed.data.role === "HOST" ? "Mempelai (Host)" : "Panitia Meja Tamu",
      },
    },
    { status: 200 }
  );

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.url.startsWith("https://");

  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false }, { status: 200 });
  response.cookies.delete(ADMIN_COOKIE_NAME);
  return response;
}
