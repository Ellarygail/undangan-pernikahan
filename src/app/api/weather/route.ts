import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { formatLongDate } from "@/lib/format";
import type { WeatherForecast } from "@/lib/types";

export const dynamic = "force-dynamic";

interface CachedEntry {
  expiresAt: number;
  data: WeatherForecast;
}

const weatherCache = new Map<string, CachedEntry>();
const CACHE_TTL_MS = 30 * 60 * 1000;

function mapWmoCodeToIndonesian(code: number): string {
  if (code === 0) return "Cerah";
  if (code === 1 || code === 2) return "Cerah berawan";
  if (code === 3) return "Berawan";
  if (code === 45 || code === 48) return "Berkabut tipis";
  if (code >= 51 && code <= 57) return "Gerimis ringan";
  if (code >= 61 && code <= 65) return "Hujan ringan hingga sedang";
  if (code >= 80 && code <= 82) return "Hujan lokal singkat";
  if (code >= 95) return "Hujan disertai petir";
  return "Berawan";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get("event_id")?.trim();

  const repo = getRepository();
  const event = eventId ? await repo.getEventById(eventId) : await repo.getDefaultEvent();
  if (!event) {
    return NextResponse.json({ message: "Acara tidak ditemukan." }, { status: 404 });
  }

  const cacheKey = event.id;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.data, { status: 200 });
  }

  const now = new Date();
  const eventDate = new Date(event.event_date);
  const diffDays = Math.ceil((eventDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const targetLabel = formatLongDate(event.event_date, event.timezone);

  // Open-Meteo provides hourly forecasts up to 16 days ahead
  if (diffDays >= 0 && diffDays <= 15) {
    try {
      const dateParam = eventDate.toISOString().slice(0, 10);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${event.venue_lat}&longitude=${event.venue_lng}&hourly=temperature_2m,precipitation_probability,weather_code&timezone=${encodeURIComponent(
        event.timezone
      )}&start_date=${dateParam}&end_date=${dateParam}`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
      clearTimeout(timeout);

      if (res.ok) {
        const json = (await res.json()) as {
          hourly?: {
            time?: string[];
            temperature_2m?: number[];
            precipitation_probability?: number[];
            weather_code?: number[];
          };
        };
        const times = json.hourly?.time ?? [];
        const temps = json.hourly?.temperature_2m ?? [];
        const probs = json.hourly?.precipitation_probability ?? [];
        const codes = json.hourly?.weather_code ?? [];

        // Target 11:00 local time (midpoint between Akad & Resepsi)
        const targetIdx = Math.max(
          0,
          times.findIndex((t) => t.endsWith("T11:00"))
        );

        const forecast: WeatherForecast = {
          source: "open_meteo",
          locationLabel: event.venue_name,
          targetTimeLabel: `${targetLabel}, pukul 11.00 WIB`,
          temperatureC: typeof temps[targetIdx] === "number" ? Math.round(temps[targetIdx]) : null,
          precipitationProbability:
            typeof probs[targetIdx] === "number" ? Math.round(probs[targetIdx]) : null,
          conditionLabel: mapWmoCodeToIndonesian(codes[targetIdx] ?? 2),
          note: `Prakiraan langsung dari Open-Meteo untuk area ${event.venue_name}.`,
          fetchedAt: new Date().toISOString(),
        };

        weatherCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: forecast });
        return NextResponse.json(forecast, { status: 200 });
      }
    } catch {
      // Fall through cleanly to honest unavailable state below
    }
  }

  const forecast: WeatherForecast = {
    source: diffDays > 15 ? "seasonal_estimate" : "unavailable",
    locationLabel: event.venue_name,
    targetTimeLabel: targetLabel,
    temperatureC: null,
    precipitationProbability: null,
    conditionLabel:
      diffDays > 15 ? "Prakiraan otomatis aktif H-15" : "Data cuaca belum tersedia",
    note:
      diffDays > 15
        ? "Layanan Open-Meteo menampilkan prakiraan per jam mulai 15 hari sebelum hari acara. Karena sebagian area berada di taman terbuka, kami sarankan memeriksa kembali mendekati hari-H."
        : "Tidak dapat terhubung ke layanan Open-Meteo saat ini. Coba muat ulang beberapa saat lagi.",
    fetchedAt: new Date().toISOString(),
  };

  weatherCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60 * 1000, data: forecast });
  return NextResponse.json(forecast, { status: 200 });
}
