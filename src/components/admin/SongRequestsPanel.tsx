"use client";

import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import type { AdminDashboardSnapshot } from "@/lib/types";

interface SongRequestsPanelProps {
  snapshot: AdminDashboardSnapshot;
  onNotify: (msg: string) => void;
}

export function SongRequestsPanel({ snapshot, onNotify }: SongRequestsPanelProps) {
  const [copied, setCopied] = useState(false);

  async function copyList() {
    const text = snapshot.songRequests
      .map(
        (s, idx) =>
          `${idx + 1}. ${s.song_title}${s.artist_name ? ` - ${s.artist_name}` : ""} (${s.guest_name ?? "Tamu"})`
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify("Daftar request lagu tersalin untuk DJ/band.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify("Gagal menyalin daftar lagu.");
    }
  }

  const wishes = snapshot.guests.filter((g) => Boolean(g.rsvp_message?.trim()));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">
            Request lagu &amp; ucapan
          </h1>
          <p className="mt-1 text-sm text-stone">
            Siap diekspor ke berkas CSV atau teks untuk kuartet akustik dan DJ.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyList}
            disabled={snapshot.songRequests.length === 0}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-hairline bg-paper px-3.5 text-xs font-medium text-ink hover:bg-ivory disabled:opacity-50 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Tersalin" : "Salin teks"}</span>
          </button>
          <a
            href="/api/admin/songs/export?format=csv"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-ink px-3.5 text-xs font-medium text-paper hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ekspor CSV</span>
          </a>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-hairline bg-paper">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead className="border-b border-hairline bg-ivory text-xs font-medium text-stone">
            <tr>
              <th className="px-4 py-3">Judul lagu</th>
              <th className="px-4 py-3">Artis</th>
              <th className="px-4 py-3">Diminta oleh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {snapshot.songRequests.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-sm text-muted">
                  Belum ada usulan lagu dari tamu.
                </td>
              </tr>
            ) : (
              snapshot.songRequests.map((song) => (
                <tr key={song.id}>
                  <td className="px-4 py-3.5 font-medium text-ink">{song.song_title}</td>
                  <td className="px-4 py-3.5 text-stone">{song.artist_name ?? ""}</td>
                  <td className="px-4 py-3.5 text-xs text-muted">{song.guest_name ?? "Tamu"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="font-serif text-2xl font-medium text-ink">Ucapan tamu</h2>
        <div className="mt-4 divide-y divide-hairline rounded-lg border border-hairline bg-paper">
          {wishes.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">
              Belum ada ucapan tertulis.
            </p>
          ) : (
            wishes.map((g) => (
              <article key={g.id} className="px-5 py-4">
                <p className="text-sm font-medium text-ink">{g.full_name}</p>
                <p className="mt-1 text-sm leading-relaxed text-stone">{g.rsvp_message}</p>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
