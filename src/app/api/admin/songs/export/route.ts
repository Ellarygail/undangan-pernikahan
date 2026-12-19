import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { formatCsvCell } from "@/lib/format";
import { ADMIN_COOKIE_NAME, verifyAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const session = verifyAdminSession(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ message: "Sesi pengelola diperlukan." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "txt" ? "txt" : "csv";

  const repo = getRepository();
  const [event, songs] = await Promise.all([
    repo.getDefaultEvent(),
    repo.getSongRequests(),
  ]);

  if (format === "txt") {
    const lines = [
      `Daftar Request Lagu - ${event.couple_names}`,
      "",
      ...songs.map((s, idx) => {
        const artist = s.artist_name ? ` - ${s.artist_name}` : "";
        return `${idx + 1}. ${s.song_title}${artist} (dari ${s.guest_name ?? "Tamu"})`;
      }),
    ];
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="request-lagu.txt"',
      },
    });
  }

  const header = ["Judul Lagu", "Artis", "Diminta Oleh", "Waktu"];
  const rows = songs.map((s) =>
    [
      formatCsvCell(s.song_title),
      formatCsvCell(s.artist_name ?? ""),
      formatCsvCell(s.guest_name ?? "Tamu"),
      formatCsvCell(s.created_at),
    ].join(",")
  );
  const csv = [header.join(","), ...rows].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="request-lagu.csv"',
    },
  });
}
