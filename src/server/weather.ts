import "server-only";

/**
 * Weather from Open-Meteo (no key). Small daily payload only, and the alert
 * rules are plain code, not the model: wind and rain thresholds decide whether
 * the next step must be about protecting the crop.
 */

export interface Day {
  date: string; // YYYY-MM-DD, India time
  rainMm: number;
  rainChancePct: number | null;
  windKmh: number;
  gustKmh: number;
  tMax: number;
  tMin: number;
}

export type AlertLevel = "none" | "heavy_rain" | "storm" | "cyclone";

export interface Weather {
  days: Day[]; // "today" first, then the following days
  alert: AlertLevel;
  alertDate: string | null;
  /** Dry, calm days in the window that suit spraying. */
  sprayDays: string[];
  source: "open-meteo";
}

// Thresholds. Rain follows the India Meteorological Department's daily classes
// (heavy from 64.5 mm, very heavy from 115.6 mm). Wind: a cyclonic storm starts
// at 62 km/h sustained; gusts from 62 km/h or sustained wind from 50 km/h are
// treated here as a storm warning for standing crops.
const HEAVY_RAIN_MM = 64.5;
const VERY_HEAVY_RAIN_MM = 115.6;
const STORM_WIND_KMH = 50;
const STORM_GUST_KMH = 62;
const CYCLONE_WIND_KMH = 62;
const CYCLONE_GUST_KMH = 90;

export function classify(days: Day[]): { alert: AlertLevel; alertDate: string | null } {
  let alert: AlertLevel = "none";
  let alertDate: string | null = null;
  const rank: Record<AlertLevel, number> = { none: 0, heavy_rain: 1, storm: 2, cyclone: 3 };
  for (const d of days) {
    let level: AlertLevel = "none";
    if (d.windKmh >= CYCLONE_WIND_KMH || d.gustKmh >= CYCLONE_GUST_KMH || (d.rainMm >= VERY_HEAVY_RAIN_MM && d.gustKmh >= STORM_GUST_KMH)) level = "cyclone";
    else if (d.windKmh >= STORM_WIND_KMH || d.gustKmh >= STORM_GUST_KMH) level = "storm";
    else if (d.rainMm >= HEAVY_RAIN_MM) level = "heavy_rain";
    if (rank[level] > rank[alert]) {
      alert = level;
      alertDate = d.date;
    }
  }
  return { alert, alertDate };
}

export function sprayDays(days: Day[]): string[] {
  return days
    .filter((d) => d.rainMm < 1 && (d.rainChancePct ?? 0) < 30 && d.windKmh < 15)
    .map((d) => d.date);
}

function istDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

/**
 * Five days of weather starting at `asOf` (India time). When `asOf` is in the
 * past (the demo date control), Open-Meteo's past_days gives what the weather
 * actually was from that day on.
 */
export async function getWeather(lat: number, lon: number, asOf: Date = new Date()): Promise<Weather> {
  const today = istDate(new Date());
  const start = istDate(asOf);
  const daysBack = Math.max(0, Math.min(30, Math.round((Date.parse(today) - Date.parse(start)) / 86400000)));
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set(
    "daily",
    "precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,temperature_2m_max,temperature_2m_min",
  );
  url.searchParams.set("timezone", "Asia/Kolkata");
  url.searchParams.set("forecast_days", "5");
  if (daysBack > 0) url.searchParams.set("past_days", String(daysBack));

  const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
  const json = (await res.json()) as {
    daily: {
      time: string[];
      precipitation_sum: (number | null)[];
      precipitation_probability_max: (number | null)[];
      wind_speed_10m_max: (number | null)[];
      wind_gusts_10m_max: (number | null)[];
      temperature_2m_max: (number | null)[];
      temperature_2m_min: (number | null)[];
    };
  };
  const d = json.daily;
  const all: Day[] = d.time.map((date, i) => ({
    date,
    rainMm: d.precipitation_sum[i] ?? 0,
    rainChancePct: d.precipitation_probability_max[i],
    windKmh: d.wind_speed_10m_max[i] ?? 0,
    gustKmh: d.wind_gusts_10m_max[i] ?? 0,
    tMax: d.temperature_2m_max[i] ?? 0,
    tMin: d.temperature_2m_min[i] ?? 0,
  }));
  const from = all.findIndex((x) => x.date >= start);
  const days = all.slice(from < 0 ? 0 : from, (from < 0 ? 0 : from) + 5);
  return { days, ...classify(days), sprayDays: sprayDays(days), source: "open-meteo" };
}
