import { NextResponse } from "next/server";
import { errorResponse, readFarmerId, requireMemory } from "@/server/http";

/** "Forget me": erase this farmer's whole Geniffy space. Cannot be undone. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const memory = requireMemory();
    await memory.forgetFarmer(readFarmerId(body.farmerId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
