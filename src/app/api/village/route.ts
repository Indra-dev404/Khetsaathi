import { NextResponse } from "next/server";
import { getMemory, spaceFor } from "@/memory";
import { DEMO_FARMERS, placeByKey } from "@/server/farmers";
import { getWeather } from "@/server/weather";

export const dynamic = "force-dynamic";

/**
 * Village view for an extension worker: per farmer, the storm or heavy-rain alert
 * for their place and whether their notebook holds anything. It shows counts
 * only, never what a farmer said.
 */
export async function GET() {
  const memory = getMemory();
  let counts: Record<string, number> | null = null;
  try {
    counts = memory ? await memory.spacesWithMemory() : null;
  } catch {
    counts = null;
  }
  const rows = await Promise.all(
    DEMO_FARMERS.map(async (f) => {
      const place = placeByKey(f.placeKey)!;
      const weather = await getWeather(place.lat, place.lon).catch(() => null);
      return {
        id: f.id,
        name: f.name,
        nameEn: f.nameEn,
        placeBn: place.bn,
        placeEn: place.en,
        alert: weather?.alert ?? null,
        alertDate: weather?.alertDate ?? null,
        today: weather?.days[0] ?? null,
        sprayDays: weather?.sprayDays ?? [],
        memories: counts ? (counts[spaceFor(f.id)] ?? 0) : null,
      };
    }),
  );
  return NextResponse.json({ rows });
}
