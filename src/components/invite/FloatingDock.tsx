"use client";

import { Gift, Pause, Play, QrCode } from "lucide-react";

interface FloatingDockProps {
  isPlaying: boolean;
  isCheckedIn: boolean;
  onToggleMusic: () => void;
  onOpenGift: () => void;
  onOpenCheckin: () => void;
}

export function FloatingDock({
  isPlaying,
  isCheckedIn,
  onToggleMusic,
  onOpenGift,
  onOpenCheckin,
}: FloatingDockProps) {
  return (
    <nav
      aria-label="Aksi cepat undangan"
      className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-4 pointer-events-none"
      style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
    >
      <div
        className="pointer-events-auto flex items-center gap-1 rounded-full border border-hairline bg-ivory p-1.5"
        style={{ boxShadow: "0 4px 18px rgba(31, 29, 26, 0.1)" }}
      >
        <button
          type="button"
          onClick={onOpenGift}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium text-ink transition-colors hover:bg-paper cursor-pointer"
        >
          <Gift className="h-4 w-4 text-gold" strokeWidth={1.6} />
          <span>Amplop</span>
        </button>

        <div className="h-5 w-px bg-hairline" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenCheckin}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors cursor-pointer ${
            isCheckedIn
              ? "bg-emerald text-paper hover:opacity-90"
              : "text-ink hover:bg-paper"
          }`}
        >
          <QrCode className="h-4 w-4" strokeWidth={1.6} />
          <span>{isCheckedIn ? "Tiket Masuk" : "Check-in"}</span>
        </button>

        <div className="h-5 w-px bg-hairline" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleMusic}
          aria-label={isPlaying ? "Jeda musik latar" : "Putar musik latar"}
          aria-pressed={isPlaying}
          className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full text-ink transition-colors hover:bg-paper cursor-pointer"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" strokeWidth={1.7} />
          ) : (
            <Play className="h-4 w-4" strokeWidth={1.7} />
          )}
        </button>
      </div>
    </nav>
  );
}
