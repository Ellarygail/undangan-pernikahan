"use client";

import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { formatGuestGreeting, formatTimeSingle } from "@/lib/format";
import type { CheckinTicketPayload } from "@/lib/types";

interface GreenTicketScreenProps {
  ticket: CheckinTicketPayload;
  timeZone: string;
  onClose: () => void;
}

export function GreenTicketScreen({
  ticket,
  timeZone,
  onClose,
}: GreenTicketScreenProps) {
  const greeting = formatGuestGreeting(ticket.salutation, ticket.guestName);
  const timeText = formatTimeSingle(ticket.checkedInAt, timeZone);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Bukti check-in tamu"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col items-center justify-between bg-emerald px-8 py-12 text-center text-paper"
      style={{
        paddingTop: "max(3rem, env(safe-area-inset-top))",
        paddingBottom: "max(2.5rem, env(safe-area-inset-bottom))",
      }}
    >
      <div className="flex w-full max-w-[420px] items-center justify-between">
        <span className="text-sm font-medium text-paper/90">Check-in terverifikasi</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup tiket masuk"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-paper/30 text-paper hover:bg-paper/10 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="w-full max-w-[420px]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-paper text-emerald">
          <Check className="h-8 w-8" strokeWidth={2.2} />
        </div>

        <h2 className="mt-7 font-serif text-[40px] leading-tight font-medium text-paper">
          {greeting}
        </h2>

        <p className="mt-3 text-base text-paper/90">
          {ticket.sessions.join(" dan ")}
        </p>

        <div className="mx-auto my-8 h-px w-20 bg-paper/30" />

        <div className="grid grid-cols-2 gap-6 text-center tabular-nums">
          <div>
            <p className="text-xs text-paper/75">Jumlah hadir</p>
            <p className="mt-1 font-serif text-3xl font-medium text-paper">
              {ticket.checkedInPax} / {ticket.maxPax} orang
            </p>
          </div>
          <div>
            <p className="text-xs text-paper/75">Jam masuk</p>
            <p className="mt-1 font-serif text-3xl font-medium text-paper">
              {timeText}
            </p>
          </div>
        </div>

        <p className="mt-8 text-sm text-paper/85">
          Tunjukkan layar ini kepada panitia di pintu masuk {ticket.venueName}.
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="min-h-[48px] w-full max-w-[260px] rounded-md bg-paper px-6 text-sm font-medium text-emerald transition-opacity hover:opacity-90 cursor-pointer"
      >
        Kembali ke undangan
      </button>
    </motion.div>
  );
}
