"use client";

import { Camera, Check, Copy, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CheckinTicketPayload } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";

interface CheckinScannerSheetProps {
  open: boolean;
  onClose: () => void;
  inviteToken: string;
  manualCode: string;
  maxPax: number;
  defaultPax: number;
  onSuccess: (ticket: CheckinTicketPayload) => void;
}

export function CheckinScannerSheet({
  open,
  onClose,
  inviteToken,
  manualCode,
  maxPax,
  defaultPax,
  onSuccess,
}: CheckinScannerSheetProps) {
  const [pax, setPax] = useState(Math.min(Math.max(defaultPax, 1), maxPax));
  const [cameraState, setCameraState] = useState<"idle" | "scanning" | "blocked">("idle");
  const [manualSecret, setManualSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const submittingRef = useRef(false);

  async function stopScanner() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore stop errors if already stopped
      }
      scannerRef.current = null;
    }
  }

  useEffect(() => {
    if (!open) {
      stopScanner();
      setCameraState("idle");
      setError(null);
    }
    return () => {
      stopScanner();
    };
  }, [open]);

  async function submitCheckin(secretValue: string) {
    if (submittingRef.current) return;
    const clean = secretValue.trim();
    if (!clean) {
      setError("Masukkan kode QR meja tamu terlebih dahulu.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/invite/${encodeURIComponent(inviteToken)}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ venueQrSecret: clean, pax }),
      });
      const data = (await res.json()) as {
        code?: string;
        message?: string;
        ticket?: CheckinTicketPayload;
      };

      if (res.ok && data.ticket) {
        await stopScanner();
        onSuccess(data.ticket);
        return;
      }

      if (res.status === 409 && data.ticket) {
        await stopScanner();
        onSuccess(data.ticket);
        return;
      }

      setError(data.message ?? "Check-in gagal. Periksa kode QR meja tamu.");
    } catch {
      setError("Koneksi terganggu. Anda juga dapat menyebutkan kode cadangan kepada panitia.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function startCameraScan() {
    setError(null);
    setCameraState("scanning");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      await stopScanner();
      const instance = new Html5Qrcode("atelier-qr-reader");
      scannerRef.current = instance;
      await instance.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          void submitCheckin(decodedText);
        },
        () => {
          // Ignore frame-by-frame scan misses
        }
      );
    } catch {
      setCameraState("blocked");
      setError(
        "Akses kamera tidak tersedia di peramban ini. Buka tautan di Safari/Chrome atau sebutkan kode cadangan kepada panitia."
      );
    }
  }

  async function copyCurrentUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Check-in meja tamu"
      subtitle="Pindai kode QR di meja penerima tamu untuk membuka tiket hijau."
    >
      <div className="space-y-6">
        <div>
          <p className="text-sm font-medium text-ink">Jumlah tamu yang masuk sekarang</p>
          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              aria-label="Kurangi jumlah masuk"
              disabled={pax <= 1}
              onClick={() => setPax((p) => Math.max(1, p - 1))}
              className="flex h-11 w-11 items-center justify-center rounded-md border border-hairline bg-paper text-ink disabled:opacity-40 cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[5rem] text-center font-serif text-3xl text-ink tabular-nums">
              {pax} <span className="font-sans text-sm text-stone">/ {maxPax} org</span>
            </span>
            <button
              type="button"
              aria-label="Tambah jumlah masuk"
              disabled={pax >= maxPax}
              onClick={() => setPax((p) => Math.min(maxPax, p + 1))}
              className="flex h-11 w-11 items-center justify-center rounded-md border border-hairline bg-paper text-ink disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-hairline bg-ivory">
          <div id="atelier-qr-reader" className={cameraState === "scanning" ? "w-full" : "hidden"} />
          {cameraState !== "scanning" ? (
            <div className="p-5 text-center">
              <Camera className="mx-auto h-6 w-6 text-stone" strokeWidth={1.5} />
              <p className="mt-2 text-sm text-stone">
                Gunakan kamera belakang untuk memindai QR meja penerima tamu.
              </p>
              <button
                type="button"
                onClick={startCameraScan}
                disabled={submitting}
                className="mt-4 inline-flex min-h-[46px] items-center justify-center rounded-md bg-ink px-6 text-sm font-medium text-paper transition-opacity hover:opacity-90 cursor-pointer"
              >
                Aktifkan kamera
              </button>
            </div>
          ) : (
            <div className="border-t border-hairline p-3 text-center">
              <button
                type="button"
                onClick={() => {
                  void stopScanner();
                  setCameraState("idle");
                }}
                className="inline-flex min-h-[40px] items-center justify-center px-4 text-sm font-medium text-stone hover:text-ink cursor-pointer"
              >
                Hentikan kamera
              </button>
            </div>
          )}
        </div>

        {cameraState === "blocked" ? (
          <div className="rounded-lg border border-hairline bg-ivory p-4">
            <p className="text-xs leading-relaxed text-stone">
              Jika Anda membuka undangan dari WhatsApp In-App Browser, salin tautan di bawah lalu
              buka di Safari atau Chrome.
            </p>
            <button
              type="button"
              onClick={copyCurrentUrl}
              className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-md border border-hairline bg-paper px-3.5 text-xs font-medium text-ink hover:bg-ivory cursor-pointer"
            >
              {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedUrl ? "Tautan tersalin" : "Salin tautan untuk Safari/Chrome"}</span>
            </button>
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCheckin(manualSecret);
          }}
          className="border-t border-hairline pt-5"
        >
          <label htmlFor="manual-qr-secret" className="block text-sm font-medium text-ink">
            Atau masukkan kode QR meja secara manual
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="manual-qr-secret"
              type="text"
              value={manualSecret}
              onChange={(e) => setManualSecret(e.target.value)}
              placeholder="Kode dari meja tamu"
              className="min-h-[44px] flex-1 rounded-md border border-hairline bg-paper px-3 font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted focus:border-gold focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-md bg-emerald px-5 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Memeriksa..." : "Masuk"}
            </button>
          </div>
        </form>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="rounded-lg border border-hairline bg-paper px-4 py-3 text-center">
          <p className="text-xs text-muted">Kode cadangan untuk check-in manual panitia</p>
          <p className="mt-1 font-mono text-lg font-medium tracking-widest text-ink">
            {manualCode}
          </p>
        </div>
      </div>
    </BottomSheet>
  );
}
