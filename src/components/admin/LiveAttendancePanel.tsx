"use client";

import { Check, LockOpen, Search, UserCheck } from "lucide-react";
import { useMemo, useState } from "react";
import {
  formatGuestGreeting,
  formatTimeSingle,
  getGuestDisplayCount,
  getRsvpLabel,
} from "@/lib/format";
import type { AdminDashboardSnapshot, GuestWithSessions } from "@/lib/types";

interface LiveAttendancePanelProps {
  snapshot: AdminDashboardSnapshot;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function LiveAttendancePanel({
  snapshot,
  onRefresh,
  onNotify,
}: LiveAttendancePanelProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "CHECKED_IN" | "ATTENDING" | "LOCKED">("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [manualTarget, setManualTarget] = useState<GuestWithSessions | null>(null);
  const [manualPax, setManualPax] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.guests.filter((g) => {
      if (filter === "CHECKED_IN" && !g.is_checked_in) return false;
      if (filter === "ATTENDING" && g.rsvp_status !== "ATTENDING") return false;
      if (filter === "LOCKED" && !g.device_hash) return false;
      if (!q) return true;
      return (
        g.full_name.toLowerCase().includes(q) ||
        g.invite_token.toLowerCase().includes(q) ||
        g.manual_code.toLowerCase().includes(q) ||
        (g.group_label ?? "").toLowerCase().includes(q)
      );
    });
  }, [snapshot.guests, query, filter]);

