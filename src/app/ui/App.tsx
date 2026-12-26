"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError, type Advice, type Farmer, type SavedSource, type Status, type Weather } from "./api";
import { STRINGS, type Lang, type Strings } from "./strings";
import { listenSupported, useSpeak } from "./speech";
import { VoiceBox } from "./VoiceBox";
import { NotebookSheet, RecordSheet, fmtDate } from "./Sheets";
import { TodayTask, WhatsAppButton, stepMessage } from "./TodayTask";

type SaveState = "idle" | "learning" | "learned" | "failed";

const LS = { lang: "kk_lang", farmers: "kk_farmers", consent: "kk_consent", current: "kk_current" };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: carry on without remembering the choice */
  }
}

function newFarmerId(): string {
  return `f_${Math.random().toString(36).slice(2, 10)}`;
}
function istDay(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(ms));
}

function errorText(t: Strings, code: string): string {
  if (code === "network") return t.offline;
  const key = `err_${code}` as keyof Strings;
  const value = t[key];
  return typeof value === "string" ? value : t.err_generic;
}

/** A thank-you to the farmers of Bengal. Always in Bengali, whatever the language toggle says. */
function ThankYouCard() {
  return (
    <section
      lang="bn"
      className="mt-8 overflow-hidden rounded-3xl shadow"
      style={{
        backgroundImage: "linear-gradient(180deg, rgba(6,40,20,0) 0%, rgba(6,40,20,0.15) 35%, rgba(6,40,20,0.8) 100%), url(/thank-you-farmers.webp)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundColor: "#14532d",
      }}
    >
      <div className="p-6 text-center text-white" style={{ paddingTop: "10rem", textShadow: "0 2px 10px rgba(0,0,0,0.85)" }}>
        <p className="text-3xl font-bold" style={{ color: "#fde68a" }}>ধন্যবাদ, বাংলার চাষি ভাই-বোনেরা</p>
        <p className="mt-3 text-lg">আপনাদের ঘাম আর যত্নেই আমাদের থালায় ভাত ওঠে। রোদ, বৃষ্টি, ঝড় পেরিয়ে আপনারা যে ফসল ফলান, তার জন্য আমরা কৃতজ্ঞ।</p>
        <p className="mt-3 text-base font-semibold" style={{ color: "#fde68a" }}>— ক্ষেতসাথী</p>
      </div>
    </section>
  );
}

/** Shown when a key is missing. The app never quietly runs on anything else. */
function Setup({ status }: { status: Status }) {
  return (
    <main className="mx-auto max-w-xl p-5">
      <h1 className="text-3xl font-bold text-green-900">ক্ষেতসাথী</h1>
      <div className="mt-5 rounded-2xl border-2 border-amber-500 bg-amber-50 p-5 text-lg">
        <p className="text-xl font-bold">Add your keys to start</p>
        <p className="mt-1">চালু করতে আগে চাবি (API key) বসান।</p>
        <ol className="mt-4 list-decimal space-y-2 pl-6">
          <li>
            Copy <code className="rounded bg-white px-1">.env.example</code> to <code className="rounded bg-white px-1">.env.local</code>.
          </li>
          <li>
            <strong>GENIFFY_API_KEY</strong>: {status.memory ? "found ✓" : "missing ✗"} (geniffy.com/app/keys)
          </li>
          <li>
            <strong>GEMINI_API_KEY</strong>: {status.model ? "found ✓" : "missing ✗"} (aistudio.google.com/apikey)
          </li>
          <li>Stop the server and run <code className="rounded bg-white px-1">npm run dev</code> again.</li>
        </ol>
        <p className="mt-4 text-base text-stone-700">
          Keys stay on the server. Without a Geniffy key there is no memory, and this app does not run without its memory.
        </p>
      </div>
    </main>
  );
}

