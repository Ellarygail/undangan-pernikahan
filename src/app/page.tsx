import Link from "next/link";
import { getRepository } from "@/lib/db/repository";
import { formatLongDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const repo = getRepository();
  const event = await repo.getDefaultEvent();
  const dateText = formatLongDate(event.event_date, event.timezone);

  const sampleLinks = [
    {
      href: "/u/nadia-vip-01",
      label: "Dr. Hendra Wijaya",
      detail: "Akad dan Resepsi, kuota 2 orang (belum RSVP)",
    },
    {
      href: "/u/nadia-res-02",
      label: "Rania Kusuma",
      detail: "Khusus Resepsi, kuota 2 orang (sudah RSVP hadir)",
    },
    {
      href: "/u/nadia-fam-04",
      label: "Alya & Reza Mahendra",
      detail: "Sudah check-in (tiket layar hijau siap tampil)",
    },
    {
      href: "/u/nadia-lock-07",
      label: "Fajar Nugroho",
      detail: "Simulasi tautan terkunci perangkat lain",
    },
  ];

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[680px] flex-col justify-between px-6 py-14 sm:py-20">
      <div>
        <h1
          className="font-serif text-[clamp(2.5rem,7vw,3.5rem)] leading-[1.08] font-normal text-ink"
          style={{ letterSpacing: "-0.02em" }}
        >
          Atelier Invite
        </h1>
        <p className="mt-4 max-w-[48ch] text-base leading-relaxed text-stone">
          Undangan pernikahan digital editorial untuk {event.couple_names}. {dateText} di{" "}
          {event.venue_name}.
        </p>

        <div className="mt-10 border-t border-hairline pt-8">
          <h2 className="font-serif text-2xl font-medium text-ink">
            Pratinjau tautan tamu
          </h2>
          <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
            {sampleLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex min-h-[60px] flex-col justify-center gap-0.5 py-3.5 transition-colors hover:bg-ivory -mx-3 px-3 rounded-md"
                >
                  <span className="text-sm font-medium text-ink">{item.label}</span>
                  <span className="text-xs text-stone">{item.detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-10">
          <Link
            href="/admin"
            className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-ink px-6 text-sm font-medium text-paper transition-opacity hover:opacity-90"
          >
            Buka Dashboard Pengelola &amp; Panitia
          </Link>
        </div>
      </div>

      <footer className="mt-16 border-t border-hairline pt-6 text-xs text-muted">
        Atelier Invite v1.0. Tampilan optimal untuk peramban mobile dan WhatsApp In-App Browser.
      </footer>
    </main>
  );
}
