import type { EventPhase, EventRecord, EventSession, RundownItem } from "./types";

/**
 * Resolves the active phase of the invitation (Undangan Hidup).
 * Honors manual override from admin/WO first; otherwise computes automatically
 * from event and session timestamps.
 */
export function resolveEventPhase(
  event: Pick<EventRecord, "event_date" | "phase_override">,
  sessions: Pick<EventSession, "start_time" | "end_time">[],
  now: Date = new Date()
): EventPhase {
  if (event.phase_override !== "AUTO") {
    return event.phase_override;
  }

  const nowMs = now.getTime();
  const starts = sessions.map((s) => new Date(s.start_time).getTime()).filter(Number.isFinite);
  const ends = sessions.map((s) => new Date(s.end_time).getTime()).filter(Number.isFinite);

  const eventStartMs = starts.length > 0 ? Math.min(...starts) : new Date(event.event_date).getTime();
  const eventEndMs = ends.length > 0 ? Math.max(...ends) : eventStartMs + 6 * 60 * 60 * 1000;

  // Switch into live mode 2 hours before the earliest session starts
  const liveWindowStartMs = eventStartMs - 2 * 60 * 60 * 1000;
  // Stay in live mode until 1 hour after the latest session ends
  const liveWindowEndMs = eventEndMs + 1 * 60 * 60 * 1000;

  if (nowMs < liveWindowStartMs) {
    return "PRE_EVENT";
  }
  if (nowMs <= liveWindowEndMs) {
    return "LIVE_EVENT";
  }
  return "POST_EVENT";
}

/**
 * Finds the currently active rundown item during LIVE_EVENT.
 * If between items, highlights the next upcoming item.
 */
export function resolveActiveRundownId(
  rundown: RundownItem[],
  phase: EventPhase,
  now: Date = new Date()
): string | null {
  if (phase !== "LIVE_EVENT" || rundown.length === 0) {
    return null;
  }

  const sorted = [...rundown].sort((a, b) => a.sort_order - b.sort_order);
  const nowMs = now.getTime();

  const current = sorted.find((item) => {
    const start = new Date(item.start_time).getTime();
    const end = new Date(item.end_time).getTime();
    return nowMs >= start && nowMs <= end;
  });
  if (current) {
    return current.id;
  }

  const upcoming = sorted.find((item) => new Date(item.start_time).getTime() > nowMs);
  if (upcoming) {
    return upcoming.id;
  }

  return sorted[0].id;
}
