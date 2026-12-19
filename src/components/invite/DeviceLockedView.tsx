import { Lock } from "lucide-react";
import { buildDeviceResetWhatsappUrl, formatGuestGreeting } from "@/lib/format";

interface DeviceLockedViewProps {
  guestName: string;
  salutation: string;
  coupleNames: string;
  whatsappNumber: string;
  inviteToken: string;
}

export function DeviceLockedView({
  guestName,
  salutation,
  coupleNames,
  whatsappNumber,
  inviteToken,
}: DeviceLockedViewProps) {
  const greeting = formatGuestGreeting(salutation, guestName);
  const waUrl = buildDeviceResetWhatsappUrl({
    whatsappNumber,
    guestName: greeting,
    inviteToken,
  });

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center px-8 py-14 text-center">
      <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-ivory text-stone">
        <Lock className="h-5 w-5" strokeWidth={1.5} />
      </div>

      <h1 className="font-serif text-[34px] leading-tight font-medium text-ink">
        Undangan sudah terikat pada perangkat lain
      </h1>

      <p className="mt-5 max-w-[36ch] text-sm leading-relaxed text-stone">
        Tautan atas nama <span className="font-medium text-ink">{greeting}</span> untuk
        pernikahan {coupleNames} telah dibuka sebelumnya pada perangkat berbeda.
      </p>

      <p className="mt-3 max-w-[36ch] text-sm leading-relaxed text-muted">
        Jika Anda berganti ponsel atau membukanya melalui peramban lain, minta panitia untuk
        mereset kunci perangkat Anda.
      </p>

      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-9 inline-flex min-h-[48px] w-full max-w-[280px] items-center justify-center rounded-md bg-ink px-6 text-sm font-medium text-paper transition-opacity hover:opacity-90"
      >
        Hubungi panitia via WhatsApp
      </a>

      <p className="mt-6 font-mono text-xs text-muted">Kode tamu: {inviteToken}</p>
    </main>
  );
}
