"use client";
import { useEffect, useState } from "react";
import { api, type Fact } from "./api";
import type { Lang } from "./strings";
import { fmtDate } from "./Sheets";
import { timelineRows } from "./PlotTimeline";
import { WhatsAppButton } from "./TodayTask";

/**
 * Final-day addition, step D (26 Dec 2026):
 *  - StormMode: a red storm banner with ONE step, chosen by simple rules from what
 *    the farmer's own notebook (Geniffy) says about the crop stage. No model call,
 *    nothing is saved.
 *  - It turns on by itself when the real forecast (Open-Meteo) raises an alert.
 *    The "show storm warning" button is a DEMO trigger and the banner says so.
 * NATIVE CHECK NEEDED: the Bengali wording below was written with AI help.
 */
type Stage = "harvest" | "spray" | "sowing" | "unknown";

const L = {
  bn: {
    show: "ঝড়ের সতর্কতা দেখান (ডেমো)",
    hide: "ডেমো সতর্কতা বন্ধ করুন",
    title: "ঝড়ের সতর্কতা",
    demoTag: "ডেমো: এটা আসল সতর্কতা নয়",
    realTag: "আবহাওয়ার পূর্বাভাস থেকে",
    one: "এখন একটাই কাজ",
    when: "কখন",
    whenText: "আজই, ঝড় আসার আগে",
    safety: "ঝড়ের সময় মাঠে যাবেন না।",
    from: "আপনার খাতা থেকে",
    noNote: "খাতায় ফসলের কথা এখনও নেই, তাই সাধারণ পরামর্শ।",
    listen: "শুনুন",
    brand: "ক্ষেতসাথী",
    stage: { harvest: "ফসল পাকা / কাটার সময়", spray: "স্প্রে চলছে", sowing: "বোনা / চারা অবস্থা", unknown: "" },
    step: {
      harvest: "পাকা ধান আজই কেটে উঁচু, শুকনো জায়গায় তুলে রাখুন।",
      spray: "ঝড় না থামা পর্যন্ত স্প্রে বা সার দেবেন না। জমির জল বেরোনোর নালা খুলে দিন।",
      sowing: "চারা যাতে জলে না ডোবে, জমির জল বেরোনোর নালা কেটে দিন।",
      unknown: "জমির জল বেরোনোর নালা খুলে দিন, আর ঝড় না থামা পর্যন্ত স্প্রে বা সার বন্ধ রাখুন।",
    },
  },
  en: {
    show: "Show storm warning (demo)",
    hide: "Turn off demo warning",
    title: "Storm warning",
    demoTag: "Demo: this is not a real warning",
    realTag: "From the weather forecast",
    one: "One thing to do now",
    when: "When",
    whenText: "Today, before the storm arrives",
    safety: "Do not go to the field during the storm.",
    from: "From your notebook",
    noNote: "Nothing about the crop in the notebook yet, so this is general advice.",
    listen: "Listen",
    brand: "KhetSaathi",
    stage: { harvest: "Crop ripe / harvest time", spray: "Spraying in progress", sowing: "Sowing / seedling stage", unknown: "" },
    step: {
      harvest: "Harvest the ripe paddy today and move it to a high, dry place.",
      spray: "Do not spray or apply fertiliser until the storm passes. Open the field's drainage channels.",
      sowing: "Cut drainage channels so the seedlings do not stand in water.",
      unknown: "Open the field's drainage channels, and stop spraying and fertiliser until the storm passes.",
    },
  },
} as const;

const RULES: { stage: Exclude<Stage, "unknown">; re: RegExp }[] = [
  { stage: "harvest", re: /harvest|ripe|ripen|matur|পাক|ধান কাট|ফসল কাট/i },
  { stage: "spray", re: /spray|fungicide|pesticide|স্প্রে|ছত্রাকনাশক|কীটনাশক/i },
  { stage: "sowing", re: /\bsow|sown|seedling|transplant|nursery|planted|বোন|বুন|রোপ|চারা/i },
];

