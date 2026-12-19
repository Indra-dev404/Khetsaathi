import { NextResponse } from "next/server";
import { getMemory, testDoubleOn } from "@/memory";
import { geminiKeyPresent } from "@/server/llm";
import { DEMO_FARMERS, PLACES } from "@/server/farmers";

export const dynamic = "force-dynamic";

/** Which keys are present (never the keys themselves), and the synthetic farmers and places. */
export async function GET() {
  const memory = getMemory();
  return NextResponse.json({
    memory: memory?.provider ?? null,
    model: testDoubleOn() ? "test-double" : geminiKeyPresent() ? "gemini" : null,
    testDouble: testDoubleOn(),
    farmers: DEMO_FARMERS,
    places: PLACES.map(({ key, bn, en }) => ({ key, bn, en })),
  });
}
