"use client";

import { QrCode } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { formatLongDate, formatTimeRange } from "@/lib/format";
import type { EventPhase, GalleryPhotoRecord, PublicEventRecord, RundownItem } from "@/lib/types";

interface DynamicHeroSectionProps {
  event: PublicEventRecord;
  phase: EventPhase;
  rundown: RundownItem[];
  activeRundownId: string | null;
  heroPhoto?: GalleryPhotoRecord;
  isCheckedIn: boolean;
  onOpenCheckin: () => void;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  ready: boolean;
}

function getCountdown(targetIso: string): CountdownParts {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    ready: true,
  };
}

export function DynamicHeroSection({
  event,
  phase,
  rundown,
  activeRundownId,
  heroPhoto,
  isCheckedIn,
  onOpenCheckin,
}: DynamicHeroSectionProps) {
  const [countdown, setCountdown] = useState<CountdownParts>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    ready: false,
  });

  useEffect(() => {
    if (phase !== "PRE_EVENT") return;
    setCountdown(getCountdown(event.event_date));
    const id = window.setInterval(() => {
      setCountdown(getCountdown(event.event_date));
    }, 1000);
    return () => window.clearInterval(id);
  }, [event.event_date, phase]);

  const dateText = formatLongDate(event.event_date, event.timezone);

  return (
    <section aria-label="Sorotan acara" className="pt-12 pb-16">
      <header className="text-center">
        <p className="text-sm text-stone">{dateText}</p>
        <h2
          className="mt-3 font-serif text-[clamp(2.25rem,7vw,3rem)] leading-[1.12] font-normal text-ink"
          style={{ letterSpacing: "-0.02em", textWrap: "balance" }}
        >
          {event.couple_names}
        </h2>
        <p className="mt-2 text-sm text-muted">{event.venue_name}</p>
      </header>

      {phase === "PRE_EVENT" ? (
        <>
          <figure className="mt-10 overflow-hidden rounded-lg border border-hairline bg-ivory">
            <div className="relative aspect-[3/4] w-full">
              <Image
                src={heroPhoto?.image_url ?? "/images/editorial/hero.jpg"}
                alt={heroPhoto?.caption ?? `Foto pernikahan ${event.couple_names}`}
                fill
                priority
                sizes="(max-width: 480px) 100vw, 480px"
                placeholder={heroPhoto?.blur_data_url ? "blur" : "empty"}
                blurDataURL={heroPhoto?.blur_data_url ?? undefined}
                className="object-cover"
              />
            </div>
          </figure>

          <div
            className="mt-10 grid grid-cols-4 gap-2 border-y border-hairline py-6 text-center tabular-nums"
            aria-label="Hitung mundur menuju hari acara"
          >
            {[
              { label: "Hari", value: countdown.days },
              { label: "Jam", value: countdown.hours },
              { label: "Menit", value: countdown.minutes },
              { label: "Detik", value: countdown.seconds },
            ].map((item) => (
              <div key={item.label}>
                <div className="font-serif text-[32px] leading-none font-normal text-ink">
                  {countdown.ready ? String(item.value).padStart(2, "0") : "00"}
                </div>
                <div className="mt-2 text-xs text-stone">{item.label}</div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {phase === "LIVE_EVENT" ? (
        <div className="mt-10">
          <div className="rounded-xl border border-hairline bg-ivory p-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="font-serif text-2xl font-medium text-ink">
                  Acara berlangsung hari ini
                </p>
                <p className="mt-1 text-sm text-stone">
                  Pindai kode QR di meja penerima tamu saat tiba di {event.venue_name}.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCheckin}
              className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-emerald px-5 text-sm font-medium text-paper transition-opacity hover:opacity-90 cursor-pointer"
            >
              <QrCode className="h-4 w-4" strokeWidth={1.7} />
              <span>{isCheckedIn ? "Tampilkan tiket masuk" : "Check-in QR di meja tamu"}</span>
            </button>
          </div>

          <div className="mt-8">
            <h3 className="font-serif text-2xl font-medium text-ink">
              Susunan acara langsung
            </h3>
            <ol className="mt-4 divide-y divide-hairline border-y border-hairline">
              {rundown.map((item) => {
                const isActive = item.id === activeRundownId;
                return (
                  <li
                    key={item.id}
                    className={`py-4 transition-colors ${isActive ? "bg-ivory/70 -mx-3 px-3 rounded-md" : ""}`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span
                        className={`text-sm ${
                          isActive ? "font-semibold text-ink" : "font-medium text-ink"
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-stone tabular-nums">
                        {formatTimeRange(item.start_time, item.end_time, event.timezone)}
                      </span>
                    </div>
                    {isActive ? (
                      <p className="mt-1 text-xs font-medium text-gold">Sedang berlangsung</p>
                    ) : null}
                    {item.notes ? (
                      <p className="mt-1 text-xs leading-relaxed text-muted">{item.notes}</p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      ) : null}

      {phase === "POST_EVENT" ? (
        <div className="mt-10">
          <figure className="overflow-hidden rounded-lg border border-hairline bg-ivory">
            <div className="relative aspect-[3/4] w-full">
              <Image
                src={heroPhoto?.image_url ?? "/images/editorial/hero.jpg"}
                alt={heroPhoto?.caption ?? `Kenangan pernikahan ${event.couple_names}`}
                fill
                priority
                sizes="(max-width: 480px) 100vw, 480px"
                placeholder={heroPhoto?.blur_data_url ? "blur" : "empty"}
                blurDataURL={heroPhoto?.blur_data_url ?? undefined}
                className="object-cover"
              />
            </div>
          </figure>
          <div className="mt-8 border-y border-hairline py-8 text-center">
            <h3 className="font-serif text-3xl font-medium text-ink">Terima kasih</h3>
            <p className="mx-auto mt-4 max-w-[40ch] text-sm leading-relaxed text-stone">
              {event.thank_you_message ??
                "Terima kasih atas kehadiran dan doa restu Anda pada hari pernikahan kami."}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
