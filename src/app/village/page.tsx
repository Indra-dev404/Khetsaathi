"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { STRINGS, type Lang } from "../ui/strings";
import { fmtDate } from "../ui/Sheets";

interface Row {
  id: string;
  name: string;
  nameEn: string;
  placeBn: string;
  placeEn: string;
  alert: "none" | "heavy_rain" | "storm" | "cyclone" | null;
  alertDate: string | null;
  today: { rainMm: number; windKmh: number; gustKmh: number } | null;
  sprayDays: string[];
  memories: number | null;
}

/** Village view for an extension worker: alerts per farmer's place and notebook counts. No farmer's words. */
export default function Village() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [lang, setLang] = useState<Lang>("bn");
  const t = STRINGS[lang];

  useEffect(() => {
    let alive = true;
    fetch("/api/village", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { rows: Row[] }) => alive && setRows(j.rows))
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="rounded-full bg-stone-200 px-4 py-2 text-lg font-semibold">
          ← {t.back}
        </Link>
        <button type="button" onClick={() => setLang(lang === "bn" ? "en" : "bn")} className="rounded-full border-2 border-green-800 px-3 py-1 text-base font-semibold text-green-900">
          {lang === "bn" ? "English" : "বাংলা"}
        </button>
      </div>
      <h1 className="text-2xl font-bold">🏘 {t.villageTitle}</h1>
      <p className="text-base text-stone-600">🔒 {t.villageNote}</p>
      {rows === null && <p className="text-lg">{t.loading}</p>}
      <ul className="space-y-3">
        {(rows ?? []).map((r) => {
          const alerted = r.alert && r.alert !== "none";
          return (
            <li key={r.id} className={`rounded-2xl border-2 p-4 ${alerted ? "border-red-700 bg-red-50" : "border-stone-200 bg-white"}`}>
              <p className="text-xl font-bold">🧑‍🌾 {lang === "bn" ? r.name : r.nameEn}</p>
              <p className="text-base text-stone-600">{lang === "bn" ? r.placeBn : r.placeEn}</p>
              <p className={`mt-2 text-lg font-semibold ${alerted ? "text-red-800" : "text-green-900"}`}>
                {r.alert === null ? `☁ ${t.noWeather}` : alerted ? `⚠ ${t[`alert_${r.alert as "storm"}`]} · ${fmtDate(r.alertDate, lang)}` : `✓ ${t.villageNoAlert}`}
              </p>
              {r.today && (
                <p className="text-base">
                  🌧 {r.today.rainMm} {t.mm} · 💨 {Math.round(r.today.windKmh)} {t.kmh}
                </p>
              )}
              <p className="text-base">📒 {t.villageMemories}: {r.memories ?? "—"}</p>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