/** The newest notebook fact that tells us the crop stage. Rules only, no guessing beyond them. */
export function stageFrom(facts: Fact[], todayIso: string): { stage: Stage; fact: Fact | null } {
  for (const f of timelineRows(facts, todayIso)) {
    const hit = RULES.find((r) => r.re.test(f.text));
    if (hit) return { stage: hit.stage, fact: f };
  }
  return { stage: "unknown", fact: null };
}

export function StormMode(props: {
  lang: Lang;
  farmerId: string;
  todayIso: string;
  refreshKey: string;
  consented: boolean;
  realAlert: boolean;
  onSpeak: (text: string) => void;
}) {
  const { lang, farmerId, todayIso, refreshKey, consented, realAlert, onSpeak } = props;
  const [demo, setDemo] = useState(false);
  const [loaded, setLoaded] = useState<{ key: string; facts: Fact[] } | null>(null);
  const active = demo || realAlert;
  const key = `${farmerId}|${refreshKey}`;
  const l = L[lang];

  useEffect(() => {
    if (!active || !consented) return;
    let live = true;
    api
      .memories(farmerId)
      .then((r) => live && setLoaded({ key, facts: r.facts }))
      .catch(() => live && setLoaded({ key, facts: [] }));
    return () => {
      live = false;
    };
  }, [active, consented, farmerId, key]);

  if (!active) {
    return (
      <button
        type="button"
        onClick={() => setDemo(true)}
        className="w-full rounded-2xl px-4 py-3 text-base font-bold"
        style={{ border: "2px dashed #b91c1c", color: "#b91c1c", background: "#fff5f5" }}
      >
        ⚠️ {l.show}
      </button>
    );
  }

  const facts = consented && loaded && loaded.key.startsWith(`${farmerId}|`) ? loaded.facts : [];
  const { stage, fact } = stageFrom(facts, todayIso);
  const step = l.step[stage];
  const factDate = fact ? fmtDate(fact.date, lang) : "";
  const spoken = `${l.title}. ${l.one}: ${step} ${l.when}: ${l.whenText}. ${l.safety}`;
  const shared = `${l.brand}\n⚠️ ${l.title}\n${l.one}: ${step}\n${l.when}: ${l.whenText}\n${l.safety}`;

  return (
    <section
      role="alert"
      className="rounded-3xl p-5 text-white"
      style={{ background: "linear-gradient(135deg, #7f1d1d, #b91c1c)", boxShadow: "0 10px 24px rgba(127,29,29,0.35)" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-2xl font-bold">⚠️ {l.title}</h2>
        <span className="rounded-full px-3 py-1 text-sm font-bold" style={{ background: "#fde68a", color: "#7f1d1d" }}>
          {realAlert ? l.realTag : l.demoTag}
        </span>
      </div>
      <p className="mt-3 text-sm font-bold" style={{ color: "#fde68a" }}>
        → {l.one}
      </p>
      <p className="mt-1 text-2xl font-bold leading-snug">{step}</p>
      <div className="mt-3 rounded-2xl p-3" style={{ background: "#fff7ed", color: "#1c1917" }}>
        <p className="text-sm font-bold" style={{ color: "#7f1d1d" }}>
          🕒 {l.when}
        </p>
        <p className="text-lg font-bold">{l.whenText}</p>
        <p className="mt-1 text-base">🚫 {l.safety}</p>
      </div>
      <p className="mt-3 text-sm" style={{ color: "#fee2e2" }}>
        📒 {fact ? `${l.from}: ${l.stage[stage]}${factDate ? ` · ${factDate}` : ""}` : l.noNote}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onSpeak(spoken)} className="rounded-2xl bg-white px-2 py-3 text-base font-bold" style={{ color: "#7f1d1d" }}>
          🔊 {l.listen}
        </button>
        {demo && !realAlert ? (
          <button type="button" onClick={() => setDemo(false)} className="rounded-2xl px-2 py-3 text-base font-bold text-white" style={{ border: "2px solid #fecaca" }}>
            ✕ {l.hide}
          </button>
        ) : (
          <span />
        )}
      </div>
      <WhatsAppButton lang={lang} text={shared} />
    </section>
  );
}
