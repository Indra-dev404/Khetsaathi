"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError, type Advice, type Farmer, type SavedSource, type Status, type Weather } from "./api";
import { STRINGS, type Lang, type Strings } from "./strings";
import { listenSupported, useSpeak } from "./speech";
import { VoiceBox } from "./VoiceBox";
import { NotebookSheet, RecordSheet, fmtDate } from "./Sheets";
import { TodayTask, WhatsAppButton, stepMessage } from "./TodayTask";
import { PlotTimeline } from "./PlotTimeline";
import { DamageRecord } from "./DamageRecord";
import { StormMode } from "./StormMode";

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
      className="kk-fade mt-8 overflow-hidden rounded-3xl shadow-lg"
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
  if (!weather) return <p className="kk-weather text-base text-stone-600">☁ {loading ? t.weatherLoading : t.noWeather}</p>;
  const shortDay = (x: string) => fmtDate(x, lang).replace(/,? ?\S{4}$/, "");
  const d = weather.days[0];
  const alertText = weather.alert === "none" ? null : t[`alert_${weather.alert}`];
  return (
    <div className="space-y-2">
      {alertText && (
        <p className="rounded-2xl bg-red-700 p-3 text-lg font-bold text-white shadow-lg" role="alert">
          ⚠ {alertText} · {fmtDate(weather.alertDate, lang)}
        </p>
      )}
      {d && (
        <div className="kk-weather">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-full text-lg font-bold text-sky-900 sm:mr-auto sm:w-auto">📅 {fmtDate(d.date, lang)}</span>
            <span className="kk-stat">🌧 {d.rainMm} {t.mm}</span>
            <span className="kk-stat">💨 {Math.round(d.windKmh)} {t.kmh}</span>
            <span className="kk-stat">🌡 {Math.round(d.tMin)}–{Math.round(d.tMax)}°</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-sky-200 pt-3">
            {weather.sprayDays.length ? (
              <>
                <span className="text-sm font-bold text-green-900">💧 {t.sprayOk}</span>
                {weather.sprayDays.map((x) => (
                  <span key={x} className="kk-pill">{shortDay(x)}</span>
                ))}
              </>
            ) : (
              <span className="text-sm font-bold text-amber-900">💧 {t.noSprayDay}</span>
            )}
          </div>
        </div>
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
      className="kk-lang"
    >
      {lang === "bn" ? "English" : "বাংলা"}
    </button>
  );

  // 1. Who are you?
  if (!farmer) {
    return (
      <>
        {banner}
        <header className="kk-hero kk-on-green">
          <div className="mx-auto max-w-xl px-5 pb-8 pt-5">
            <div className="flex justify-end">{langButton}</div>
            <div className="mt-2 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" width={88} height={88} className="kk-hero-logo h-20 w-20 shrink-0" />
              <div className="min-w-0">
                <h1 className="text-4xl font-bold leading-tight">{t.appName}</h1>
                <p className="mt-1 text-lg leading-snug" style={{ color: "#fde68a" }}>{t.tagline}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2" aria-hidden="true">
              <span className="kk-hero-chip">🎤 {lang === "bn" ? "মুখে বলুন" : "Speak"}</span>
              <span className="kk-hero-chip">📒 {lang === "bn" ? "মনে রাখে" : "Remembers"}</span>
              <span className="kk-hero-chip">➜ {lang === "bn" ? "একটাই কাজ" : "One next step"}</span>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-xl p-5">
          <h2 className="text-2xl font-bold text-green-900">{t.whoAreYou}</h2>
          <div className="mt-3 space-y-3">
            {[...status.farmers, ...customFarmers].map((f) => (
              <button key={f.id} type="button" onClick={() => pickFarmer(f)} className="kk-farmer kk-fade">
                <span className="kk-avatar h-14 w-14 text-3xl" aria-hidden="true">🧑‍🌾</span>
                <span className="min-w-0">
                  <span className="block text-xl font-bold leading-tight">{lang === "bn" ? f.name : f.nameEn}</span>
                  <span className="block text-sm text-stone-600">
                    📍 {placeName(f.placeKey)}
                    {f.demo ? ` · ${t.demoFarmer}` : ""}
                  </span>
                </span>
                <span className="kk-chevron" aria-hidden="true">›</span>
              </button>
            ))}
          </div>
          <div className="kk-card mt-6 p-4">
            <h3 className="text-xl font-bold text-green-900">➕ {t.newFarmer}</h3>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t.yourName} maxLength={40} className="kk-input mt-3" />
            <select value={newPlace} onChange={(e) => setNewPlace(e.target.value)} aria-label={t.yourPlace} className="kk-input mt-3">
              {places.map((p) => (
                <option key={p.key} value={p.key}>
                  {lang === "bn" ? p.bn : p.en}
                </option>
              ))}
            </select>
            <button type="button" onClick={addFarmer} disabled={!newName.trim()} className="kk-btn kk-btn-primary mt-3 w-full py-3 text-xl">
              {t.start}
            </button>
            <p className="mt-3 text-sm text-stone-600">ⓘ {t.testDataOnly}</p>
          </div>
          <ThankYouCard />
          <p className="mt-6 text-center">
            <Link href="/village" className="kk-btn kk-btn-soft px-5 py-3 text-lg">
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
          <div className="kk-card kk-fade mt-4 p-6">
            <p className="kk-avatar h-20 w-20 text-5xl" aria-hidden="true">📒</p>
            <h1 className="mt-4 text-3xl font-bold leading-tight text-green-900">{t.consentTitle}</h1>
            <p className="mt-4 text-xl">{t.consentBody1}</p>
            <p className="mt-3 text-xl">{t.consentBody2}</p>
            <button type="button" onClick={() => speak(`${t.consentTitle} ${t.consentBody1} ${t.consentBody2}`)} className="kk-btn kk-btn-soft mt-4 px-5 py-2 text-lg">
              🔊 {t.listen}
            </button>
            <button type="button" onClick={() => answerConsent(true)} className="kk-btn kk-btn-primary mt-6 w-full py-5 text-2xl">
              ✓ {t.consentYes}
            </button>
            <button type="button" onClick={() => answerConsent(false)} className="kk-btn kk-btn-ghost mt-3 w-full py-4 text-xl">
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
      <header className="kk-topbar kk-on-green">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 py-3">
          <button type="button" onClick={() => pickFarmer(null)} className="flex min-w-0 items-center gap-3 text-left" aria-label={t.switchFarmer}>
            <span className="kk-avatar h-12 w-12 text-2xl" aria-hidden="true">🧑‍🌾</span>
            <span className="min-w-0">
              <span className="block text-xl font-bold leading-tight">{lang === "bn" ? farmer.name : farmer.nameEn}</span>
              <span className="block text-sm" style={{ color: "#d9f2df" }}>📍 {placeName(farmer.placeKey)} · ⇄ {t.switchFarmer}</span>
            </span>
          </button>
          {langButton}
        </div>
      </header>
      <main className="mx-auto max-w-xl space-y-4 p-4 pb-32">

        {!consented && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-100 p-3 text-base">
            <span>🔒 {t.notSaving}</span>
            <button type="button" onClick={() => answerConsent(true)} className="kk-btn kk-btn-primary shrink-0 px-4 py-2">
              {t.giveConsent}
            </button>
          </div>
        )}

        <WeatherStrip t={t} lang={lang} weather={advice?.weather ?? placeWeather} loading={weatherLoading} key={advice?.today ?? "none"} />

        <StormMode
          lang={lang}
          farmerId={farmer.id}
          todayIso={todayIso}
          refreshKey={`${demoDaysAgo}|${saveState}`}
          consented={consented}
          realAlert={(advice?.weather ?? placeWeather)?.alert !== undefined && (advice?.weather ?? placeWeather)?.alert !== "none"}
          onSpeak={speak}
        />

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

        <section className="kk-card kk-mic-stage px-5 pb-5 pt-8">
          <VoiceBox t={t} lang={lang} canListen={canListen} disabled={busy || !online} onText={(text) => ask(text)} />
          <button type="button" onClick={() => ask("")} disabled={busy || !online} className="kk-btn kk-btn-gold mt-5 w-full py-4 text-xl">
            ☀ {t.todaysAdvice}
          </button>
        </section>

        {heard && (
          <p className="kk-fade ml-8 rounded-3xl rounded-br-md bg-green-100 p-4 text-lg">
            <span className="kk-label">🗣 {t.youSaid}</span>
            <br />
            {heard}
          </p>
        )}

        {busy && (
          <p className="kk-card p-4 text-xl font-semibold" aria-live="polite">
            ⏳ {t.thinking}
            {slow && <span className="mt-1 block text-base font-normal text-amber-800">🐢 {t.slow}</span>}
          </p>
        )}

        {error && (
          <p className="rounded-2xl border border-red-300 bg-red-100 p-4 text-lg font-semibold text-red-800" role="alert">
            ⚠ {errorText(t, error)}
          </p>
        )}

        {saveState !== "idle" && (
          <p className={`rounded-full px-4 py-2 text-center text-base font-semibold ${saveState === "learned" ? "bg-green-100 text-green-900" : saveState === "failed" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`} aria-live="polite">
            {saveState === "learned" ? `✓ ${t.learned}` : saveState === "failed" ? `✕ ${t.saveFailed}` : `📝 ${t.learning}`}
          </p>
        )}

        {advice && !busy && (
          <section className="kk-fade space-y-4">
            <div className="kk-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-green-900">🌾 {t.advice}</h2>
                <button
                  type="button"
                  onClick={() => (speaking ? stopSpeaking() : speak([advice.advice, advice.checkIn ?? "", `${t.nextStep}: ${advice.nextStep}`, `${t.when}: ${advice.when}`].filter(Boolean).join(" ")))}
                  className="kk-btn kk-btn-primary px-4 py-2 text-base"
                >
                  {speaking ? `■ ${t.stop}` : `🔊 ${t.listen}`}
                </button>
              </div>
              {advice.fallback && <p className="mt-2 text-base text-amber-800">ⓘ {t.fallbackNote}</p>}
              <p className="mt-3 text-xl leading-relaxed">{advice.advice}</p>

              {advice.checkIn && (
                <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 p-4">
                  <p className="text-sm font-semibold text-sky-900">❓ {t.checkIn}</p>
                  <p className="mt-1 text-xl font-semibold">{advice.checkIn}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => ask(t.mem_worked, "outcome")} className="kk-btn rounded-2xl bg-green-700 px-2 py-3 text-base text-white">
                      👍 {t.outcomeWorked}
                    </button>
                    <button type="button" onClick={() => ask(t.mem_notWorked, "outcome")} className="kk-btn rounded-2xl bg-red-700 px-2 py-3 text-base text-white">
                      👎 {t.outcomeNotWorked}
                    </button>
                    <button type="button" onClick={() => ask(t.mem_notDone, "outcome")} className="kk-btn rounded-2xl bg-stone-600 px-2 py-3 text-base text-white">
                      ⏳ {t.outcomeNotDone}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Every conversation ends here: exactly one next step, and when. */}
            <div className="kk-next p-5">
              <h2 className="inline-block rounded-full px-3 py-1 text-sm font-bold" style={{ background: "#e9b949", color: "#3b2a05" }}>➜ {t.nextStep}</h2>
              <p className="mt-3 text-2xl font-bold leading-snug">{advice.nextStep}</p>
              <p className="kk-when mt-4 p-4 text-xl">
                <span className="kk-label block">🕒 {t.when}</span>
                <span className="font-bold">{advice.when}</span>
                <span className="block text-base text-stone-700">📅 {fmtDate(advice.whenDate, lang)}</span>
              </p>
              {reply === "none" ? (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => answerStep(true)} className="kk-btn kk-btn-gold py-4 text-xl">
                    ✓ {t.willDo}
                  </button>
                  <button type="button" onClick={() => answerStep(false)} className="kk-btn kk-btn-ghost py-4 text-xl">
                    ✕ {t.cannotDo}
                  </button>
                </div>
              ) : (
                <p className="mt-4 rounded-2xl bg-white/15 p-3 text-lg font-semibold">✓ {consented ? t.answerNoted : t.notSaving}</p>
              )}
              <WhatsAppButton lang={lang} text={stepMessage(lang, advice.nextStep, advice.when, fmtDate(advice.whenDate, lang))} />
            </div>

            <div className="kk-card p-5">
              <h2 className="text-lg font-bold text-green-900">📒 {t.usedFromMemory}</h2>
              {advice.usedFacts.length === 0 ? (
                <p className="mt-2 text-lg">{advice.knownFacts === 0 ? t.nothingUsed : "—"}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {advice.usedFacts.map((f) => (
                    <li key={f.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-lg">
                      {f.text}
                      {f.date && <span className="block text-sm text-stone-500">📅 {fmtDate(f.date, lang)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="rounded-2xl border border-stone-300 bg-stone-100 p-3 text-sm text-stone-700">⚠ {t.caution}</p>
          </section>
        )}

        {consented && (
          <PlotTimeline lang={lang} farmerId={farmer.id} todayIso={todayIso} refreshKey={`${demoDaysAgo}|${saveState}|${sheet ?? "closed"}`} />
        )}

        {consented && (
          <DamageRecord
            lang={lang}
            farmerId={farmer.id}
            farmerName={lang === "bn" ? farmer.name : farmer.nameEn}
            placeName={placeName(farmer.placeKey)}
            todayIso={todayIso}
            refreshKey={`${demoDaysAgo}|${saveState}|${sheet ?? "closed"}`}
          />
        )}

        <section className="rounded-2xl border-2 border-dashed border-purple-300 bg-white/60 p-3 text-base">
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
          <Link href="/village" className="kk-btn kk-btn-soft px-5 py-2 text-base">
            🏘 {t.villageView}
          </Link>
        </p>
      </main>

      <nav className="kk-tabbar fixed inset-x-0 bottom-0 z-10">
        <div className="mx-auto grid max-w-xl grid-cols-3 gap-1 px-2 py-2">
          <button type="button" onClick={() => setSheet("notebook")} className="kk-tab">
            <span className="kk-tab-icon" aria-hidden="true">📒</span>
            {t.notebook}
          </button>
          <button type="button" onClick={() => setSheet("record")} disabled={!consented} className="kk-tab kk-tab-main">
            <span className="kk-tab-icon" aria-hidden="true">＋</span>
            {t.addRecord}
          </button>
          <button type="button" onClick={() => setSheet("change")} className="kk-tab">
            <span className="kk-tab-icon" aria-hidden="true">🔄</span>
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
