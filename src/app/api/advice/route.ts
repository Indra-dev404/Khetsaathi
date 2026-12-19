import { NextResponse } from "next/server";
import { testDoubleOn } from "@/memory";
import { geminiKeyPresent } from "@/server/llm";
import { runTurn } from "@/server/advice";
import { BadRequest, errorResponse, readAsOf, readWho, requireMemory } from "@/server/http";

export const maxDuration = 60;

/** One conversation turn: recall from Geniffy, read the weather, advise, save what the farmer said. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const memory = requireMemory();
    if (!testDoubleOn() && !geminiKeyPresent()) throw new BadRequest("no_gemini_key", 503);
    const who = readWho(body.farmer);
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 1000) : "";
    const result = await runTurn({
      memory,
      ...who,
      message,
      lang: body.lang === "en" ? "en" : "bn",
      asOf: readAsOf(body.demoDaysAgo),
      save: body.consent === true,
      kind: body.kind === "outcome" ? "outcome" : "farmer_said",
      useTestDoubleModel: testDoubleOn(),
    });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
