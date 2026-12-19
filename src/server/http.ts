import "server-only";
import { NextResponse } from "next/server";
import { getMemory, MemoryError, type FarmerMemory } from "@/memory";
import { ModelError } from "./llm";
import { placeByKey, validFarmerId, type Place } from "./farmers";

/** Small helpers shared by the API routes: who is asking, and errors in plain words. */

export interface Who {
  farmerId: string;
  farmerName: string;
  place: Place;
}

export class BadRequest extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function requireMemory(): FarmerMemory {
  const memory = getMemory();
  if (!memory) throw new BadRequest("no_geniffy_key", 503);
  return memory;
}

/** There is no sign-in in this demo: the farmer is whoever the screen picked. */
export function readWho(raw: unknown): Who {
  const f = (raw ?? {}) as Record<string, unknown>;
  if (!validFarmerId(f.id)) throw new BadRequest("bad_farmer");
  const place = typeof f.placeKey === "string" ? placeByKey(f.placeKey) : undefined;
  if (!place) throw new BadRequest("bad_place");
  const name = typeof f.name === "string" ? f.name.trim().slice(0, 60) : "";
  if (!name) throw new BadRequest("bad_name");
  return { farmerId: f.id, farmerName: name, place };
}

export function readFarmerId(raw: unknown): string {
  if (!validFarmerId(raw)) throw new BadRequest("bad_farmer");
  return raw;
}

export function readText(raw: unknown, max = 1000): string {
  if (typeof raw !== "string") throw new BadRequest("bad_text");
  const text = raw.trim();
  if (!text || text.length > max) throw new BadRequest("bad_text");
  return text;
}

/** Nothing is saved without the farmer's consent. */
export function requireConsent(raw: unknown) {
  if (raw !== true) throw new BadRequest("no_consent", 403);
}

/** The demo date control: date this conversation N days in the past (0 to 30). */
export function readAsOf(raw: unknown): Date {
  const n = typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, Math.min(30, Math.round(raw))) : 0;
  return new Date(Date.now() - n * 86400000);
}

export function errorResponse(err: unknown) {
  if (err instanceof BadRequest) return NextResponse.json({ error: err.code }, { status: err.status });
  if (err instanceof MemoryError) {
    const code = err.code === "auth" ? "geniffy_auth" : err.code === "unreachable" ? "geniffy_unreachable" : "geniffy_error";
    return NextResponse.json({ error: code, requestId: err.requestId ?? null }, { status: 502 });
  }
  if (err instanceof ModelError) {
    const code = err.message.includes("GEMINI_API_KEY") ? "no_gemini_key" : err.status === 404 ? "gemini_model" : "gemini_error";
    return NextResponse.json({ error: code }, { status: 502 });
  }
  console.error("[api] unexpected error:", err);
  return NextResponse.json({ error: "server_error" }, { status: 500 });
}
