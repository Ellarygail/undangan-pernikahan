"use client";

import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { GalleryPhotoRecord } from "@/lib/types";

interface LightboxModalProps {
  photos: GalleryPhotoRecord[];
  index: number | null;
  onClose: () => void;
  onChangeIndex: (next: number) => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 3;
const TOGGLE_SCALE = 1.8;

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

function getTouchDistance(t1: React.Touch, t2: React.Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

export function LightboxModal({
  photos,
  index,
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  const [scale, setScale] = useState(MIN_SCALE);
  const touchStartX = useRef<number | null>(null);
  const pinchStartDistance = useRef<number | null>(null);
  const pinchStartScale = useRef<number>(MIN_SCALE);
  const wasPinching = useRef<boolean>(false);

  const zoomed = scale > 1.05;

  useEffect(() => {
    setScale(MIN_SCALE);
  }, [index]);

  useEffect(() => {
    if (index === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onChangeIndex((index + 1) % photos.length);
      if (e.key === "ArrowLeft") onChangeIndex((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [index, photos.length, onClose, onChangeIndex]);

  const current = index !== null ? photos[index] : null;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      wasPinching.current = true;
      touchStartX.current = null;
      pinchStartDistance.current = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartScale.current = scale;
      return;
    }

    if (e.touches.length === 1 && !zoomed) {
      wasPinching.current = false;
      touchStartX.current = e.touches[0]?.clientX ?? null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistance.current) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      if (pinchStartDistance.current > 0) {
        const nextScale = clampScale(
          pinchStartScale.current * (dist / pinchStartDistance.current)
        );
        setScale(nextScale);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      pinchStartDistance.current = null;
    }

    if (wasPinching.current) {
      if (e.touches.length === 0) {
        wasPinching.current = false;
      }
      return;
    }

    if (zoomed || touchStartX.current === null || index === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 48) return;
    if (delta < 0) {
      onChangeIndex((index + 1) % photos.length);
    } else {
      onChangeIndex((index - 1 + photos.length) % photos.length);
    }
  };

  const handleToggleZoom = () => {
    setScale((prev) => (prev > 1.05 ? MIN_SCALE : TOGGLE_SCALE));
  };

  return (
    <AnimatePresence>
      {current && index !== null ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Penampil foto layar penuh"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-ink text-paper"
          style={{
            paddingTop: "max(1rem, env(safe-area-inset-top))",
            paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
          }}
        >
          <div className="flex items-center justify-between px-4 py-2">
            <span className="font-mono text-xs text-paper/80 tabular-nums">
              {index + 1} / {photos.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleZoom}
                aria-label={zoomed ? "Perkecil foto" : "Perbesar foto"}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-paper/20 text-paper hover:bg-paper/10 cursor-pointer"
              >
                {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup galeri"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-paper/20 text-paper hover:bg-paper/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="relative flex flex-1 items-center justify-center overflow-auto px-4"
            style={{ touchAction: zoomed ? "pan-x pan-y pinch-zoom" : "pan-y pinch-zoom" }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className={`relative h-[70dvh] w-full max-w-[720px] transition-transform duration-150 ease-out ${
                zoomed ? "cursor-zoom-out" : "cursor-zoom-in"
              }`}
              style={{ transform: `scale(${scale})` }}
              onClick={handleToggleZoom}
            >
              <Image
                src={current.image_url}
                alt={current.caption ?? `Foto ${index + 1}`}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>

            <button
              type="button"
              onClick={() => onChangeIndex((index - 1 + photos.length) % photos.length)}
              aria-label="Foto sebelumnya"
              className="absolute left-3 hidden h-11 w-11 items-center justify-center rounded-full border border-paper/20 bg-ink/60 text-paper hover:bg-ink/80 sm:flex cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeIndex((index + 1) % photos.length)}
              aria-label="Foto berikutnya"
              className="absolute right-3 hidden h-11 w-11 items-center justify-center rounded-full border border-paper/20 bg-ink/60 text-paper hover:bg-ink/80 sm:flex cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {current.caption ? (
            <p className="px-6 py-3 text-center text-sm text-paper/85">
              {current.caption}
            </p>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
