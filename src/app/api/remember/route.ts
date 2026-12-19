import { NextResponse } from "next/server";
import { errorResponse, readAsOf, readText, readWho, requireConsent, requireMemory } from "@/server/http";
import type { MemoryKind } from "@/memory";

const TITLES: Record<string, string> = {
  field_record: "Field record",
  advice_reply: "Farmer's answer to a next step",
  outcome: "How the earlier advice went",
  farmer_said: "Farmer said",
};

/**
 * Save something the farmer said, with its date.
 * `eventDate` (YYYY-MM-DD) is for things that happened on a past day: a sowing,
 * a spray, storm damage. It goes to Geniffy as said_at.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const memory = requireMemory();
    const who = readWho(body.farmer);
    requireConsent(body.consent);
    const text = readText(body.text);
    const kind: MemoryKind = ["field_record", "advice_reply", "outcome"].includes(body.kind) ? body.kind : "farmer_said";
    let saidAt = readAsOf(body.demoDaysAgo);
    if (typeof body.eventDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.eventDate)) {
      const at = new Date(`${body.eventDate}T09:00:00+05:30`);
      if (!Number.isNaN(at.getTime()) && at.getTime() <= Date.now()) saidAt = at;
    }
    const saved = await memory.remember(who.farmerId, { farmerName: who.farmerName, text, kind, saidAt, title: TITLES[kind] });
    return NextResponse.json({ saved });
  } catch (err) {
    return errorResponse(err);
  }
}
