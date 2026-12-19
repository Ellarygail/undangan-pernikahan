"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { CheckinTicketPayload, GuestInvitePayload } from "@/lib/types";
import { CheckinScannerSheet } from "./CheckinScannerSheet";
import { CoverSheet } from "./CoverSheet";
import { DeviceLockedView } from "./DeviceLockedView";
import { DigitalGiftSheet } from "./DigitalGiftSheet";
import { DynamicHeroSection } from "./DynamicHeroSection";
import { EditorialGallery } from "./EditorialGallery";
import { FloatingDock } from "./FloatingDock";
import { GreenTicketScreen } from "./GreenTicketScreen";
import { LogisticsSheet } from "./LogisticsSheet";
import { RsvpSection } from "./RsvpSection";
import { ScheduleSection } from "./ScheduleSection";

interface InviteExperienceProps {
  initialData: GuestInvitePayload;
}

export function InviteExperience({ initialData }: InviteExperienceProps) {
  const [data, setData] = useState<GuestInvitePayload>(initialData);
  const [opened, setOpened] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [logisticsOpen, setLogisticsOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lockedByOther, setLockedByOther] = useState(false);
  const [ticket, setTicket] = useState<CheckinTicketPayload | null>(
    initialData.guest.is_checked_in && initialData.guest.checked_in_at
      ? {
          guestId: initialData.guest.id,
          guestName: initialData.guest.full_name,
          salutation: initialData.guest.salutation,
          sessions: initialData.sessions.map((s) => s.name),
          checkedInPax: initialData.guest.checked_in_pax,
          maxPax: initialData.guest.max_pax,
          checkedInAt: initialData.guest.checked_in_at,
          venueName: initialData.event.venue_name,
          method: "QR_SELF_SCAN",
        }
      : null
  );
  const [showTicket, setShowTicket] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Bind HttpOnly device cookie via GET /api/invite/[token] on mount
  useEffect(() => {
    fetch(`/api/invite/${encodeURIComponent(initialData.guest.invite_token)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (res.status === 403) {
          setLockedByOther(true);
          return;
        }
        if (res.ok) {
          const fresh = (await res.json()) as GuestInvitePayload;
          setData(fresh);
        }
      })
      .catch(() => {
        // Keep initial SSR data when offline in ballroom
      });
  }, [initialData.guest.invite_token]);

  // Stop background music automatically when tab is hidden/closed (FR-11, incl. Safari iOS pagehide)
  useEffect(() => {
    const audioEl = audioRef.current;
    const stopAudio = () => {
      if (audioEl && !audioEl.paused) {
        audioEl.pause();
        setIsPlaying(false);
      }
    };
    const handleVisibility = () => {
      if (document.hidden) {
        stopAudio();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", stopAudio);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", stopAudio);
      audioEl?.pause();
    };
  }, []);

  if (lockedByOther) {
    return (
      <DeviceLockedView
        guestName={data.guest.full_name}
        salutation={data.guest.salutation}
        coupleNames={data.event.couple_names}
        whatsappNumber={data.event.whatsapp_rsvp_number}
        inviteToken={data.guest.invite_token}
      />
    );
  }

  function handleOpenInvitation() {
    setOpened(true);
    if (audioRef.current && data.event.bg_music_url) {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }

  function handleToggleMusic() {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }

  function handleOpenCheckin() {
    if (ticket) {
      setShowTicket(true);
    } else {
      setScannerOpen(true);
    }
  }

  function handleCheckinSuccess(newTicket: CheckinTicketPayload) {
    setTicket(newTicket);
    setData((prev) => ({
      ...prev,
      guest: {
        ...prev.guest,
        is_checked_in: true,
        checked_in_at: newTicket.checkedInAt,
        checked_in_pax: newTicket.checkedInPax,
      },
    }));
    setScannerOpen(false);
    setShowTicket(true);
  }

  return (
    <div className="min-h-[100dvh] bg-paper text-ink">
      {data.event.bg_music_url ? (
        <audio
          ref={audioRef}
          src={data.event.bg_music_url}
          loop
          preload="none"
        />
      ) : null}

      <AnimatePresence>
        {!opened ? (
          <CoverSheet
            event={data.event}
            guestName={data.guest.full_name}
            salutation={data.guest.salutation}
            sessions={data.sessions}
            maxPax={data.guest.max_pax}
            onOpen={handleOpenInvitation}
          />
        ) : null}
      </AnimatePresence>

      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: opened ? 1 : 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-[480px] px-6 pb-32"
        aria-hidden={!opened}
      >
        <DynamicHeroSection
          event={data.event}
          phase={data.phase}
          rundown={data.rundown}
          activeRundownId={data.activeRundownId}
          heroPhoto={data.gallery[0]}
          isCheckedIn={Boolean(ticket)}
          onOpenCheckin={handleOpenCheckin}
        />

        <ScheduleSection
          event={data.event}
          inviteToken={data.guest.invite_token}
          sessions={data.sessions}
          maxPax={data.guest.max_pax}
          onOpenLogistics={() => setLogisticsOpen(true)}
        />

        <EditorialGallery photos={data.gallery} />

        <RsvpSection
          event={data.event}
          inviteToken={data.guest.invite_token}
          guestName={data.guest.full_name}
          salutation={data.guest.salutation}
          sessions={data.sessions}
          maxPax={data.guest.max_pax}
          initialStatus={data.guest.rsvp_status}
          initialPax={data.guest.rsvp_pax}
          initialMessage={data.guest.rsvp_message}
          initialSongs={data.songRequests}
        />

        <footer className="border-t border-hairline pt-10 pb-6 text-center">
          <p className="font-serif text-xl text-ink">{data.event.couple_names}</p>
          <p className="mt-1 text-xs text-muted">{data.event.venue_name}</p>
        </footer>
      </motion.main>

      {opened && !showTicket ? (
        <FloatingDock
          isPlaying={isPlaying}
          isCheckedIn={Boolean(ticket)}
          onToggleMusic={handleToggleMusic}
          onOpenGift={() => setGiftOpen(true)}
          onOpenCheckin={handleOpenCheckin}
        />
      ) : null}

      <DigitalGiftSheet
        open={giftOpen}
        onClose={() => setGiftOpen(false)}
        gifts={data.event.digital_gifts}
      />

      <LogisticsSheet
        open={logisticsOpen}
        onClose={() => setLogisticsOpen(false)}
        event={data.event}
      />

      <CheckinScannerSheet
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        inviteToken={data.guest.invite_token}
        manualCode={data.guest.manual_code}
        maxPax={data.guest.max_pax}
        defaultPax={data.guest.rsvp_pax > 0 ? data.guest.rsvp_pax : data.guest.max_pax}
        onSuccess={handleCheckinSuccess}
      />

      <AnimatePresence>
        {showTicket && ticket ? (
          <GreenTicketScreen
            ticket={ticket}
            timeZone={data.event.timezone}
            onClose={() => setShowTicket(false)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
