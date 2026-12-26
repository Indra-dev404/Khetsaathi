import { NextResponse } from "next/server";
import { callModel } from "@/server/llm";
import { errorResponse, readText } from "@/server/http";

export const dynamic = "force-dynamic";

/**
 * Geniffy stores what it learned as short English notes. This route only re-words one
 * such note into simple Bengali for the farmer's screen. Nothing is saved, nothing is
 * added: the memory itself still comes from Geniffy.
 */
const SYSTEM = [
  "You translate one short farm memory note into simple, everyday Bengali that a village farmer in West Bengal understands.",
  "Translate only. Do not add advice, facts, dates or names that are not in the note. Keep dates and times, written in Bengali.",
  "Speak to the farmer as আপনি. Use Bengali script only, no English words.",
  'Put the Bengali sentence in "advice". Set "next_step", "when" and "when_date" to empty strings, "check_in" to null and "used_memory_ids" to [].',
].join(" ");

const hasBengali = (s: string) => /[\u0980-\u09FF]/.test(s);

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { text?: unknown };
    const text = readText(body.text, 600);
    if (process.env.KHET_KHATA_TEST_DOUBLE === "1") return NextResponse.json({ text, translated: false });
    const draft = await callModel(SYSTEM, text);
    const out = (draft.advice ?? "").trim();
    if (!out || !hasBengali(out) || out.length > 900) return NextResponse.json({ text, translated: false });
    return NextResponse.json({ text: out, translated: true });
  } catch (err) {
    return errorResponse(err);
  }
}
