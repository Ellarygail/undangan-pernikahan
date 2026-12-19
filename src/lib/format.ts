import type { EventSession, GuestRecord, PublicEventRecord, RsvpStatus } from "./types";

const WIB_ZONE = "Asia/Jakarta";

export function formatLongDate(isoString: string, timeZone: string = WIB_ZONE): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(new Date(isoString));
}

export function formatShortDate(isoString: string, timeZone: string = WIB_ZONE): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(isoString));
}

export function formatTimeRange(
  startIso: string,
  endIso: string,
  timeZone: string = WIB_ZONE
): string {
  const fmt = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  });
  const start = fmt.format(new Date(startIso)).replace(":", ".");
  const end = fmt.format(new Date(endIso)).replace(":", ".");
  return `${start}–${end} WIB`;
}

export function formatTimeSingle(isoString: string, timeZone: string = WIB_ZONE): string {
  const fmt = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  });
  return `${fmt.format(new Date(isoString)).replace(":", ".")} WIB`;
}

export function formatGuestGreeting(salutation: string, fullName: string): string {
  const cleanSalutation = salutation.trim();
  const cleanName = fullName.trim();
  return cleanSalutation ? `${cleanSalutation} ${cleanName}` : cleanName;
}

export function sanitizeWhatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export function buildRsvpWhatsappUrl(params: {
  whatsappNumber: string;
  coupleNames: string;
  guestName: string;
  salutation: string;
  status: RsvpStatus;
  pax: number;
  sessions: string[];
  message?: string | null;
  songTitle?: string | null;
  artistName?: string | null;
}): string {
  const target = sanitizeWhatsappNumber(params.whatsappNumber);
  const greeting = formatGuestGreeting(params.salutation, params.guestName);
  const lines = [
    `Halo ${params.coupleNames},`,
    ``,
    `Saya ${greeting} mengonfirmasi kehadiran:`,
    `Status: ${params.status === "ATTENDING" ? `Hadir (${params.pax} orang)` : "Berhalangan hadir"}`,
  ];

  if (params.status === "ATTENDING" && params.sessions.length > 0) {
    lines.push(`Sesi: ${params.sessions.join(", ")}`);
  }
  if (params.message?.trim()) {
    lines.push(`Ucapan: ${params.message.trim()}`);
  }
  if (params.songTitle?.trim()) {
    const song = params.artistName?.trim()
      ? `${params.songTitle.trim()} - ${params.artistName.trim()}`
      : params.songTitle.trim();
    lines.push(`Request lagu: ${song}`);
  }

  return `https://wa.me/${target}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildGuestInviteWhatsappUrl(params: {
  phoneNumber?: string | null;
  guestName: string;
  salutation: string;
  coupleNames: string;
  eventDate: string;
  inviteUrl: string;
  sessions: string[];
  maxPax: number;
}): { text: string; url: string } {
  const greeting = formatGuestGreeting(params.salutation, params.guestName);
  const dateText = formatLongDate(params.eventDate);
  const sessionText = params.sessions.length > 0 ? params.sessions.join(" dan ") : "acara pernikahan kami";

  const text = [
    `Kepada Yth. ${greeting},`,
    ``,
    `Dengan penuh kebahagiaan, kami mengundang Anda untuk menghadiri ${sessionText} pada pernikahan ${params.coupleNames}, ${dateText}.`,
    ``,
    `Tautan undangan pribadi Anda (berlaku untuk ${params.maxPax} orang):`,
    params.inviteUrl,
    ``,
    `Tautan ini bersifat personal dan terikat pada perangkat pertama yang membukanya. Terima kasih atas doa dan kehadirannya.`,
  ].join("\n");

  const digits = params.phoneNumber ? sanitizeWhatsappNumber(params.phoneNumber) : "";
  const url = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  return { text, url };
}

export function buildGoogleCalendarUrl(
  event: Pick<PublicEventRecord, "couple_names" | "venue_name" | "venue_address">,
  sessions: EventSession[]
): string {
  if (sessions.length === 0) return "#";
  const sorted = [...sessions].sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );
  const start = new Date(sorted[0].start_time);
  const end = new Date(sorted[sorted.length - 1].end_time);
  const toUtcStamp = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const sessionSummary = sorted.map((s) => s.name).join(" & ");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Pernikahan ${event.couple_names} (${sessionSummary})`,
    dates: `${toUtcStamp(start)}/${toUtcStamp(end)}`,
    location: `${event.venue_name}, ${event.venue_address}`,
    details: `Sesi undangan: ${sessionSummary}.`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildDeviceResetWhatsappUrl(params: {
  whatsappNumber: string;
  guestName: string;
  inviteToken: string;
}): string {
  const target = sanitizeWhatsappNumber(params.whatsappNumber);
  const text = `Halo Panitia, mohon bantu reset kunci perangkat untuk undangan atas nama ${params.guestName} (kode: ${params.inviteToken}). Terima kasih.`;
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

export function formatCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getRsvpLabel(status: RsvpStatus): string {
  switch (status) {
    case "ATTENDING":
      return "Hadir";
    case "DECLINED":
      return "Berhalangan";
    default:
      return "Belum konfirmasi";
  }
}

export function getGuestDisplayCount(guest: Pick<GuestRecord, "rsvp_status" | "rsvp_pax" | "max_pax">): string {
  if (guest.rsvp_status === "ATTENDING") {
    return `${guest.rsvp_pax} / ${guest.max_pax}`;
  }
  return `maks. ${guest.max_pax}`;
}
