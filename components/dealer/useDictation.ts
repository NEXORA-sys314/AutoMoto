"use client";
import { useEffect, useRef, useState } from "react";

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void };
const ctor = () => (typeof window === "undefined" ? null : ((window as unknown as { SpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition ?? null));

/** Free browser dictation in Hebrew. `supported` is false where the browser has no speech recognition. */
export function useDictation(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Rec | null>(null);
  useEffect(() => { setSupported(!!ctor()); }, []);
  function toggle(prefix = "") {
    if (listening) { rec.current?.stop(); return; }
    const C = ctor();
    if (!C) return;
    const r = new C();
    r.lang = "he-IL"; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => onText(prefix + Array.from(e.results).map((x) => x[0].transcript).join(""));
    r.onend = () => setListening(false); r.onerror = () => setListening(false);
    rec.current = r; setListening(true); r.start();
  }
  return { supported, listening, toggle };
}
