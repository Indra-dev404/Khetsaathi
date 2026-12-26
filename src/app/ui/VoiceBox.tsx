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
            className={`kk-mic flex items-center justify-center rounded-full ${big ? "h-36 w-36" : "h-20 w-20"} ${listen.listening ? "kk-mic-on kk-listening" : ""}`}
          >
            <svg viewBox="0 0 24 24" className={big ? "h-16 w-16" : "h-9 w-9"} fill="currentColor" aria-hidden="true">
              <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.91V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.59a6 6 0 0 0 5-5.91Z" />
            </svg>
          </button>
          <p className={`text-center font-bold ${big ? "mt-4 text-xl text-green-900" : "mt-2 text-base"}`} aria-live="polite">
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
            className="kk-input min-w-0 flex-1"
          />
          <button type="button" onClick={submit} disabled={disabled || !typed.trim()} className="kk-btn kk-btn-primary px-4 py-3 text-lg">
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
