"use client";
import { useCallback, useEffect, useState } from "react";

const KEY = "automoto:demo";
const listeners = new Set<(v: boolean) => void>();

/** Whether demo listings are included. Default: yes, until the user turns them off. */
export function readShowDemo(): boolean {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function useShowDemo() {
  const [show, setShow] = useState(true);
  useEffect(() => { setShow(readShowDemo()); listeners.add(setShow); return () => { listeners.delete(setShow); }; }, []);
  const set = useCallback((v: boolean) => {
    try { localStorage.setItem(KEY, v ? "on" : "off"); } catch { /* blocked */ }
    listeners.forEach((l) => l(v));
  }, []);
  return [show, set] as const;
}
