"use client";

import { Check, Copy, Download } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { DigitalGiftItem } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";

interface DigitalGiftSheetProps {
  open: boolean;
  onClose: () => void;
  gifts: DigitalGiftItem[];
}

export function DigitalGiftSheet({ open, onClose, gifts }: DigitalGiftSheetProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrisMap, setQrisMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    let active = true;
    const qrisItems = gifts.filter((g) => g.type === "qris" && !g.qris_image_url);
    if (qrisItems.length === 0) return;

    Promise.all(
      qrisItems.map(async (item) => {
        const dataUrl = await QRCode.toDataURL(item.account_number, {
          width: 320,
          margin: 2,
          color: {
            dark: "#1F1D1A",
            light: "#FFFFFF",
          },
        });
        return [item.id, dataUrl] as const;
      })
    )
      .then((entries) => {
        if (!active) return;
        setQrisMap(Object.fromEntries(entries));
      })
      .catch(() => {
        // Leave copy ID fallback visible
      });

    return () => {
      active = false;
    };
  }, [open, gifts]);

  async function handleCopy(gift: DigitalGiftItem) {
    try {
      await navigator.clipboard.writeText(gift.account_number);
      setCopiedId(gift.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === gift.id ? null : current));
      }, 2200);
    } catch {
      const el = document.createElement("textarea");
      el.value = gift.account_number;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopiedId(gift.id);
      window.setTimeout(() => setCopiedId(null), 2200);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Amplop digital"
      subtitle="Doa restu Anda merupakan karunia terindah bagi kami."
    >
      <div className="space-y-4">
        {gifts.map((gift) => {
          const isCopied = copiedId === gift.id;
          const qrDataUrl = qrisMap[gift.id];
          return (
            <div
              key={gift.id}
              className="rounded-lg border border-hairline bg-ivory p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{gift.provider}</p>
                  <p className="mt-0.5 text-sm text-stone">{gift.account_name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(gift)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors cursor-pointer ${
                    isCopied
                      ? "border-emerald bg-emerald text-paper"
                      : "border-hairline bg-paper text-ink hover:bg-ivory"
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin nomor</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-3 font-mono text-base font-medium text-ink tabular-nums tracking-tight">
                {gift.account_number}
              </p>

              {gift.type === "qris" && (gift.qris_image_url || qrDataUrl) ? (
                <div className="mt-4 flex flex-col items-center rounded-md border border-hairline bg-white p-4">
                  <img
                    src={gift.qris_image_url || qrDataUrl}
                    alt={`Kode QR ${gift.provider} ${gift.account_name}`}
                    className="h-44 w-44 object-contain"
                  />
                  <a
                    href={gift.qris_image_url || qrDataUrl}
                    download={`qris-${gift.id}.png`}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-hairline bg-paper px-3.5 text-xs font-medium text-ink hover:bg-ivory"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh QRIS</span>
                  </a>
                </div>
              ) : null}

              {gift.note ? (
                <p className="mt-2 text-xs leading-relaxed text-muted">{gift.note}</p>
              ) : null}
            </div>
          );
        })}
      </div>
    </BottomSheet>
  );
}
