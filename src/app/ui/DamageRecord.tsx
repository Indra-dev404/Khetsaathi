"use client";
import { useEffect, useState } from "react";
import { api, type Fact } from "./api";
import type { Lang } from "./strings";
import { fmtDate } from "./Sheets";
import { kindOf, timelineRows } from "./PlotTimeline";

/**
 * Final-day addition, step C (26 Dec 2026):
 *  - DamageRecord: one shareable / printable page of the damage and pest
 *    entries already in the farmer's notebook, with dates, for an insurance
 *    or panchayat claim. It reads the same /api/memories list as the
 *    timeline. Nothing new is saved and nothing is invented: every row is a
 *    fact Geniffy returned for this farmer, shown in its original words.
 *  - It is the farmer's own record, not an official certificate, and says so.
 * NATIVE CHECK NEEDED: the Bengali labels below were written with AI help.
 */
const L = {
  bn: {
    title: "ক্ষতির খাতা",
    sub: "বিমা বা পঞ্চায়েতের জন্য এক পাতায়",
    empty: "খাতায় এখনও ক্ষতি বা রোগ-পোকার কথা নেই। ঝড় বা রোগে ক্ষতি হলে আমাকে বলুন, এখানে তারিখ ধরে থাকবে।",
    farmer: "চাষি",
    place: "জায়গা",
    madeOn: "তৈরি",
    noDate: "তারিখ নেই",
    share: "WhatsApp-এ পাঠান",
    print: "ছাপুন / PDF",
    note: "এটা চাষির নিজের খাতা থেকে তৈরি রেকর্ড, সরকারি সার্টিফিকেট নয়।",
    kinds: { damage: "ক্ষতি", pest: "রোগ-পোকা" },
  },
  en: {
    title: "Damage record",
    sub: "One page for insurance or panchayat",
    empty: "No damage or pest entries in the notebook yet. Tell me when a storm or disease hits, and it will be kept here with its date.",
    farmer: "Farmer",
    place: "Place",
    madeOn: "Made on",
    noDate: "No date",
    share: "Send on WhatsApp",
    print: "Print / PDF",
    note: "This record is made from the farmer's own notebook. It is not an official certificate.",
    kinds: { damage: "Damage", pest: "Pest / disease" },
  },
} as const;

export function DamageRecord(props: {
  lang: Lang;
  farmerId: string;
  farmerName: string;
  placeName: string;
  todayIso: string;
  refreshKey: string;
}) {
  const { lang, farmerId, farmerName, placeName, todayIso, refreshKey } = props;
  const t = L[lang];
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const key = `${farmerId}|${refreshKey}`;

  useEffect(() => {
    let live = true;
    api
      .memories(farmerId)
      .then((r) => live && setFacts(r.facts))
      .catch(() => live && setFacts((prev) => prev ?? []));
    return () => {
      live = false;
    };
    // key carries farmer + refresh signals; refetch when either changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!facts) return null;
  const rows = timelineRows(facts, todayIso).filter((f) => {
    const k = kindOf(f);
    return k === "damage" || k === "pest";
  });

  const shareText = [
    `ক্ষেতসাথী · ${t.title}`,
    `${t.farmer}: ${farmerName} · ${t.place}: ${placeName}`,
    ...rows.map((f) => `• ${f.date ? fmtDate(f.date, lang) : t.noDate} — ${f.text}`),
    t.note,
  ].join("\n");

  return (
    <section className="kk-card p-5" id="damage-record">
      {/* Print only this record, not the whole app. */}
      <style>{`@media print { body * { visibility: hidden; } #damage-record, #damage-record * { visibility: visible; } #damage-record { position: absolute; inset: 0; box-shadow: none; } #damage-record .no-print { display: none; } }`}</style>
      <h2 className="text-xl font-bold" style={{ color: "#991b1b" }}>
        🌀 {t.title}
      </h2>
      <p className="text-sm" style={{ color: "#57534e" }}>
        {t.sub}
      </p>
      <p className="mt-3 text-base">
        <strong>
          {t.farmer}: {farmerName}
        </strong>{" "}
        · {t.place}: {placeName} · {t.madeOn}: {fmtDate(todayIso, lang)}
      </p>
      {rows.length === 0 ? (
        <p className="mt-3 text-base" style={{ color: "#44403c" }}>
          {t.empty}
        </p>
      ) : (
        <ul className="mt-3" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {rows.map((f) => (
            <li
              key={f.id}
              style={{ borderLeft: "4px solid #dc2626", background: "#fef2f2", borderRadius: 12, padding: "10px 12px", marginTop: 8 }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: "#991b1b" }}>
                {kindOf(f) === "damage" ? t.kinds.damage : t.kinds.pest} · {f.date ? fmtDate(f.date, lang) : t.noDate}
              </span>
              <span className="block text-lg">{f.text}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm" style={{ color: "#78716c" }}>
        ⓘ {t.note}
      </p>
      {rows.length > 0 && (
        <div className="no-print mt-4" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noreferrer"
            style={{ background: "#15803d", color: "#fff", borderRadius: 16, padding: "14px 8px", textAlign: "center", fontWeight: 700, fontSize: 17, textDecoration: "none" }}
          >
            💬 {t.share}
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            style={{ background: "#fff", color: "#991b1b", border: "2px solid #dc2626", borderRadius: 16, padding: "14px 8px", fontWeight: 700, fontSize: 17, cursor: "pointer" }}
          >
            🖨 {t.print}
          </button>
        </div>
      )}
    </section>
  );
}
