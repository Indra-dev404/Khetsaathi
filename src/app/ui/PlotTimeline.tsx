"use client";
import { useEffect, useState } from "react";
import { api, type Fact } from "./api";
import type { Lang } from "./strings";
import { fmtDate } from "./Sheets";

/**
 * Final-day addition, step B (26 Dec 2026):
 *  - PlotTimeline: the farmer's own notebook as a dated line, newest first.
 *    It reads the same /api/memories list as the notebook sheet. Nothing new is saved,
 *    and nothing is invented: every row is a fact Geniffy returned for this farmer.
 * NATIVE CHECK NEEDED: the Bengali labels below were written with AI help.
 */
const L = {
  bn: {
    title: "জমির দিনলিপি",
    sub: "খাতা থেকে, নতুন আগে",
    empty: "খাতায় এখনও কিছু নেই। জমির কথা বললে এখানে তারিখ ধরে দেখা যাবে।",
    noDate: "তারিখ নেই",
    wording: "বাংলায় লিখছি…",
    more: "সব দেখুন",
    less: "কম দেখুন",
    kinds: { sowing: "বোনা", spray: "স্প্রে", damage: "ক্ষতি", pest: "রোগ-পোকা", outcome: "ফল", reply: "কাজ", record: "খাতা", said: "কথা" },
  },
  en: {
    title: "Plot timeline",
    sub: "From the notebook, newest first",
    empty: "Nothing in the notebook yet. What you tell me about the field will show here by date.",
    noDate: "No date",
    wording: "…",
    more: "Show all",
    less: "Show less",
    kinds: { sowing: "Sowing", spray: "Spray", damage: "Damage", pest: "Pest", outcome: "Result", reply: "Task", record: "Record", said: "Said" },
  },
} as const;

type Kind = keyof (typeof L)["en"]["kinds"];

const ICON: Record<Kind, string> = { sowing: "🌱", spray: "💧", damage: "🌀", pest: "🐛", outcome: "✅", reply: "📌", record: "📒", said: "🗣" };
const TAG: Record<Kind, string> = {
  sowing: "bg-green-100 text-green-900",
  spray: "bg-sky-100 text-sky-900",
  damage: "bg-red-100 text-red-800",
  pest: "bg-amber-100 text-amber-900",
  outcome: "bg-green-100 text-green-900",
  reply: "bg-amber-100 text-amber-900",
  record: "bg-stone-200 text-stone-700",
  said: "bg-stone-200 text-stone-700",
};

// Light keyword hints only. Both sides are NFC-normalised so ড় / য় match however they were typed.
const hint = (source: string) => new RegExp(source.normalize("NFC"), "i");
const HINTS: [Kind, RegExp][] = [
  ["damage", hint("ক্ষতি|ঝড়|বন্যা|নোনা|ডুবে|আমফান|ইয়াস|damage|storm|flood|cyclone|salt ?water|amphan|yaas")],
  ["spray", hint("স্প্রে|ছত্রাকনাশক|কীটনাশক|সার দি|সার দে|spray|fungicide|pesticide|fertili[sz]er")],
  ["sowing", hint("বুনে|বুনি|বোনা|রোপ|রুয়ে|চারা|বীজ|sow|transplant|planted|seed")],
  ["pest", hint("দাগ|পোকা|রোগ|spot|pest|disease|blight")],
];

export function kindOf(f: Fact): Kind {
  if (f.sourceTitle === "How the earlier advice went") return "outcome";
  if (f.sourceTitle === "Farmer's answer to a next step") return "reply";
  const text = f.text.normalize("NFC");
  for (const [kind, re] of HINTS) if (re.test(text)) return kind;
  return f.sourceTitle === "Field record" ? "record" : "said";
}

const day = (f: Fact) => (f.date ?? "").slice(0, 10);

/** Facts dated up to the demo "today", newest first; undated ones go last. */
export function timelineRows(facts: Fact[], todayIso: string): Fact[] {
  return facts
    .filter((f) => !day(f) || day(f) <= todayIso)
    .sort((a, b) => day(b).localeCompare(day(a)) || b.id - a.id);
}

