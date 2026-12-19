"use client";
import { useState } from "react";
import { useListen } from "./speech";
import type { Lang, Strings } from "./strings";

/**
 * The one input the app has: a big microphone, with typing as the fallback.
 * `onText` gets what was heard or typed.
 */
export function VoiceBox(props: {
  t: Strings;
  lang: Lang;
  canListen: boolean;
  disabled?: boolean;
  size?: "big" | "small";
  placeholder?: string;
  onText: (text: string) => void;
}) {
  const { t, lang, canListen, disabled, onText } = props;
  const big = props.size !== "small";
  const [typed, setTyped] = useState("");
  const [showType, setShowType] = useState(false);
  const listen = useListen(lang, onText);
  const typing = showType || !canListen || listen.error === "unsupported";

  const submit = () => {
    const text = typed.trim();
    if (!text) return;
    setTyped("");
    onText(text);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {canListen && (
        <>
          <button
            type="button"
            disabled={disabled}
            onClick={listen.listening ? listen.stop : listen.start}
            aria-label={listen.listening ? t.tapToStop : t.tapToSpeak}
            className={`flex items-center justify-center rounded-full text-white shadow-lg ${big ? "h-36 w-36" : "h-20 w-20"} ${
              listen.listening ? "kk-listening bg-red-600" : "bg-green-800 active:bg-green-900"
            }`}
          >
            <svg viewBox="0 0 24 24" className={big ? "h-16 w-16" : "h-9 w-9"} fill="currentColor" aria-hidden="true">
              <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.91V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.59a6 6 0 0 0 5-5.91Z" />
            </svg>
          </button>
          <p className={`text-center font-semibold ${big ? "text-xl" : "text-base"}`} aria-live="polite">
            {listen.listening ? listen.interim || t.listening : t.tapToSpeak}
          </p>
          {listen.error === "blocked" && <p className="text-center text-red-700">{t.micBlocked}</p>}
          {listen.error === "nothing" && <p className="text-center text-red-700">{t.heardNothing}</p>}
        </>
      )}
      {(!canListen || listen.error === "unsupported") && <p className="text-center text-amber-800">{t.noVoiceInput}</p>}
      {typing ? (
        <div className="flex w-full gap-2">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder={props.placeholder ?? t.typeHere}
            disabled={disabled}
            maxLength={1000}
            className="min-w-0 flex-1 rounded-xl border-2 border-stone-300 bg-white px-3 py-3 text-lg"
          />
          <button type="button" onClick={submit} disabled={disabled || !typed.trim()} className="rounded-xl bg-green-800 px-4 py-3 text-lg font-semibold text-white">
            {t.send}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setShowType(true)} className="text-base text-stone-600 underline">
          ⌨ {t.typeInstead}
        </button>
      )}
    </div>
  );
}
