import { NextResponse } from "next/server";
import { errorResponse, readWho, requireConsent, requireMemory } from "@/server/http";

/** After the farmer says yes: name the person this Geniffy space is about. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const memory = requireMemory();
    const who = readWho(body.farmer);
    requireConsent(body.consent);
    await memory.introduce(
      who.farmerId,
      who.farmerName,
      `A small farmer near ${who.place.en}, West Bengal, India. Synthetic test profile for the KhetSaathi field notebook.`,
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
