import { NextResponse } from "next/server";
import { errorResponse, readFarmerId, readText, requireMemory } from "@/server/http";

export const dynamic = "force-dynamic";

/** Has Geniffy finished learning from what was just saved? (Learning can take up to a minute.) */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const memory = requireMemory();
    const farmerId = readFarmerId(url.searchParams.get("farmerId"));
    const id = readText(url.searchParams.get("id"), 120);
    return NextResponse.json({ source: await memory.sourceStatus(farmerId, id) });
  } catch (err) {
    return errorResponse(err);
  }
}
