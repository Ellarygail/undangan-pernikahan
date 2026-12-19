"use client";

import { Car, CloudSun, Shirt } from "lucide-react";
import { useEffect, useState } from "react";
import type { PublicEventRecord, WeatherForecast } from "@/lib/types";
import { BottomSheet } from "./BottomSheet";

interface LogisticsSheetProps {
  open: boolean;
  onClose: () => void;
  event: PublicEventRecord;
}

export function LogisticsSheet({ open, onClose, event }: LogisticsSheetProps) {
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || weather) return;
    setLoading(true);
    fetch(`/api/weather?event_id=${encodeURIComponent(event.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WeatherForecast | null) => {
        if (data) setWeather(data);
      })
      .catch(() => {
        setWeather(null);
      })
      .finally(() => setLoading(false));
  }, [open, event.id, weather]);

  const encodedName = encodeURIComponent(event.venue_name);
  const grabUrl = `https://grab.onelink.me/2695613898?af_dp=grab%3A%2F%2Fopen%3FscreenType%3DBOOKING%26dropOffLatitude%3D${event.venue_lat}%26dropOffLongitude%3D${event.venue_lng}%26dropOffAddress%3D${encodedName}`;
  const gojekUrl = `https://gojek.link/goride?dropoff_lat=${event.venue_lat}&dropoff_lng=${event.venue_lng}&dropoff_name=${encodedName}`;

  const swatches = event.dress_code?.swatches ?? [];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Panduan hari acara"
      subtitle={event.venue_name}
    >
      <div className="space-y-7">
        <section>
          <div className="flex items-center gap-2 text-ink">
            <CloudSun className="h-4 w-4 text-gold" strokeWidth={1.6} />
            <h3 className="text-sm font-semibold">Prakiraan cuaca</h3>
          </div>
          <div className="mt-3 rounded-lg border border-hairline bg-ivory p-4">
            {loading ? (
              <p className="text-sm text-stone">Memuat informasi cuaca...</p>
            ) : weather ? (
              <>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-sm font-medium text-ink">
                    {weather.conditionLabel}
                  </p>
                  {weather.temperatureC !== null ? (
                    <p className="font-mono text-sm font-medium text-ink tabular-nums">
                      {weather.temperatureC}°C
                    </p>
                  ) : null}
                </div>
                {weather.precipitationProbability !== null ? (
                  <p className="mt-1 text-xs text-stone tabular-nums">
                    Peluang hujan sekitar {weather.precipitationProbability}% ({weather.targetTimeLabel})
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-stone">{weather.targetTimeLabel}</p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-muted">{weather.note}</p>
              </>
            ) : (
              <p className="text-sm text-stone">
                Prakiraan cuaca belum dapat dimuat saat ini.
              </p>
            )}
          </div>
        </section>

        <section>
          <div className="flex items-center gap-2 text-ink">
            <Car className="h-4 w-4 text-gold" strokeWidth={1.6} />
            <h3 className="text-sm font-semibold">Transportasi daring</h3>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-stone">
            Titik tujuan otomatis diarahkan ke gerbang utama {event.venue_name}.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <a
              href={grabUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink transition-colors hover:bg-ivory"
            >
              Pesan Grab
            </a>
            <a
              href={gojekUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink transition-colors hover:bg-ivory"
            >
              Pesan Gojek
            </a>
          </div>
          <p className="mt-2 text-xs text-muted">
            Jika aplikasi tidak terpasang, tautan akan membuka halaman pemesanan atau aplikasi peta ponsel Anda.
          </p>
        </section>

        <section>
          <div className="flex items-center gap-2 text-ink">
            <Shirt className="h-4 w-4 text-gold" strokeWidth={1.6} />
            <h3 className="text-sm font-semibold">Dress code</h3>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-stone">
            {event.dress_code?.summary ?? "Busana semi-formal yang nyaman untuk area taman."}
          </p>
          {swatches.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-4">
              {swatches.map((swatch) => (
                <div key={swatch.name} className="flex flex-col items-center gap-1.5">
                  <span
                    className="h-9 w-9 rounded-full border border-hairline"
                    style={{ backgroundColor: swatch.hex }}
                    aria-hidden="true"
                  />
                  <span className="text-xs text-stone">{swatch.name}</span>
                </div>
              ))}
            </div>
          ) : null}
          {event.dress_code?.note ? (
            <p className="mt-3 text-xs leading-relaxed text-muted">{event.dress_code.note}</p>
          ) : null}
        </section>
      </div>
    </BottomSheet>
  );
}
