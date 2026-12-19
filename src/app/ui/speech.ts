"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "./strings";

/**
 * Voice in and voice out with the browser's own Web Speech API: no audio is
 * uploaded by this app and nothing extra is downloaded. Speech-to-text works in
 * Chrome and Edge; where it is missing the screen falls back to typing.
 */

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SPEECH_LANG: Record<Lang, string> = { bn: "bn-IN", en: "en-IN" };

export type ListenError = "blocked" | "nothing" | "unsupported" | null;

export function useListen(lang: Lang, onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<ListenError>(null);
  const recRef = useRef<Recognition | null>(null);
  const heardRef = useRef("");
  const onFinalRef = useRef(onFinal);
  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setError("unsupported");
      return;
    }
    window.speechSynthesis?.cancel();
    const rec = new Ctor();
    rec.lang = SPEECH_LANG[lang];
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    heardRef.current = "";
    rec.onresult = (e) => {
      let finalText = "";
      let interimText = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interimText += r[0].transcript;
      }
      heardRef.current = (finalText || interimText).trim();
      setInterim(heardRef.current);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("blocked");
      else if (e.error === "no-speech") setError("nothing");
      else if (e.error !== "aborted") setError("unsupported");
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      const text = heardRef.current;
      setInterim("");
      if (text) onFinalRef.current(text);
    };
    recRef.current = rec;
    setError(null);
    setInterim("");
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setError("unsupported");
    }
  }, [lang]);

  useEffect(() => () => recRef.current?.abort(), []);

  return { listening, interim, error, start, stop, clearError: () => setError(null) };
}

/** Is speech-to-text there at all? Checked after mount, so server and client render the same first. */
export function listenSupported(): boolean {
  return recognitionCtor() !== null;
}

export function useSpeak(lang: Lang) {
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !window.speechSynthesis || !text.trim()) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = SPEECH_LANG[lang];
      const prefix = lang === "bn" ? "bn" : "en";
      const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (voice) u.voice = voice;
      u.rate = 0.92;
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      setSpeaking(true);
      synth.speak(u);
    },
    [lang],
  );

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  return { speak, stop, speaking };
}
