"use client";
import { useEffect, useState } from "react";
import { api, type Fact } from "./api";
import type { Lang } from "./strings";
import { fmtDate } from "./Sheets";

/**
 * Final-day additions (26 Dec 2026):
 *  - TodayTask: when a farmer opens the app, show the step they agreed to last time,
 *    read straight from their own Geniffy space, before they say anything.
 *  - WhatsAppButton: send a next step to a family member's phone.
 * NATIVE CHECK NEEDED: the Bengali labels below were written with AI help.
 */
const L = {
  bn: {
    title: "আপনার বাকি কাজ",
    from: "খাতা থেকে",
    check: "কেমন হল? বলুন",
    listen: "শুনুন",
    whatsapp: "হোয়াটসঅ্যাপে পাঠান",
    brand: "ক্ষেতসাথী",
    nextStep: "পরের কাজ",
    when: "কখন",
  },
  en: {
    title: "Your pending task",
    from: "From the notebook",
    check: "How did it go? Tell me",
    listen: "Listen",
    whatsapp: "Send on WhatsApp",
    brand: "KhetSaathi",
    nextStep: "Next step",
    when: "When",
  },
} as const;

const REPLY_TITLE = "Farmer's answer to a next step";
const OUTCOME_TITLE = "How the earlier advice went";
const REPLY_HINT = /করব|করতে বলেছিল|will do|told (me|him|her) to|agreed to/i;

const day = (f: Fact) => (f.date ?? "").slice(0, 10);

/** The newest "I will do it" memory that has no later outcome. Null when there is none. */
export function pendingTask(facts: Fact[], todayIso: string): Fact | null {
  const visible = facts.filter((f) => !day(f) || day(f) <= todayIso);
  const byNewest = (a: Fact, b: Fact) => day(b).localeCompare(day(a)) || b.id - a.id;
  const titled = visible.filter((f) => f.sourceTitle === REPLY_TITLE);
  const replies = (titled.length ? titled : visible.filter((f) => REPLY_HINT.test(f.text))).sort(byNewest);
  const task = replies[0];
  if (!task) return null;
  const done = visible.some((f) => f.sourceTitle === OUTCOME_TITLE && day(f) >= day(task) && f.id > task.id);
  return done ? null : task;
}

export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function WhatsAppButton({ lang, text, className }: { lang: Lang; text: string; className?: string }) {
  return (
    <a
      href={whatsappLink(text)}
      target="_blank"
      rel="noopener noreferrer"
      className={className ?? "kk-btn kk-btn-wa mt-3 w-full py-3 text-lg"}
    >
      📲 {L[lang].whatsapp}
    </a>
  );
}

export function stepMessage(lang: Lang, step: string, when: string, date: string): string {
  const l = L[lang];
  return `${l.brand}\n${l.nextStep}: ${step}\n${l.when}: ${when}${date ? ` (${date})` : ""}`;
}

/** True when a memory note is mostly English letters, so a Bengali reader needs it re-worded. */
const mostlyLatin = (s: string) => (s.match(/[A-Za-z]/g)?.length ?? 0) > (s.match(/[\u0980-\u09FF]/g)?.length ?? 0);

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

export function TodayTask(props: {
  lang: Lang;
  farmerId: string;
  todayIso: string;
  refreshKey: string;
  disabled: boolean;
  onCheck: () => void;
  onSpeak: (text: string) => void;
}) {
  const { lang, farmerId, todayIso, refreshKey, disabled, onCheck, onSpeak } = props;
  const [loaded, setLoaded] = useState<{ key: string; facts: Fact[] } | null>(null);
  const key = `${farmerId}|${refreshKey}`;

  useEffect(() => {
    let live = true;
    api
      .memories(farmerId)
      .then((r) => live && setLoaded({ key, facts: r.facts }))
      .catch(() => live && setLoaded({ key, facts: [] }));
    return () => {
      live = false;
    };
  }, [farmerId, key]);

  const [bangla, setBangla] = useState<Record<string, string>>({});
  const current = loaded && loaded.key.startsWith(`${farmerId}|`) ? pendingTask(loaded.facts, todayIso) : null;
  const currentText = current?.text ?? "";
  const needsBangla = lang === "bn" && !!currentText && mostlyLatin(currentText) && !(currentText in bangla);

  useEffect(() => {
    if (!needsBangla) return;
    let live = true;
    toBangla(currentText).then((t) => live && setBangla((m) => ({ ...m, [currentText]: t ?? currentText })));
    return () => {
      live = false;
    };
  }, [needsBangla, currentText]);

  // Keep showing the last good answer while a refresh is in flight; never show another farmer's.
  if (!loaded || !loaded.key.startsWith(`${farmerId}|`)) return null;
  const task = current;
  if (!task) return null;
  // Bengali screen: wait for the Bengali wording instead of flashing the English note.
  if (needsBangla) return null;
  const shown = lang === "bn" ? (bangla[task.text] ?? task.text) : task.text;
  const l = L[lang];
  const date = fmtDate(task.date, lang);

  return (
    <section className="kk-task kk-fade p-5">
      <h2 className="inline-block rounded-full px-3 py-1 text-sm font-bold" style={{ background: "#e9b949", color: "#3b2a05" }}>📌 {l.title}</h2>
      <p className="mt-3 text-xl font-bold leading-snug">{shown}</p>
      <p className="mt-2 text-sm text-stone-600">
        📒 {l.from}
        {date ? ` · 📅 ${date}` : ""}
      </p>
      <div className="mt-4 grid gap-2" style={{ gridTemplateColumns: "1fr auto" }}>
        <button type="button" onClick={onCheck} disabled={disabled} className="kk-btn kk-btn-primary px-2 py-3 text-base">
          ✅ {l.check}
        </button>
        <button type="button" onClick={() => onSpeak(`${l.title}: ${shown}`)} className="kk-btn kk-btn-ghost px-5 py-3 text-base">
          🔊 {l.listen}
        </button>
      </div>
      <WhatsAppButton lang={lang} text={`${l.brand}\n${l.title}: ${shown}${date ? ` (${date})` : ""}`} />
    </section>
  );
}
