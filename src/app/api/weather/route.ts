import { NextResponse } from "next/server";
import { placeByKey } from "@/server/farmers";
import { readAsOf } from "@/server/http";
import { getWeather } from "@/server/weather";

export const dynamic = "force-dynamic";

/** The forecast for one place, so the screen can show weather before the farmer asks anything. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const place = placeByKey(q.get("placeKey") ?? "");
  if (!place) return NextResponse.json({ error: "bad_place" }, { status: 400 });
  try {
    const weather = await getWeather(place.lat, place.lon, readAsOf(Number(q.get("daysAgo") ?? 0)));
    return NextResponse.json({ weather });
  } catch (err) {
    console.error("[weather] failed:", err);
    return NextResponse.json({ error: "weather_unreachable" }, { status: 502 });
  }
}
