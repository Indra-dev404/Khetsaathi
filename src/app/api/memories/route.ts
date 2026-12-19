import { NextResponse } from "next/server";
import { BadRequest, errorResponse, readFarmerId, readText, requireMemory } from "@/server/http";

export const dynamic = "force-dynamic";

function readId(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0) throw new BadRequest("bad_memory");
  return raw;
}

/** "What I remember about your field": everything Geniffy holds for this farmer. */
export async function GET(req: Request) {
  try {
    const memory = requireMemory();
    const farmerId = readFarmerId(new URL(req.url).searchParams.get("farmerId"));
    return NextResponse.json({ facts: await memory.list(farmerId) });
  } catch (err) {
    return errorResponse(err);
  }
}

/** "My crop / plot changed" or "this is wrong": retire the old memory, learn the right one. */
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const memory = requireMemory();
    const saved = await memory.correct(readFarmerId(body.farmerId), readId(body.id), readText(body.text, 2000));
    return NextResponse.json({ saved });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Forget one memory for good. */
export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const memory = requireMemory();
    await memory.forgetOne(readFarmerId(body.farmerId), readId(body.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
