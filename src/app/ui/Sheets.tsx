"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type Farmer, type Fact, type SavedSource } from "./api";
import { VoiceBox } from "./VoiceBox";
import type { Lang, Strings } from "./strings";

export function fmtDate(date: string | null, lang: Lang): string {
  if (!date) return "";
  const d = new Date(date.length === 10 ? `${date}T12:00:00+05:30` : date);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(d);
}

function Sheet(props: { title: string; closeLabel: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-2xl font-bold">{props.title}</h2>
          <button type="button" onClick={props.onClose} className="shrink-0 whitespace-nowrap rounded-full bg-stone-200 px-4 py-2 text-base font-semibold">
            ✕ {props.closeLabel}
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

const RECORD_TYPES = [
  { key: "crop", icon: "🌾" },
  { key: "spray", icon: "💧" },
  { key: "damage", icon: "🌀" },
  { key: "pest", icon: "🐛" },
  { key: "plot", icon: "🗺️" },
] as const;
type RecordType = (typeof RECORD_TYPES)[number]["key"];

/** Write down a dated field record: plot, crop and sowing, spray, damage, pest. */
export function RecordSheet(props: {
  t: Strings;
  lang: Lang;
  farmer: Farmer;
  canListen: boolean;
  todayIso: string;
  demoDaysAgo: number;
  onClose: () => void;
  onSaved: (saved: SavedSource) => void;
  onError: (code: string) => void;
}) {
  const { t, lang } = props;
  const [type, setType] = useState<RecordType>("crop");
  const [date, setDate] = useState(props.todayIso);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const { saved } = await api.remember({
        farmer: props.farmer,
        text: `${t.mem_recordPrefix[type]}: ${text.trim()}`,
        kind: "field_record",
        consent: true,
        demoDaysAgo: props.demoDaysAgo,
        eventDate: date,
      });
      props.onSaved(saved);
      props.onClose();
    } catch (err) {
      props.onError(err instanceof ApiError ? err.code : "server_error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={t.recordTitle} closeLabel={t.close} onClose={props.onClose}>
      <p className="mb-2 text-lg font-semibold">{t.recordWhat}</p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {RECORD_TYPES.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => setType(r.key)}
            className={`rounded-2xl border-2 px-3 py-3 text-left text-lg font-semibold ${type === r.key ? "border-green-800 bg-green-100" : "border-stone-200 bg-white"}`}
          >
            <span className="mr-2 text-2xl" aria-hidden="true">{r.icon}</span>
            {t[`rec_${r.key}`]}
          </button>
        ))}
      </div>
      <label className="mb-4 block text-lg font-semibold">
        📅 {t.recordWhen}
        <input type="date" value={date} max={props.todayIso} onChange={(e) => setDate(e.target.value || props.todayIso)} className="mt-1 block w-full rounded-xl border-2 border-stone-300 px-3 py-3 text-lg" />
      </label>
      <p className="mb-1 text-lg font-semibold">{t.recordSay}</p>
      <p className="mb-3 text-base text-stone-600">{t[`recordHint_${type}`]}</p>
      <VoiceBox t={t} lang={lang} canListen={props.canListen} size="small" disabled={busy} onText={setText} />
      {text && (
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={900} className="mt-3 w-full rounded-xl border-2 border-green-700 bg-green-50 p-3 text-lg" />
      )}
      <button type="button" onClick={save} disabled={busy || !text.trim()} className="mt-4 w-full rounded-2xl bg-green-800 py-4 text-xl font-bold text-white">
        {busy ? t.saving : `✓ ${t.save}`}
      </button>
    </Sheet>
  );
}