function WeatherStrip({ t, lang, weather, loading }: { t: Strings; lang: Lang; weather: Weather | null; loading?: boolean }) {
  if (!weather) return <p className="rounded-2xl bg-stone-200 p-3 text-base">☁ {loading ? t.weatherLoading : t.noWeather}</p>;
  const d = weather.days[0];
  const alertText = weather.alert === "none" ? null : t[`alert_${weather.alert}`];
  return (
    <div className="space-y-2">
      {alertText && (
        <p className="rounded-2xl bg-red-700 p-3 text-lg font-bold text-white" role="alert">
          ⚠ {alertText} · {fmtDate(weather.alertDate, lang)}
        </p>
      )}
      {d && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 rounded-2xl bg-sky-100 p-3 text-base">
          <span className="font-semibold">{fmtDate(d.date, lang)}</span>
          <span>🌧 {d.rainMm} {t.mm}</span>
          <span>💨 {Math.round(d.windKmh)} {t.kmh}</span>
          <span>🌡 {Math.round(d.tMin)}–{Math.round(d.tMax)}°</span>
          <span>
            💧 {weather.sprayDays.length ? `${t.sprayOk}: ${weather.sprayDays.map((x) => fmtDate(x, lang).replace(/,? ?\d{4}$/, "")).join(", ")}` : t.noSprayDay}
          </span>
        </p>
      )}
    </div>
  );
}