  async function handleResetDevice(guest: GuestWithSessions) {
    setBusyId(guest.id);
    try {
      const res = await fetch(`/api/admin/guests/${guest.id}/reset-device`, {
        method: "POST",
      });
      if (!res.ok) {
        onNotify("Gagal mereset kunci perangkat.");
        return;
      }
      onNotify(`Kunci perangkat direset untuk ${guest.full_name}.`);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleManualCheckin() {
    if (!manualTarget) return;
    setBusyId(manualTarget.id);
    try {
      const res = await fetch(`/api/admin/guests/${manualTarget.id}/manual-checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pax: manualPax }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        onNotify(data.message ?? "Check-in manual gagal.");
        return;
      }
      onNotify(`${manualTarget.full_name} berhasil check-in (${manualPax} orang).`);
      setManualTarget(null);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  const { stats } = snapshot;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">Kehadiran langsung</h1>
          <p className="mt-1 text-sm text-stone">
            Status pembaruan real-time ({snapshot.storageMode === "supabase" ? "Supabase, sinkron 5 dtk" : "Lokal SSE"}).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-hairline bg-hairline md:grid-cols-4 tabular-nums">
        <div className="bg-paper p-4">
          <p className="text-xs text-stone">Check-in masuk</p>
          <p className="mt-1 text-2xl font-medium text-ink">
            {stats.checkedInPax}{" "}
            <span className="text-sm font-normal text-muted">/ {stats.totalQuotaPax} org</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">{stats.checkedInGuests} undangan hadir</p>
        </div>
        <div className="bg-paper p-4">
          <p className="text-xs text-stone">Konfirmasi RSVP hadir</p>
          <p className="mt-1 text-2xl font-medium text-ink">
            {stats.rsvpAttendingPax} <span className="text-sm font-normal text-muted">org</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">{stats.rsvpAttendingCount} undangan</p>
        </div>
        <div className="bg-paper p-4">
          <p className="text-xs text-stone">Belum konfirmasi</p>
          <p className="mt-1 text-2xl font-medium text-ink">{stats.rsvpPendingCount}</p>
          <p className="mt-0.5 text-xs text-muted">{stats.rsvpDeclinedCount} berhalangan</p>
        </div>
        <div className="bg-paper p-4">
          <p className="text-xs text-stone">Perangkat terkunci</p>
          <p className="mt-1 text-2xl font-medium text-ink">{stats.lockedDevices}</p>
          <p className="mt-0.5 text-xs text-muted">dari {stats.totalGuests} tamu</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, grup, kode tamu, atau kode cadangan"
            className="min-h-[42px] w-full rounded-md border border-hairline bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-gold focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ALL" as const, label: "Semua" },
            { id: "CHECKED_IN" as const, label: "Sudah masuk" },
            { id: "ATTENDING" as const, label: "RSVP hadir" },
            { id: "LOCKED" as const, label: "Terkunci" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] rounded-md border px-3 text-xs font-medium transition-colors cursor-pointer ${
                filter === tab.id
                  ? "border-ink bg-ink text-paper"
                  : "border-hairline bg-paper text-stone hover:bg-ivory hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-hairline bg-paper">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-hairline bg-ivory text-xs font-medium text-stone">
            <tr>
              <th className="px-4 py-3">Tamu</th>
              <th className="px-4 py-3">Sesi</th>
              <th className="px-4 py-3">RSVP</th>
              <th className="px-4 py-3">Check-in</th>
              <th className="px-4 py-3">Aksi meja tamu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted">
                  Tidak ada tamu yang cocok dengan filter saat ini.
                </td>
              </tr>
            ) : (
              filtered.map((guest) => (
                <tr key={guest.id} className="align-middle hover:bg-ivory/40">
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-ink">
                      {formatGuestGreeting(guest.salutation, guest.full_name)}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span>{guest.group_label ?? "Umum"}</span>
                      <span className="font-mono">{guest.invite_token}</span>
                      <span className="rounded border border-hairline bg-ivory px-1.5 py-0.5 font-mono text-[11px] text-stone">
                        Kode: {guest.manual_code}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone">
                    {guest.sessions.map((s) => s.name).join(", ")}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <div className="text-xs font-medium text-ink">
                      {getRsvpLabel(guest.rsvp_status)}
                    </div>
                    <div className="text-xs text-muted">{getGuestDisplayCount(guest)} org</div>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    {guest.is_checked_in ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald">
                        <Check className="h-3.5 w-3.5" />
                        <span>
                          Masuk ({guest.checked_in_pax} org
                          {guest.checked_in_at
                            ? `, ${formatTimeSingle(guest.checked_in_at, snapshot.event.timezone)}`
                            : ""}
                          )
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">Belum hadir</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-2">
                      {!guest.is_checked_in ? (
                        <button
                          type="button"
                          disabled={busyId === guest.id}
                          onClick={() => {
                            setManualTarget(guest);
                            setManualPax(
                              guest.rsvp_pax > 0
                                ? Math.min(guest.rsvp_pax, guest.max_pax)
                                : guest.max_pax
                            );
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-emerald px-2.5 text-xs font-medium text-emerald hover:bg-emerald hover:text-paper transition-colors cursor-pointer"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Check-in manual</span>
                        </button>
                      ) : null}
                      {guest.device_hash ? (
                        <button
                          type="button"
                          disabled={busyId === guest.id}
                          onClick={() => handleResetDevice(guest)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-hairline bg-paper px-2.5 text-xs font-medium text-ink hover:bg-ivory transition-colors cursor-pointer"
                        >
                          <LockOpen className="h-3.5 w-3.5" />
                          <span>Reset kunci</span>
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {manualTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi check-in manual"
        >
          <div className="w-full max-w-[380px] rounded-lg border border-hairline bg-paper p-6">
            <h2 className="font-serif text-2xl font-medium text-ink">
              Check-in manual
            </h2>
            <p className="mt-1.5 text-sm text-stone">
              {formatGuestGreeting(manualTarget.salutation, manualTarget.full_name)} (maks.{" "}
              {manualTarget.max_pax} orang)
            </p>
            <div className="mt-5">
              <label htmlFor="manual-pax-input" className="block text-sm font-medium text-ink">
                Jumlah tamu yang masuk
              </label>
              <input
                id="manual-pax-input"
                type="number"
                min={1}
                max={manualTarget.max_pax}
                value={manualPax}
                onChange={(e) =>
                  setManualPax(
                    Math.max(1, Math.min(manualTarget.max_pax, Number(e.target.value) || 1))
                  )
                }
                className="mt-2 min-h-[44px] w-full rounded-md border border-hairline bg-paper px-3 font-mono text-base text-ink focus:border-gold focus:outline-none"
              />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManualTarget(null)}
                className="min-h-[42px] rounded-md border border-hairline px-4 text-sm font-medium text-ink hover:bg-ivory cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId === manualTarget.id}
                onClick={handleManualCheckin}
                className="min-h-[42px] rounded-md bg-emerald px-4 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                Catat hadir
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
