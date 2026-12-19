"use client";

import { Calendar, CloudSun, MapPin } from "lucide-react";
import {
  buildGoogleCalendarUrl,
  formatLongDate,
  formatTimeRange,
} from "@/lib/format";
import type { EventSession, PublicEventRecord } from "@/lib/types";

interface ScheduleSectionProps {
  event: PublicEventRecord;
  inviteToken: string;
  sessions: EventSession[];
  maxPax: number;
  onOpenLogistics: () => void;
}

export function ScheduleSection({
  event,
  inviteToken,
  sessions,
  maxPax,
  onOpenLogistics,
}: ScheduleSectionProps) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${event.venue_lat},${event.venue_lng}`;
  const googleCalUrl = buildGoogleCalendarUrl(event, sessions);

  return (
    <section aria-label="Jadwal dan lokasi acara" className="border-t border-hairline py-14">
      <h2 className="font-serif text-[30px] leading-tight font-medium text-ink">
        Waktu dan lokasi
      </h2>
      <p className="mt-2 text-sm text-stone">
        Undangan ini berlaku untuk {maxPax} orang pada sesi berikut.
      </p>

      <div className="mt-8 divide-y divide-hairline border-y border-hairline">
        {sessions.map((session) => (
          <div key={session.id} className="py-6">
            <h3 className="font-serif text-2xl font-medium text-ink">{session.name}</h3>
            <p className="mt-2 text-sm font-medium text-ink">
              {formatLongDate(session.start_time, event.timezone)}
            </p>
            <p className="mt-1 text-sm text-stone tabular-nums">
              {formatTimeRange(session.start_time, session.end_time, event.timezone)}
            </p>
            {session.location_detail ? (
              <p className="mt-1 text-sm text-muted">{session.location_detail}</p>
            ) : null}
          </div>
        ))}
      </div>

      <div className="mt-6">
        <p className="text-sm font-medium text-ink">{event.venue_name}</p>
        <p className="mt-1 text-sm leading-relaxed text-stone">{event.venue_address}</p>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md bg-ink px-4 text-sm font-medium text-paper transition-opacity hover:opacity-90"
        >
          <MapPin className="h-4 w-4" strokeWidth={1.6} />
          <span>Buka Google Maps</span>
        </a>

        <a
          href={`/api/invite/${encodeURIComponent(inviteToken)}/calendar.ics`}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink transition-colors hover:bg-ivory"
        >
          <Calendar className="h-4 w-4" strokeWidth={1.6} />
          <span>Simpan kalender (.ics)</span>
        </a>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
        <a
          href={googleCalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center text-sm text-stone underline decoration-hairline underline-offset-4 hover:text-ink"
        >
          Tambahkan ke Google Calendar
        </a>

        <button
          type="button"
          onClick={onOpenLogistics}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-gold underline decoration-gold/40 underline-offset-4 hover:text-ink cursor-pointer"
        >
          <CloudSun className="h-4 w-4" strokeWidth={1.6} />
          <span>Cuaca, transportasi &amp; dress code</span>
        </button>
      </div>
    </section>
  );
}
