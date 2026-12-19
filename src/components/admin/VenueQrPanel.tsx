"use client";

import { Maximize2, Minimize2, Printer } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { EventRecord } from "@/lib/types";

interface VenueQrPanelProps {
  event: EventRecord;
}

export function VenueQrPanel({ event }: VenueQrPanelProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(event.venue_qr_secret, {
      width: 560,
      margin: 2,
      color: {
        dark: "#1F1D1A",
        light: "#FFFFFF",
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [event.venue_qr_secret]);

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper p-8" : "space-y-6"}>
      {!fullscreen ? (
        <div className="border-b border-hairline pb-4">
          <h1 className="font-serif text-3xl font-medium text-ink">QR meja penerima tamu</h1>
          <p className="mt-1 text-sm text-stone">
            Tampilkan di tablet meja registrasi atau cetak agar tamu dapat memindai dari undangan masing-masing.
          </p>
        </div>
      ) : null}

      <div className="mx-auto flex w-full max-w-[460px] flex-col items-center rounded-lg border border-hairline bg-white p-8 text-center">
        <p className="font-serif text-2xl font-medium text-ink">{event.couple_names}</p>
        <p className="mt-1 text-sm text-stone">{event.venue_name}</p>

        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="Kode QR meja penerima tamu"
            className="mt-6 h-64 w-64 sm:h-72 sm:w-72"
          />
        ) : (
          <div className="mt-6 flex h-64 w-64 items-center justify-center bg-ivory text-sm text-muted">
            Membuat kode QR...
          </div>
        )}

        <p className="mt-5 text-sm text-stone">
          Buka undangan Anda, pilih menu Check-in, lalu arahkan kamera ke kode ini.
        </p>
        <p className="mt-3 font-mono text-xs text-muted">{event.venue_qr_secret}</p>

        <div className="mt-6 flex flex-wrap justify-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-ivory cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span>{fullscreen ? "Keluar layar penuh" : "Mode tablet layar penuh"}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-ink px-4 text-sm font-medium text-paper hover:opacity-90 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak</span>
          </button>
        </div>
      </div>
    </div>
  );
}
