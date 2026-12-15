"use client";

/**
 * Per-device settings and browser facts, read with useSyncExternalStore so
 * the server render and the first client render always agree.
 */

import { useSyncExternalStore } from "react";
import { LINK_SERVICES, SERVICE_NAMES, type LinkService } from "@/lib/links";

export type Service = LinkService;

export const SERVICES: Record<Service, { name: string; placeholder: string; host: string }> = {
  spotify: { name: SERVICE_NAMES.spotify, placeholder: "https://open.spotify.com/track/…", host: "open.spotify.com" },
  apple: { name: SERVICE_NAMES.apple, placeholder: "https://music.apple.com/us/album/…?i=…", host: "music.apple.com" },
  youtube: { name: SERVICE_NAMES.youtube, placeholder: "https://music.youtube.com/watch?v=…", host: "music.youtube.com" },
};

/** Services this Duet can convert between: YouTube Music only when it has an API key. */
export function availableServices(youtubeEnabled: boolean): Service[] {
  return LINK_SERVICES.filter((s) => s !== "youtube" || youtubeEnabled);
}

/** The usual partner service: Spotify ↔ Apple Music, YouTube Music → Spotify. */
export const other = (s: Service): Service => (s === "spotify" ? "apple" : "spotify");

// Each device remembers its own direction: your phone and theirs can differ.
const FROM_KEY = "duet:from";
const TO_KEY = "duet:to";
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

function stored(key: string, services: Service[]): Service | null {
  const v = localStorage.getItem(key);
  return services.includes(v as Service) ? (v as Service) : null;
}

export interface Direction {
  from: Service;
  to: Service;
}

/**
 * Which service this device converts from and to. Returned as a string so
 * useSyncExternalStore sees a stable value between renders.
 */
export function useDirection(youtubeEnabled = false): Direction {
  const key = useSyncExternalStore(
    subscribe,
    () => {
      const services = availableServices(youtubeEnabled);
      const from = stored(FROM_KEY, services) ?? "spotify";
      const savedTo = stored(TO_KEY, services);
      // Devices set up before YouTube Music only saved `from`.
      const to = savedTo && savedTo !== from ? savedTo : other(from);
      return `${from}>${to}`;
    },
    () => "spotify>apple",
  );
  const [from, to] = key.split(">") as [Service, Service];
  return { from, to };
}

export function saveDirection({ from, to }: Direction) {
  localStorage.setItem(FROM_KEY, from);
  localStorage.setItem(TO_KEY, to);
  listeners.forEach((l) => l());
}

/** Value that only exists in the browser; `fallback` during server render. */
export function useBrowserValue<T>(read: () => T, fallback: T): T {
  return useSyncExternalStore(noopSubscribe, read, () => fallback);
}