export default function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [lang, setLang] = useState<Lang>("bn");
  const [canListen, setCanListen] = useState(false);
  const [online, setOnline] = useState(true);
  const [customFarmers, setCustomFarmers] = useState<Farmer[]>([]);
  const [consent, setConsent] = useState<Record<string, boolean>>({});
  const [farmer, setFarmer] = useState<Farmer | null>(null);

  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [heard, setHeard] = useState("");
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [reply, setReply] = useState<"none" | "noted">("none");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<null | "record" | "notebook" | "change">(null);
  const [demoDaysAgo, setDemoDaysAgo] = useState(0);
  const [showDemo, setShowDemo] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPlace, setNewPlace] = useState("");
  const [nowMs, setNowMs] = useState(0);
  const pollRef = useRef(0);
  const [fetchedWeather, setFetchedWeather] = useState<{ key: string; weather: Weather | null } | null>(null);

  const t = STRINGS[lang];
  const { speak, stop: stopSpeaking, speaking } = useSpeak(lang);

  // First load: which keys are present, and what this browser remembers about the choice of farmer.
  useEffect(() => {
    let alive = true;
    api
      .status()
      .then((s) => {
        if (!alive) return;
        const custom = readJson<Farmer[]>(LS.farmers, []);
        const current = readJson<string | null>(LS.current, null);
        setStatus(s);
        setCustomFarmers(custom);
        setConsent(readJson<Record<string, boolean>>(LS.consent, {}));
        setLang(readJson<Lang>(LS.lang, "bn") === "en" ? "en" : "bn");
        setCanListen(listenSupported());
        setOnline(navigator.onLine);
        setNowMs(Date.now());
        setNewPlace(s.places[0]?.key ?? "");
        setFarmer([...s.farmers, ...custom].find((f) => f.id === current) ?? null);
      })
      .catch(() => alive && setLoadError(true));
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      alive = false;
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Show the forecast as soon as a farmer is picked, before any question is asked.
  const weatherKey = farmer ? `${farmer.placeKey}|${demoDaysAgo}` : null;
  useEffect(() => {
    if (!weatherKey) return;
    let live = true;
    const [placeKey, daysAgo] = weatherKey.split("|");
    api
      .weather(placeKey, Number(daysAgo))
      .then((r) => live && setFetchedWeather({ key: weatherKey, weather: r.weather }))
      .catch(() => live && setFetchedWeather({ key: weatherKey, weather: null }));
    return () => {
      live = false;
    };
  }, [weatherKey]);
  const weatherLoading = weatherKey !== null && fetchedWeather?.key !== weatherKey;
  const placeWeather = fetchedWeather?.key === weatherKey ? fetchedWeather.weather : null;

  const showError = useCallback((code: string) => setError(code), []);

  /** Geniffy learns in the background (up to a minute). Show that honestly instead of hiding it. */
  const track = useCallback((saved: SavedSource | null, farmerId: string) => {
    if (!saved) return;
    const run = ++pollRef.current;
    setSaveState(saved.status === "learned" ? "learned" : saved.status === "failed" ? "failed" : "learning");
    if (saved.status === "learned" || saved.status === "failed") return;
    let tries = 0;
    const tick = async () => {
      if (run !== pollRef.current) return;
      tries++;
      try {
        const { source } = await api.source(farmerId, saved.id);
        if (run !== pollRef.current) return;
        if (source.status === "learned") return setSaveState("learned");
        if (source.status === "failed") return setSaveState("failed");
      } catch {
        /* keep waiting; a slow network should not turn into a false failure */
      }
      if (tries < 40) window.setTimeout(tick, 3000);
    };
    window.setTimeout(tick, 2500);
  }, []);

  const pickFarmer = (f: Farmer | null) => {
    stopSpeaking();
    pollRef.current++;
    setFarmer(f);
    setAdvice(null);
    setHeard("");
    setError("");
    setSaveState("idle");
    setReply("none");
    writeJson(LS.current, f?.id ?? null);
  };

  const addFarmer = () => {
    const name = newName.trim();
    if (!name || !newPlace) return;
    const f: Farmer = { id: newFarmerId(), name, nameEn: name, placeKey: newPlace, demo: false };
    const list = [...customFarmers, f];
    setCustomFarmers(list);
    writeJson(LS.farmers, list);
    setNewName("");
    pickFarmer(f);
  };

  const answerConsent = async (yes: boolean) => {
    if (!farmer) return;
    const next = { ...consent, [farmer.id]: yes };
    setConsent(next);
    writeJson(LS.consent, next);
    if (yes) {
      try {
        await api.consent(farmer);
      } catch (err) {
        showError(err instanceof ApiError ? err.code : "server_error");
      }
    }
  };

  const consented = farmer ? consent[farmer.id] === true : false;

  const ask = async (message: string, kind: "farmer_said" | "outcome" = "farmer_said") => {
    if (!farmer || busy) return;
    stopSpeaking();
    setBusy(true);
    setSlow(false);
    setError("");
    setHeard(message);
    setReply("none");
    const slowTimer = window.setTimeout(() => setSlow(true), 6000);
    try {
      const result = await api.advice({ farmer, message, lang, consent: consented, demoDaysAgo, kind });
      setAdvice(result);
      track(result.saved, farmer.id);
      speak([result.advice, result.checkIn ?? "", `${t.nextStep}: ${result.nextStep}`, `${t.when}: ${result.when}`].filter(Boolean).join(" "));
    } catch (err) {
      showError(err instanceof ApiError ? err.code : "server_error");
    } finally {
      window.clearTimeout(slowTimer);
      setBusy(false);
      setSlow(false);
    }
  };

  /** The farmer's answer to the next step goes into memory in their own voice, so it can be checked on later. */
  const answerStep = async (will: boolean) => {
    if (!farmer || !advice) return;
    setReply("noted");
    if (!consented) return;
    const make = will ? t.mem_willDo : t.mem_cannotDo;
    try {
      const { saved } = await api.remember({
        farmer,
        text: make(advice.nextStep, advice.when, advice.whenDate),
        kind: "advice_reply",
        consent: true,
        demoDaysAgo,
      });
      track(saved, farmer.id);
    } catch (err) {
      showError(err instanceof ApiError ? err.code : "server_error");
    }
  };

  if (loadError) return <main className="p-6 text-xl">{STRINGS.bn.offline}</main>;
  if (!status) return <main className="p-6 text-xl">{t.loading}</main>;
  if (!status.memory || !status.model) return <Setup status={status} />;

  const places = status.places;
  const placeName = (key: string) => {
    const p = places.find((x) => x.key === key);
    return p ? (lang === "bn" ? p.bn : p.en) : "";
  };
  const banner = status.testDouble && (
    <p className="bg-red-700 px-4 py-2 text-center text-base font-bold text-white">⚠ {t.testDoubleBanner}</p>
  );
  const langButton = (
    <button
      type="button"
      onClick={() => {
        const next = lang === "bn" ? "en" : "bn";
        stopSpeaking();
        setLang(next);
        writeJson(LS.lang, next);
      }}
      className="rounded-full border-2 border-green-800 px-3 py-1 text-base font-semibold text-green-900"
    >
      {lang === "bn" ? "English" : "বাংলা"}
    </button>
  );

  // 1. Who are you?
  if (!farmer) {
    return (
      <>
        {banner}
        <main className="mx-auto max-w-xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-2xl shadow" />
              <div>
                <h1 className="text-3xl font-bold text-green-900">{t.appName}</h1>
                <p className="text-lg text-stone-600">{t.tagline}</p>
              </div>
            </div>
            {langButton}
          </div>
          <h2 className="mt-6 text-2xl font-bold">{t.whoAreYou}</h2>
          <div className="mt-3 space-y-3">
            {[...status.farmers, ...customFarmers].map((f) => (
              <button key={f.id} type="button" onClick={() => pickFarmer(f)} className="flex w-full items-center gap-4 rounded-2xl border-2 border-stone-200 bg-white p-4 text-left active:bg-green-50">
                <span className="text-4xl" aria-hidden="true">🧑‍🌾</span>
                <span>
                  <span className="block text-xl font-bold">{lang === "bn" ? f.name : f.nameEn}</span>
                  <span className="block text-base text-stone-600">
                    {placeName(f.placeKey)}
                    {f.demo ? ` · ${t.demoFarmer}` : ""}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-6 rounded-2xl border-2 border-dashed border-stone-300 p-4">
            <h3 className="text-xl font-bold">➕ {t.newFarmer}</h3>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t.yourName} maxLength={40} className="mt-3 w-full rounded-xl border-2 border-stone-300 bg-white px-3 py-3 text-lg" />
            <select value={newPlace} onChange={(e) => setNewPlace(e.target.value)} aria-label={t.yourPlace} className="mt-3 w-full rounded-xl border-2 border-stone-300 bg-white px-3 py-3 text-lg">
              {places.map((p) => (
                <option key={p.key} value={p.key}>
                  {lang === "bn" ? p.bn : p.en}
                </option>
              ))}
            </select>
            <button type="button" onClick={addFarmer} disabled={!newName.trim()} className="mt-3 w-full rounded-2xl bg-green-800 py-3 text-xl font-bold text-white">
              {t.start}
            </button>
            <p className="mt-3 text-base text-stone-600">ⓘ {t.testDataOnly}</p>
          </div>
          <ThankYouCard />
          <p className="mt-6 text-center">
            <Link href="/village" className="text-lg text-green-900 underline">
              🏘 {t.villageView}
            </Link>
          </p>
        </main>
      </>
    );
  }

  // 2. Consent, before anything is saved.
  if (consent[farmer.id] === undefined) {
    return (
      <>
        {banner}
        <main className="mx-auto max-w-xl p-5">
          <div className="flex justify-end">{langButton}</div>
          <div className="mt-4 rounded-3xl bg-white p-6 shadow">
            <p className="text-5xl" aria-hidden="true">📒</p>
            <h1 className="mt-2 text-3xl font-bold">{t.consentTitle}</h1>
            <p className="mt-4 text-xl">{t.consentBody1}</p>
            <p className="mt-3 text-xl">{t.consentBody2}</p>
            <button type="button" onClick={() => speak(`${t.consentTitle} ${t.consentBody1} ${t.consentBody2}`)} className="mt-4 rounded-full bg-stone-200 px-4 py-2 text-lg font-semibold">
              🔊 {t.listen}
            </button>
            <button type="button" onClick={() => answerConsent(true)} className="mt-6 w-full rounded-2xl bg-green-800 py-5 text-2xl font-bold text-white">
              ✓ {t.consentYes}
            </button>
            <button type="button" onClick={() => answerConsent(false)} className="mt-3 w-full rounded-2xl border-2 border-stone-400 py-4 text-xl font-semibold">
              ✕ {t.consentNo}
            </button>
          </div>
        </main>
      </>
    );
  }

  // 3. The notebook itself.
  const todayIso = istDay(nowMs - demoDaysAgo * 86400000);
  return (
    <>
      {banner}
      {!online && <p className="bg-stone-800 px-4 py-2 text-center text-lg font-semibold text-white">📵 {t.offline}</p>}
      {demoDaysAgo > 0 && (
        <p className="bg-purple-700 px-4 py-2 text-center text-base font-semibold text-white">
          🎬 {t.demoActive}: {fmtDate(todayIso, lang)} ({demoDaysAgo} {t.demoDaysAgo})
        </p>
      )}
      <main className="mx-auto max-w-xl space-y-4 p-4 pb-28">
        <header className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => pickFarmer(null)} className="flex items-center gap-2 text-left" aria-label={t.switchFarmer}>
            <span className="text-3xl" aria-hidden="true">🧑‍🌾</span>
            <span>
              <span className="block text-xl font-bold leading-tight">{lang === "bn" ? farmer.name : farmer.nameEn}</span>
              <span className="block text-sm text-stone-600">{placeName(farmer.placeKey)} · ⇄ {t.switchFarmer}</span>
            </span>
          </button>
          {langButton}
        </header>

        {!consented && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-100 p-3 text-base">
            <span>🔒 {t.notSaving}</span>
            <button type="button" onClick={() => answerConsent(true)} className="shrink-0 rounded-full bg-green-800 px-3 py-2 font-semibold text-white">
              {t.giveConsent}
            </button>
          </div>
        )}

        <WeatherStrip t={t} lang={lang} weather={advice?.weather ?? placeWeather} loading={weatherLoading} key={advice?.today ?? "none"} />

        {consented && !advice && (
          <TodayTask
            lang={lang}
            farmerId={farmer.id}
            todayIso={todayIso}
            refreshKey={`${demoDaysAgo}|${saveState === "learned" ? "learned" : "open"}`}
            disabled={busy || !online}
            onCheck={() => ask("")}
            onSpeak={speak}
          />
        )}

        <section className="rounded-3xl bg-white p-5 shadow">
          <VoiceBox t={t} lang={lang} canListen={canListen} disabled={busy || !online} onText={(text) => ask(text)} />
          <button type="button" onClick={() => ask("")} disabled={busy || !online} className="mt-4 w-full rounded-2xl bg-amber-400 py-4 text-xl font-bold text-stone-900">
            ☀ {t.todaysAdvice}
          </button>
        </section>

        {heard && (
          <p className="rounded-2xl bg-stone-200 p-3 text-lg">
            <span className="text-sm font-semibold text-stone-600">🗣 {t.youSaid}</span>
            <br />
            {heard}
          </p>
        )}

        {busy && (
          <p className="rounded-2xl bg-white p-4 text-xl font-semibold" aria-live="polite">
            ⏳ {t.thinking}
            {slow && <span className="mt-1 block text-base font-normal text-amber-800">🐢 {t.slow}</span>}
          </p>
        )}

        {error && (
          <p className="rounded-2xl bg-red-100 p-4 text-lg font-semibold text-red-800" role="alert">
            ⚠ {errorText(t, error)}
          </p>
        )}

        {saveState !== "idle" && (
          <p className={`rounded-full px-4 py-2 text-base font-semibold ${saveState === "learned" ? "bg-green-100 text-green-900" : saveState === "failed" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`} aria-live="polite">
            {saveState === "learned" ? `✓ ${t.learned}` : saveState === "failed" ? `✕ ${t.saveFailed}` : `📝 ${t.learning}`}
          </p>
        )}

        {advice && !busy && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-white p-5 shadow">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-stone-600">{t.advice}</h2>
                <button
                  type="button"
                  onClick={() => (speaking ? stopSpeaking() : speak([advice.advice, advice.checkIn ?? "", `${t.nextStep}: ${advice.nextStep}`, `${t.when}: ${advice.when}`].filter(Boolean).join(" ")))}
                  className="rounded-full bg-green-800 px-4 py-2 text-lg font-semibold text-white"
                >
                  {speaking ? `■ ${t.stop}` : `🔊 ${t.listen}`}
                </button>
              </div>
              {advice.fallback && <p className="mt-2 text-base text-amber-800">ⓘ {t.fallbackNote}</p>}
              <p className="mt-2 text-xl">{advice.advice}</p>

              {advice.checkIn && (
                <div className="mt-4 rounded-2xl bg-sky-100 p-4">
                  <p className="text-sm font-semibold text-sky-900">❓ {t.checkIn}</p>
                  <p className="mt-1 text-xl font-semibold">{advice.checkIn}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => ask(t.mem_worked, "outcome")} className="rounded-2xl bg-green-700 px-2 py-3 text-base font-bold text-white">
                      👍 {t.outcomeWorked}
                    </button>
                    <button type="button" onClick={() => ask(t.mem_notWorked, "outcome")} className="rounded-2xl bg-red-700 px-2 py-3 text-base font-bold text-white">
                      👎 {t.outcomeNotWorked}
                    </button>
                    <button type="button" onClick={() => ask(t.mem_notDone, "outcome")} className="rounded-2xl bg-stone-600 px-2 py-3 text-base font-bold text-white">
                      ⏳ {t.outcomeNotDone}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Every conversation ends here: exactly one next step, and when. */}
            <div className="rounded-3xl border-4 border-green-800 bg-green-50 p-5">
              <h2 className="text-lg font-bold text-green-900">➜ {t.nextStep}</h2>
              <p className="mt-1 text-2xl font-bold leading-snug">{advice.nextStep}</p>
              <p className="mt-3 rounded-2xl bg-white p-3 text-xl">
                <span className="font-bold">🕒 {t.when}:</span> {advice.when}
                <span className="block text-base text-stone-600">📅 {fmtDate(advice.whenDate, lang)}</span>
              </p>
              {reply === "none" ? (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => answerStep(true)} className="rounded-2xl bg-green-800 py-4 text-xl font-bold text-white">
                    ✓ {t.willDo}
                  </button>
                  <button type="button" onClick={() => answerStep(false)} className="rounded-2xl border-2 border-stone-500 bg-white py-4 text-xl font-bold">
                    ✕ {t.cannotDo}
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-lg font-semibold text-green-900">✓ {consented ? t.answerNoted : t.notSaving}</p>
              )}
              <WhatsAppButton lang={lang} text={stepMessage(lang, advice.nextStep, advice.when, fmtDate(advice.whenDate, lang))} />
            </div>

            <div className="rounded-3xl bg-white p-5 shadow">
              <h2 className="text-lg font-bold text-stone-600">📒 {t.usedFromMemory}</h2>
              {advice.usedFacts.length === 0 ? (
                <p className="mt-2 text-lg">{advice.knownFacts === 0 ? t.nothingUsed : "—"}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {advice.usedFacts.map((f) => (
                    <li key={f.id} className="rounded-xl bg-amber-50 p-3 text-lg">
                      {f.text}
                      {f.date && <span className="block text-sm text-stone-500">📅 {fmtDate(f.date, lang)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="rounded-2xl bg-stone-200 p-3 text-base">⚠ {t.caution}</p>
          </section>
        )}

        <section className="rounded-2xl border-2 border-dashed border-purple-300 p-3 text-base">
          <button type="button" onClick={() => setShowDemo((v) => !v)} className="font-semibold text-purple-800">
            🎬 {t.demoAid} {showDemo ? "▲" : "▼"}
          </button>
          {showDemo && (
            <div className="mt-2">
              <p className="text-stone-700">{t.demoAidExplain}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[0, 3, 10, 20].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setDemoDaysAgo(n)}
                    className={`rounded-full px-4 py-2 font-semibold ${demoDaysAgo === n ? "bg-purple-700 text-white" : "bg-purple-100 text-purple-900"}`}
                  >
                    {n === 0 ? t.demoNow : `${n} ${t.demoDaysAgo}`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <p className="text-center">
          <Link href="/village" className="text-base text-green-900 underline">
            🏘 {t.villageView}
          </Link>
        </p>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-stone-200 bg-white">
        <div className="mx-auto grid max-w-xl grid-cols-3 gap-1 p-2">
          <button type="button" onClick={() => setSheet("notebook")} className="rounded-xl py-2 text-base font-semibold active:bg-stone-100">
            <span className="block text-2xl" aria-hidden="true">📒</span>
            {t.notebook}
          </button>
          <button type="button" onClick={() => setSheet("record")} disabled={!consented} className="rounded-xl py-2 text-base font-semibold active:bg-stone-100">
            <span className="block text-2xl" aria-hidden="true">➕</span>
            {t.addRecord}
          </button>
          <button type="button" onClick={() => setSheet("change")} className="rounded-xl py-2 text-base font-semibold active:bg-stone-100">
            <span className="block text-2xl" aria-hidden="true">🔄</span>
            {t.changed}
          </button>
        </div>
      </nav>

      {sheet === "record" && (
        <RecordSheet
          t={t}
          lang={lang}
          farmer={farmer}
          canListen={canListen}
          todayIso={todayIso}
          demoDaysAgo={demoDaysAgo}
          onClose={() => setSheet(null)}
          onSaved={(saved) => track(saved, farmer.id)}
          onError={showError}
        />
      )}
      {(sheet === "notebook" || sheet === "change") && (
        <NotebookSheet
          t={t}
          lang={lang}
          farmer={farmer}
          canListen={canListen}
          changeMode={sheet === "change"}
          onClose={() => setSheet(null)}
          onSaved={(saved) => track(saved, farmer.id)}
          onForgotten={() => {
            const next = { ...consent };
            delete next[farmer.id];
            setConsent(next);
            writeJson(LS.consent, next);
            setSheet(null);
            pickFarmer(null);
          }}
          onError={showError}
        />
      )}
    </>
  );
}