const SHORT = 5;
/** At most this many notes are re-worded into Bengali per view, to stay well inside the model's rate limit. */
const BANGLA_MAX = 8;

/** True when a memory note is mostly English letters, so a Bengali reader needs it re-worded. */
const mostlyLatin = (s: string) => (s.match(/[A-Za-z]/g)?.length ?? 0) > (s.match(/[\u0980-\u09FF]/g)?.length ?? 0);

/** Same /api/bangla route the pending-task card uses. Null on any failure, so the caller keeps the original note. */
async function toBangla(text: string): Promise<string | null> {
  try {
    const res = await fetch("/api/bangla", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { text?: string; translated?: boolean };
    return json.translated && json.text ? json.text : null;
  } catch {
    return null;
  }
}

export function PlotTimeline(props: { lang: Lang; farmerId: string; todayIso: string; refreshKey: string }) {
  const { lang, farmerId, todayIso, refreshKey } = props;
  const [loaded, setLoaded] = useState<{ key: string; facts: Fact[] | null } | null>(null);
  const [all, setAll] = useState(false);
  const key = `${farmerId}|${refreshKey}`;

  useEffect(() => {
    let live = true;
    api
      .memories(farmerId)
      .then((r) => live && setLoaded({ key, facts: r.facts }))
      .catch(() => live && setLoaded((prev) => (prev && prev.key.startsWith(`${farmerId}|`) ? prev : { key, facts: null })));
    return () => {
      live = false;
    };
  }, [farmerId, key]);

  // Bengali screen: Geniffy returns English notes, so re-word the rows on show, one at a time.
  const [bangla, setBangla] = useState<Record<string, string>>({});
  const ready = !!loaded && !!loaded.facts && loaded.key.startsWith(`${farmerId}|`);
  const visibleRows = ready ? timelineRows(loaded.facts ?? [], todayIso) : [];
  const onShow = all ? visibleRows : visibleRows.slice(0, SHORT);
  const toWord = lang === "bn" ? onShow.slice(0, BANGLA_MAX).filter((f) => mostlyLatin(f.text)) : [];
  const nextText = toWord.find((f) => !(f.text in bangla))?.text ?? "";

  useEffect(() => {
    if (!nextText) return;
    let live = true;
    // On failure the original note is stored, so it shows as it is and is not retried in a loop.
    toBangla(nextText).then((t) => live && setBangla((m) => ({ ...m, [nextText]: t ?? nextText })));
    return () => {
      live = false;
    };
  }, [nextText]);

  // Keep the last good list while a refresh is in flight; never show another farmer's. A failed load shows nothing.
  if (!loaded || !loaded.facts || !loaded.key.startsWith(`${farmerId}|`)) return null;
  const l = L[lang];
  const rows = visibleRows;
  const shown = onShow;
  const waiting = new Set(toWord.filter((f) => !(f.text in bangla)).map((f) => f.id));

  return (
    <section className="kk-card p-5">
      <h2 className="text-xl font-bold text-green-900">🗓 {l.title}</h2>
      <p className="text-sm text-stone-600">{l.sub}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-base text-stone-600">{l.empty}</p>
      ) : (
        <ol className="kk-timeline mt-4 space-y-4">
          {shown.map((f) => {
            const kind = kindOf(f);
            return (
              <li key={f.id}>
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-stone-600">
                  <span>📅 {fmtDate(f.date, lang) || l.noDate}</span>
                  <span className={`rounded-full px-3 py-1 ${TAG[kind]}`}>
                    {ICON[kind]} {l.kinds[kind]}
                  </span>
                </p>
                {waiting.has(f.id) ? (
                  <p className="mt-1 text-base text-stone-500">⏳ {l.wording}</p>
                ) : (
                  <p className="mt-1 text-lg leading-snug">{lang === "bn" ? (bangla[f.text] ?? f.text) : f.text}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {rows.length > SHORT && (
        <button type="button" onClick={() => setAll((v) => !v)} className="kk-btn kk-btn-soft mt-4 px-4 py-2 text-base">
          {all ? `▲ ${l.less}` : `▼ ${l.more} (${rows.length})`}
        </button>
      )}
    </section>
  );
}
