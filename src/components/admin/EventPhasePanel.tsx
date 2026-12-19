"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { formatTimeRange } from "@/lib/format";
import type { AdminDashboardSnapshot, PhaseOverride, RundownItem } from "@/lib/types";

interface EventPhasePanelProps {
  snapshot: AdminDashboardSnapshot;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const PHASE_OPTIONS: {
  value: PhaseOverride;
  label: string;
  desc: string;
}[] = [
  {
    value: "AUTO",
    label: "Otomatis (sesuai jadwal)",
    desc: "Berpindah otomatis dari hitung mundur ke live rundown saat H-2 jam hingga selesai.",
  },
  {
    value: "PRE_EVENT",
    label: "Paksa: Sebelum Hari-H",
    desc: "Menampilkan foto editorial utama dan hitung mundur minimalis.",
  },
  {
    value: "LIVE_EVENT",
    label: "Paksa: Saat Hari-H (Live)",
    desc: "Menampilkan susunan acara langsung dan tombol cepat Check-in QR.",
  },
  {
    value: "POST_EVENT",
    label: "Paksa: Setelah Acara",
    desc: "Menampilkan halaman ucapan terima kasih dari kedua mempelai.",
  },
];

function toWibTimeInput(isoString: string, timeZone: string): string {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  }).format(new Date(isoString));
  return formatted;
}

function applyWibTimeToIso(baseIso: string, hhmm: string): string | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;

  const datePart = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(baseIso));

  const combined = new Date(`${datePart}T${match[1]}:${match[2]}:00+07:00`);
  return Number.isNaN(combined.getTime()) ? null : combined.toISOString();
}

export function EventPhasePanel({
  snapshot,
  onRefresh,
  onNotify,
}: EventPhasePanelProps) {
  const [updating, setUpdating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editNotes, setEditNotes] = useState("");

  async function setPhase(next: PhaseOverride) {
    setUpdating(true);
    try {
      const res = await fetch("/api/admin/event/phase", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase_override: next }),
      });
      if (!res.ok) {
        onNotify("Gagal mengubah fase acara.");
        return;
      }
      onNotify(`Mode Undangan Hidup diubah ke ${next}.`);
      await onRefresh();
    } finally {
      setUpdating(false);
    }
  }

  function startEdit(item: RundownItem) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditStart(toWibTimeInput(item.start_time, snapshot.event.timezone));
    setEditEnd(toWibTimeInput(item.end_time, snapshot.event.timezone));
    setEditNotes(item.notes ?? "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditStart("");
    setEditEnd("");
    setEditNotes("");
  }

  async function saveRundown(item: RundownItem) {
    const cleanTitle = editTitle.trim();
    if (cleanTitle.length < 2) {
      onNotify("Judul agenda minimal 2 karakter.");
      return;
    }

    const nextStart = applyWibTimeToIso(item.start_time, editStart);
    const nextEnd = applyWibTimeToIso(item.end_time, editEnd);
    if (!nextStart || !nextEnd) {
      onNotify("Format jam harus HH:mm.");
      return;
    }
    if (new Date(nextEnd).getTime() <= new Date(nextStart).getTime()) {
      onNotify("Jam selesai harus setelah jam mulai.");
      return;
    }

    setUpdating(true);
    try {
      const res = await fetch("/api/admin/event/phase", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rundown_update: {
            id: item.id,
            title: cleanTitle,
            start_time: nextStart,
            end_time: nextEnd,
            notes: editNotes.trim() || null,
          },
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        onNotify(data.message ?? "Gagal memperbarui rundown.");
        return;
      }
      cancelEdit();
      onNotify(`Rundown "${cleanTitle}" diperbarui.`);
      await onRefresh();
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-hairline pb-4">
        <h1 className="font-serif text-3xl font-medium text-ink">
          Undangan Hidup &amp; rundown
        </h1>
        <p className="mt-1 text-sm text-stone">
          Fase aktif yang dilihat tamu saat ini:{" "}
          <span className="font-mono font-medium text-ink">{snapshot.phase}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PHASE_OPTIONS.map((opt) => {
          const active = snapshot.event.phase_override === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={updating}
              onClick={() => setPhase(opt.value)}
              className={`rounded-lg border p-4 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                active
                  ? "border-ink bg-ink text-paper"
                  : "border-hairline bg-paper text-ink hover:bg-ivory"
              }`}
            >
              <p className="text-sm font-medium">{opt.label}</p>
              <p
                className={`mt-1.5 text-xs leading-relaxed ${
                  active ? "text-paper/80" : "text-stone"
                }`}
              >
                {opt.desc}
              </p>
            </button>
          );
        })}
      </div>

      <div>
        <h2 className="font-serif text-2xl font-medium text-ink">Susunan acara</h2>
        <p className="mt-1 text-sm text-stone">
          Sesuaikan jadwal atau catatan apabila ada pergeseran waktu di hari acara.
        </p>
        <div className="mt-4 overflow-x-auto rounded-lg border border-hairline bg-paper">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-hairline bg-ivory text-xs font-medium text-stone">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Agenda</th>
                <th className="px-4 py-3">Catatan</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {snapshot.rundown.map((item) => {
                const isEditing = editingId === item.id;
                if (isEditing) {
                  return (
                    <tr key={item.id} className="bg-ivory/50">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <input
                            type="time"
                            aria-label="Jam mulai"
                            value={editStart}
                            onChange={(e) => setEditStart(e.target.value)}
                            className="min-h-[38px] rounded-md border border-hairline bg-paper px-2 text-xs text-ink focus:border-gold focus:outline-none"
                          />
                          <span className="text-xs text-muted">-</span>
                          <input
                            type="time"
                            aria-label="Jam selesai"
                            value={editEnd}
                            onChange={(e) => setEditEnd(e.target.value)}
                            className="min-h-[38px] rounded-md border border-hairline bg-paper px-2 text-xs text-ink focus:border-gold focus:outline-none"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <input
                          type="text"
                          aria-label="Judul agenda"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          maxLength={150}
                          className="min-h-[38px] w-full rounded-md border border-hairline bg-paper px-2.5 text-sm text-ink focus:border-gold focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <input
                          type="text"
                          aria-label="Catatan agenda"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          maxLength={400}
                          placeholder="Catatan singkat"
                          className="min-h-[38px] w-full rounded-md border border-hairline bg-paper px-2.5 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3.5 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updating}
                            onClick={() => saveRundown(item)}
                            className="inline-flex min-h-[38px] items-center rounded-md bg-ink px-3 text-xs font-medium text-paper hover:opacity-90 disabled:opacity-60 cursor-pointer"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            disabled={updating}
                            onClick={cancelEdit}
                            className="inline-flex min-h-[38px] items-center rounded-md border border-hairline bg-paper px-3 text-xs font-medium text-ink hover:bg-ivory cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={item.id} className="hover:bg-ivory/40">
                    <td className="px-4 py-3.5 text-xs text-stone tabular-nums whitespace-nowrap">
                      {formatTimeRange(item.start_time, item.end_time, snapshot.event.timezone)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-ink">{item.title}</td>
                    <td className="px-4 py-3.5 text-xs text-stone">{item.notes ?? ""}</td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={updating}
                        onClick={() => startEdit(item)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-hairline bg-paper px-3 text-xs font-medium text-ink hover:bg-ivory cursor-pointer disabled:opacity-60"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Ubah</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
