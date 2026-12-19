"use client";

import { Check, Minus, Music2, Plus, Send } from "lucide-react";
import { useState } from "react";
import { buildRsvpWhatsappUrl } from "@/lib/format";
import type { EventSession, PublicEventRecord, RsvpStatus, SongRequestRecord } from "@/lib/types";

interface RsvpSectionProps {
  event: PublicEventRecord;
  inviteToken: string;
  guestName: string;
  salutation: string;
  sessions: EventSession[];
  maxPax: number;
  initialStatus: RsvpStatus;
  initialPax: number;
  initialMessage: string | null;
  initialSongs: SongRequestRecord[];
}

export function RsvpSection({
  event,
  inviteToken,
  guestName,
  salutation,
  sessions,
  maxPax,
  initialStatus,
  initialPax,
  initialMessage,
  initialSongs,
}: RsvpSectionProps) {
  const [status, setStatus] = useState<"ATTENDING" | "DECLINED">(
    initialStatus === "DECLINED" ? "DECLINED" : "ATTENDING"
  );
  const [pax, setPax] = useState(
    initialPax > 0 ? Math.min(initialPax, maxPax) : Math.min(1, maxPax)
  );
  const [message, setMessage] = useState(initialMessage ?? "");
  const [songTitle, setSongTitle] = useState(initialSongs[0]?.song_title ?? "");
  const [artistName, setArtistName] = useState(initialSongs[0]?.artist_name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(initialStatus !== "PENDING");
  const [waUrl, setWaUrl] = useState<string | null>(
    initialStatus !== "PENDING"
      ? buildRsvpWhatsappUrl({
          whatsappNumber: event.whatsapp_rsvp_number,
          coupleNames: event.couple_names,
          guestName,
          salutation,
          status: initialStatus,
          pax: initialPax,
          sessions: sessions.map((s) => s.name),
          message: initialMessage,
          songTitle: initialSongs[0]?.song_title,
          artistName: initialSongs[0]?.artist_name,
        })
      : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/invite/${encodeURIComponent(inviteToken)}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          pax: status === "ATTENDING" ? pax : 0,
          message: message.trim() || null,
          songTitle: songTitle.trim() || null,
          artistName: artistName.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        whatsappUrl?: string;
      };

      if (!res.ok) {
        setError(data.message ?? "Konfirmasi belum tersimpan. Silakan coba lagi.");
        return;
      }

      setSaved(true);
      setWaUrl(data.whatsappUrl ?? null);
    } catch {
      setError("Koneksi terganggu. Pastikan internet aktif lalu coba simpan kembali.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Konfirmasi kehadiran" className="border-t border-hairline py-14">
      <h2 className="font-serif text-[30px] leading-tight font-medium text-ink">
        Konfirmasi kehadiran
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-stone">
        Mohon beri tahu rencana kehadiran Anda agar kami dapat menyiapkan tempat dengan baik.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        <fieldset>
          <legend className="text-sm font-medium text-ink">Apakah Anda akan hadir?</legend>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {[
              { value: "ATTENDING" as const, label: "Hadir" },
              { value: "DECLINED" as const, label: "Berhalangan" },
            ].map((opt) => {
              const active = status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatus(opt.value)}
                  className={`min-h-[46px] rounded-md border px-4 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-ink bg-ink text-paper"
                      : "border-hairline bg-paper text-ink hover:bg-ivory"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {status === "ATTENDING" ? (
          <div>
            <label className="text-sm font-medium text-ink">
              Jumlah tamu yang hadir
            </label>
            <p className="mt-1 text-xs text-muted">Maksimal {maxPax} orang sesuai undangan Anda.</p>
            <div className="mt-3 flex items-center gap-4">
              <button
                type="button"
                aria-label="Kurangi jumlah tamu"
                disabled={pax <= 1}
                onClick={() => setPax((p) => Math.max(1, p - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-md border border-hairline bg-paper text-ink disabled:opacity-40 hover:bg-ivory cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[4.5rem] text-center font-serif text-3xl text-ink tabular-nums">
                {pax} <span className="font-sans text-sm text-stone">org</span>
              </span>
              <button
                type="button"
                aria-label="Tambah jumlah tamu"
                disabled={pax >= maxPax}
                onClick={() => setPax((p) => Math.min(maxPax, p + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-md border border-hairline bg-paper text-ink disabled:opacity-40 hover:bg-ivory cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        <div>
          <label htmlFor="rsvp-message" className="block text-sm font-medium text-ink">
            Ucapan atau doa (opsional)
          </label>
          <textarea
            id="rsvp-message"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={600}
            placeholder={`Tuliskan pesan singkat untuk ${event.couple_names}`}
            className="mt-2 w-full rounded-md border border-hairline bg-paper px-3.5 py-3 text-sm text-ink placeholder:text-muted focus:border-gold focus:outline-none"
          />
        </div>

        <div className="rounded-lg border border-hairline bg-ivory p-4">
          <div className="flex items-center gap-2 text-ink">
            <Music2 className="h-4 w-4 text-gold" strokeWidth={1.6} />
            <span className="text-sm font-medium">Usulan lagu untuk resepsi (opsional)</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="song-title" className="block text-xs text-stone">
                Judul lagu
              </label>
              <input
                id="song-title"
                type="text"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                maxLength={150}
                placeholder="Contoh: Akademi"
                className="mt-1 min-h-[44px] w-full rounded-md border border-hairline bg-paper px-3 text-sm text-ink placeholder:text-muted focus:border-gold focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="song-artist" className="block text-xs text-stone">
                Artis atau penyanyi
              </label>
              <input
                id="song-artist"
                type="text"
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                maxLength={150}
                placeholder="Nama penyanyi"
                className="mt-1 min-h-[44px] w-full rounded-md border border-hairline bg-paper px-3 text-sm text-ink placeholder:text-muted focus:border-gold focus:outline-none"
              />
            </div>
          </div>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-md bg-ink px-6 text-sm font-medium text-paper transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
        >
          {saving ? "Menyimpan..." : saved ? "Perbarui konfirmasi" : "Simpan konfirmasi"}
        </button>
      </form>

      {saved && waUrl ? (
        <div className="mt-6 rounded-lg border border-hairline bg-ivory p-5">
          <div className="flex items-center gap-2 text-emerald">
            <Check className="h-4 w-4" strokeWidth={2} />
            <p className="text-sm font-medium">Konfirmasi kehadiran tersimpan</p>
          </div>
          <p className="mt-2 text-sm text-stone">
            Lanjutkan ke WhatsApp jika Anda ingin mengirimkan pesan konfirmasi langsung kepada mempelai.
          </p>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md border border-emerald bg-paper px-5 text-sm font-medium text-emerald transition-colors hover:bg-emerald hover:text-paper"
          >
            <Send className="h-4 w-4" strokeWidth={1.6} />
            <span>Kirim konfirmasi ke WhatsApp</span>
          </a>
        </div>
      ) : null}
    </section>
  );
}
