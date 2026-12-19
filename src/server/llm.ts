import "server-only";

/**
 * The one file that talks to the language model. Today that is Google Gemini,
 * over its plain REST endpoint, so swapping the provider means rewriting only
 * `callModel` below. The model is used for wording only: weather alerts and
 * spray windows are worked out in code (weather.ts), memory comes from Geniffy.
 */

export interface AdviceDraft {
  /** At most three short sentences, in the farmer's language. Read aloud. */
  advice: string;
  /** Exactly one action. */
  next_step: string;
  /** When to do it, in words (day and time window). */
  when: string;
  /** The day to do it, YYYY-MM-DD. */
  when_date: string;
  /** A question about how the earlier advice went, or null when there is nothing to check. */
  check_in: string | null;
  /** Ids of the remembered facts the advice used. */
  used_memory_ids: number[];
}

export class ModelError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ModelError";
    this.status = status;
  }
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";

/** True when a key for either supported model provider (Groq or Gemini) is present. */
export function geminiKeyPresent(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim());
}

const JSON_SHAPE_NOTE = [
  "Reply with one JSON object only, no other text, with exactly these keys:",
  '"advice" (string), "next_step" (string), "when" (string), "when_date" (string, YYYY-MM-DD),',
  '"check_in" (string or null), "used_memory_ids" (array of integers).',
].join(" ");

/**
 * Groq's OpenAI-compatible endpoint. Used when GROQ_API_KEY is set, for accounts
 * where Google does not offer the Gemini free tier.
 */
async function callGroq(key: string, system: string, user: string): Promise<AdviceDraft> {
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: `${system}\n\n${JSON_SHAPE_NOTE}` },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    console.error(`[groq] ${model} answered ${res.status}: ${detail}`);
    throw new ModelError(`Groq answered ${res.status}.`, res.status);
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content ?? "";
  try {
    const d = JSON.parse(text) as Partial<AdviceDraft>;
    return {
      advice: String(d.advice ?? ""),
      next_step: String(d.next_step ?? ""),
      when: String(d.when ?? ""),
      when_date: String(d.when_date ?? ""),
      check_in: typeof d.check_in === "string" && d.check_in.trim() ? d.check_in : null,
      used_memory_ids: Array.isArray(d.used_memory_ids) ? d.used_memory_ids.map(Number).filter(Number.isFinite) : [],
    };
  } catch {
    throw new ModelError("Groq did not return JSON");
  }
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    advice: { type: "STRING" },
    next_step: { type: "STRING" },
    when: { type: "STRING" },
    when_date: { type: "STRING" },
    check_in: { type: "STRING", nullable: true },
    used_memory_ids: { type: "ARRAY", items: { type: "INTEGER" } },
  },
  required: ["advice", "next_step", "when", "when_date", "used_memory_ids"],
};

export async function callModel(system: string, user: string): Promise<AdviceDraft> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) return callGroq(groqKey, system, user);
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new ModelError("GEMINI_API_KEY is not set");
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    console.error(`[gemini] ${model} answered ${res.status}: ${detail}`);
    const hint = res.status === 404 ? ` Model "${model}" was not found for this key: set GEMINI_MODEL in .env.local.` : "";
    throw new ModelError(`Gemini answered ${res.status}.${hint}`, res.status);
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(text) as AdviceDraft;
  } catch {
    throw new ModelError("Gemini did not return JSON");
  }
}
