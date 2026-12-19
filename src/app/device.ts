"use client";

/**
 * Per-device settings and browser facts, read with useSyncExternalStore so
 * the server render and the first client render always agree.
 */

import { useSyncExternalStore } from "react";

export type Service = "spotify" | "apple" | "youtube";

export const SERVICES: Record<Service, { name: string; placeholder: string; host: string }> = {
  spotify: { name: "Spotify", placeholder: "https://open.spotify.com/track/…", host: "open.spotify.com" },
  apple: { name: "Apple Music", placeholder: "https://music.apple.com/us/album/…?i=…", host: "music.apple.com" },
  youtube: { name: "YouTube Music", placeholder: "https://music.youtube.com/watch?v=…", host: "music.youtube.com" },
};

/** The service a conversion targets: cycles Spotify → Apple → YouTube → Spotify. */
export const other = (s: Service): Service =>
  s === "spotify" ? "apple" : s === "apple" ? "youtube" : "spotify";

// Each device remembers its own direction: your phone and theirs can differ.
let memoryDirection: Service = "spotify";
const STORAGE_KEY = "duet:from";
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

const noopSubscribe = () => () => {};

/** Which service this device converts *from*. */
export function useDirection(): Service {
  return useSyncExternalStore(
    subscribe,
    () => {
      let saved;
      try { saved = localStorage.getItem(STORAGE_KEY); } catch { saved = memoryDirection; }
      return saved === "apple" || saved === "youtube" ? saved : "spotify";
    },
    () => "spotify",
  );
}

export function saveDirection(next: Service) {
  memoryDirection = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Session only. */ }
  listeners.forEach((l) => l());
}

/** Value that only exists in the browser; `fallback` during server render. */
export function useBrowserValue<T>(read: () => T, fallback: T): T {
  return useSyncExternalStore(noopSubscribe, read, () => fallback);
}
