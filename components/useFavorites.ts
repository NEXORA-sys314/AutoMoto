"use client";
import { useCallback, useEffect, useState } from "react";

const KEY = "automoto:favorites";
const listeners = new Set<(s: Set<string>) => void>();

function read(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { return new Set(); }
}

/** Saved cars, per browser. Move to the user account once auth exists. */
export function useFavorites() {
  const [favs, setFavs] = useState<Set<string>>(new Set());
  useEffect(() => {
    setFavs(read());
    listeners.add(setFavs);
    return () => { listeners.delete(setFavs); };
  }, []);
  const toggle = useCallback((id: string) => {
    const next = read();
    next.has(id) ? next.delete(id) : next.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...next])); } catch { /* private mode */ }
    listeners.forEach((l) => l(new Set(next)));
  }, []);
  return { favs, toggle };
}
