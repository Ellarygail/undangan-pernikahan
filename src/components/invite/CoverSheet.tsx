"use client";

import { motion } from "motion/react";
import { formatGuestGreeting, formatLongDate } from "@/lib/format";
import type { EventSession, PublicEventRecord } from "@/lib/types";

interface CoverSheetProps {
  event: PublicEventRecord;
  guestName: string;
  salutation: string;
  sessions: EventSession[];
  maxPax: number;
  onOpen: () => void;
}

export function CoverSheet({
  event,
  guestName,
  salutation,
  sessions,
  maxPax,
  onOpen,
}: CoverSheetProps) {
  const greeting = formatGuestGreeting(salutation, guestName);
  const dateText = formatLongDate(event.event_date, event.timezone);
  const sessionText = sessions.map((s) => s.name).join(" dan ");

  return (
    <motion.section
      key="atelier-cover"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, y: -18 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-40 flex h-[100dvh] w-full flex-col items-center justify-between overflow-y-auto bg-paper px-8 py-12 text-center"
      style={{
        paddingTop: "max(3.5rem, env(safe-area-inset-top))",
        paddingBottom: "max(3rem, env(safe-area-inset-bottom))",
      }}
    >
      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col items-center justify-between">
        <div className="pt-4">
          <p className="text-sm text-stone">{dateText}</p>
          <p className="mt-1 text-sm text-muted">{event.venue_name}</p>
        </div>

        <div className="my-10 w-full">
          <h1
            className="font-serif text-[clamp(2.65rem,9vw,3.75rem)] leading-[1.08] font-normal text-ink"
            style={{ letterSpacing: "-0.02em", textWrap: "balance" }}
          >
            {event.couple_names.split("&").map((part, idx, arr) => (
              <span key={part} className="block">
                {part.trim()}
                {idx < arr.length - 1 ? (
                  <span className="my-2 block font-serif text-3xl text-gold">&amp;</span>
                ) : null}
              </span>
            ))}
          </h1>

          <div className="mx-auto my-8 h-px w-16 bg-hairline" />

          <p className="text-xs text-muted">Kepada Yth.</p>
          <p className="mt-2 font-serif text-[28px] leading-snug font-medium text-ink">
            {greeting}
          </p>
          <p className="mt-2 text-sm text-stone">
            {sessionText ? `${sessionText} ` : ""}
            <span>(kuota {maxPax} orang)</span>
          </p>
        </div>

        <div className="w-full pb-2">
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex min-h-[48px] w-full max-w-[260px] items-center justify-center rounded-md bg-ink px-8 text-sm font-medium text-paper transition-opacity hover:opacity-90 active:opacity-80 cursor-pointer"
          >
            Buka Undangan
          </button>
        </div>
      </div>
    </motion.section>
  );
}
