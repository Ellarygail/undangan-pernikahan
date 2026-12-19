import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { DeviceLockedView } from "@/components/invite/DeviceLockedView";
import { InviteExperience } from "@/components/invite/InviteExperience";
import { getRepository } from "@/lib/db/repository";
import { formatGuestGreeting, formatLongDate } from "@/lib/format";
import { loadInviteWithDeviceCheck } from "@/lib/invite-service";
import { getDeviceCookieName } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ invite_token: string }>;
}): Promise<Metadata> {
  const { invite_token } = await params;
  const repo = getRepository();
  const context = await repo.getInviteContextByToken(invite_token);

  if (!context) {
    return {
      title: "Undangan Tidak Ditemukan | Atelier Invite",
      robots: { index: false, follow: false },
    };
  }

  const greeting = formatGuestGreeting(context.guest.salutation, context.guest.full_name);
  const dateText = formatLongDate(context.event.event_date, context.event.timezone);

  return {
    title: `Undangan untuk ${greeting} | ${context.event.couple_names}`,
    description: `Kepada Yth. ${greeting}. Kami mengundang Anda pada pernikahan ${context.event.couple_names}, ${dateText} di ${context.event.venue_name}.`,
    robots: { index: false, follow: false },
    openGraph: {
      title: `Kepada Yth. ${greeting}`,
      description: `Pernikahan ${context.event.couple_names}, ${dateText} di ${context.event.venue_name}.`,
      type: "website",
    },
  };
}

export default async function GuestInvitePage({
  params,
}: {
  params: Promise<{ invite_token: string }>;
}) {
  const { invite_token } = await params;
  const cookieStore = await cookies();
  const headerList = await headers();
  const existingCookie = cookieStore.get(getDeviceCookieName(invite_token))?.value ?? null;
  const userAgent = headerList.get("user-agent");

  const result = await loadInviteWithDeviceCheck({
    token: invite_token,
    deviceCookie: existingCookie,
    userAgent,
    bindIfUnlocked: false,
  });

  if (result.status === "NOT_FOUND") {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif text-4xl font-medium text-ink">
          Undangan tidak ditemukan
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-stone">
          Periksa kembali tautan yang Anda terima melalui WhatsApp atau hubungi panitia acara.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-[44px] items-center justify-center rounded-md border border-hairline px-6 text-sm font-medium text-ink hover:bg-ivory transition-colors"
        >
          Kembali ke halaman awal
        </Link>
      </main>
    );
  }

  if (result.status === "DEVICE_LOCKED" && result.lockedMeta) {
    return (
      <DeviceLockedView
        guestName={result.lockedMeta.guestName}
        salutation={result.lockedMeta.salutation}
        coupleNames={result.lockedMeta.coupleNames}
        whatsappNumber={result.lockedMeta.whatsappNumber}
        inviteToken={result.lockedMeta.inviteToken}
      />
    );
  }

  if (!result.payload) {
    return null;
  }

  return <InviteExperience initialData={result.payload} />;
}