/** "What I remember about your field": see it, fix it when the crop or plot changes, erase it. */
export function NotebookSheet(props: {
  t: Strings;
  lang: Lang;
  farmer: Farmer;
  canListen: boolean;
  /** opened from "my crop / plot changed": lead with how to change one */
  changeMode: boolean;
  onClose: () => void;
  onSaved: (saved: SavedSource) => void;
  onForgotten: () => void;
  onError: (code: string) => void;
}) {
  const { t, lang, farmer, onError } = props;
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [fixing, setFixing] = useState<Fact | null>(null);
  const [newText, setNewText] = useState("");
  const [confirmForget, setConfirmForget] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    api
      .memories(farmer.id)
      .then((r) => setFacts(r.facts))
      .catch((err) => {
        setFacts([]);
        onError(err instanceof ApiError ? err.code : "server_error");
      });
  }, [farmer.id, onError]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      onError(err instanceof ApiError ? err.code : "server_error");
    } finally {
      setBusy(false);
    }
  };

  const correct = () =>
    run(async () => {
      if (!fixing || !newText.trim()) return;
      const { saved } = await api.correct(farmer.id, fixing.id, newText.trim());
      props.onSaved(saved);
      setFacts((list) => (list ?? []).filter((f) => f.id !== fixing.id));
      setFixing(null);
      setNewText("");
      setNote(t.corrected);
    });

  const forgetOne = (fact: Fact) =>
    run(async () => {
      await api.forgetOne(farmer.id, fact.id);
      setFacts((list) => (list ?? []).filter((f) => f.id !== fact.id));
    });

  const forgetMe = () =>
    run(async () => {
      await api.forgetMe(farmer.id);
      props.onForgotten();
    });

  return (
    <Sheet title={t.notebookTitle} closeLabel={t.close} onClose={props.onClose}>
      {props.changeMode && !fixing && <p className="mb-3 rounded-xl bg-amber-100 p-3 text-lg font-semibold">🔄 {t.changeIntro}</p>}
      {note && <p className="mb-3 rounded-xl bg-green-100 p-3 text-lg">✓ {note}</p>}

      {fixing ? (
        <div>
          <p className="mb-3 rounded-xl bg-stone-100 p-3 text-lg line-through decoration-red-600">{fixing.text}</p>
          <p className="mb-3 text-lg font-semibold">{t.sayRight}</p>
          <VoiceBox t={t} lang={lang} canListen={props.canListen} size="small" disabled={busy} onText={setNewText} />
          {newText && <textarea value={newText} onChange={(e) => setNewText(e.target.value)} rows={3} maxLength={1900} className="mt-3 w-full rounded-xl border-2 border-green-700 bg-green-50 p-3 text-lg" />}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => { setFixing(null); setNewText(""); }} className="flex-1 rounded-2xl bg-stone-200 py-3 text-lg font-semibold">
              {t.cancel}
            </button>
            <button type="button" onClick={correct} disabled={busy || !newText.trim()} className="flex-1 rounded-2xl bg-green-800 py-3 text-lg font-bold text-white">
              ✓ {t.save}
            </button>
          </div>
        </div>
      ) : (
        <>
          {facts === null && <p className="text-lg">{t.loading}</p>}
          {facts !== null && facts.length === 0 && <p className="text-lg">{t.notebookEmpty}</p>}
          <ul className="space-y-3">
            {(facts ?? []).map((f) => (
              <li key={f.id} className="rounded-2xl border-2 border-stone-200 p-3">
                <p className="text-lg">{f.text}</p>
                {f.date && <p className="text-sm text-stone-500">📅 {fmtDate(f.date, lang)}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => { setFixing(f); setNote(""); }} className="rounded-full bg-amber-100 px-3 py-2 text-base font-semibold">
                    ✎ {t.wrongOrChanged}
                  </button>
                  <button type="button" disabled={busy} onClick={() => forgetOne(f)} className="rounded-full bg-stone-100 px-3 py-2 text-base">
                    🗑 {t.forgetThis}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-base text-stone-600">⏳ {t.notebookWait}</p>
          <button type="button" onClick={load} className="mt-2 rounded-full bg-stone-200 px-4 py-2 text-base font-semibold">
            ↻ {t.refresh}
          </button>

          <div className="mt-6 border-t-2 border-stone-200 pt-4">
            {confirmForget ? (
              <div className="rounded-2xl bg-red-50 p-4">
                <p className="mb-3 text-lg font-semibold text-red-800">{t.forgetConfirm}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setConfirmForget(false)} className="flex-1 rounded-2xl bg-stone-200 py-3 text-lg font-semibold">
                    {t.cancel}
                  </button>
                  <button type="button" disabled={busy} onClick={forgetMe} className="flex-1 rounded-2xl bg-red-700 py-3 text-lg font-bold text-white">
                    {t.forgetYes}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmForget(true)} className="w-full rounded-2xl border-2 border-red-700 py-3 text-lg font-semibold text-red-700">
                🗑 {t.forgetMe}
              </button>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}
