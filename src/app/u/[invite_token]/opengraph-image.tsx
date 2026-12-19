import { ImageResponse } from "next/og";
import { getRepository } from "@/lib/db/repository";
import { formatGuestGreeting, formatLongDate } from "@/lib/format";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ invite_token: string }>;
}) {
  const { invite_token } = await params;
  const repo = getRepository();
  const context = await repo.getInviteContextByToken(invite_token);

  const coupleNames = context?.event.couple_names ?? "Atelier Invite";
  const greeting = context
    ? `Kepada Yth. ${formatGuestGreeting(context.guest.salutation, context.guest.full_name)}`
    : "Undangan Pernikahan Digital";
  const dateText = context
    ? formatLongDate(context.event.event_date, context.event.timezone)
    : "";
  const venueText = context?.event.venue_name ?? "";
  const sessionText = context
    ? context.sessions.map((s) => s.name).join(" & ")
    : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#FAF8F4",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "56px",
          color: "#1F1D1A",
          border: "1px solid #E4DED3",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            border: "1px solid #E4DED3",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "40px 64px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: 22,
              color: "#766E63",
              marginBottom: 24,
              letterSpacing: "0.02em",
            }}
          >
            {greeting}
          </div>

          <div
            style={{
              fontSize: 64,
              fontFamily: "Georgia, serif",
              lineHeight: 1.15,
              color: "#1F1D1A",
              marginBottom: 20,
            }}
          >
            {coupleNames}
          </div>

          <div
            style={{
              width: 84,
              height: 1,
              backgroundColor: "#8C7248",
              marginBottom: 24,
            }}
          />

          <div style={{ fontSize: 24, color: "#5C564D", marginBottom: 8 }}>
            {dateText}
          </div>
          <div style={{ fontSize: 22, color: "#766E63" }}>
            {sessionText ? `${venueText} | ${sessionText}` : venueText}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
