import { useMemo, useSyncExternalStore } from "react";
import type { Song } from "@/lib/picks";
import { readShare, sameSong, shareFragment } from "@/lib/sharing";

type Shelf = "history" | "saved";
const transient = new Map<string, string>();
const eventName = "duet:library";

function subscribe(change: () => void) {
  window.addEventListener(eventName, change);
  window.addEventListener("storage", change);
  return () => {
    window.removeEventListener(eventName, change);
    window.removeEventListener("storage", change);
  };
}

function read(shelf: Shelf) {
  const key = "duet:" + shelf;
  if (transient.has(key)) return transient.get(key)!;
  try { return localStorage.getItem(key) || "[]"; }
  catch { return "[]"; }
}

function unpack(data: string): Song[] {
  try {
    const rows: unknown = JSON.parse(data);
    if (!Array.isArray(rows)) return [];
    return rows.flatMap(row => {
      if (typeof row?.hash !== "string") return [];
      const song = readShare(row.hash)?.song;
      if (!song) return [];
      if (typeof row.art === "string" && /^https:\/\/(?:i\.scdn\.co|i\.ytimg\.com|is\d+-ssl\.mzstatic\.com)\//.test(row.art)) {
        song.artworkUrl = row.art;
      }
      return [song];
    });
  } catch { return []; }
}

export function useShelf(shelf: Shelf) {
  const raw = useSyncExternalStore(subscribe, () => read(shelf), () => "[]");
  return useMemo(() => unpack(raw), [raw]);
}

function write(shelf: Shelf, songs: Song[]) {
  const key = "duet:" + shelf;
  // Never keep personal notes when saving a song.
  const data = JSON.stringify(songs.map(song => ({ hash: shareFragment(song), art: song.artworkUrl })));
  try {
    localStorage.setItem(key, data);
    transient.delete(key);
  } catch { transient.set(key, data); }
  window.dispatchEvent(new Event(eventName));
}

export function recordShare(song: Song) {
  write("history", [song, ...unpack(read("history")).filter(item => !sameSong(song, item))].slice(0,50));
}

export function clearHistory() { write("history", []); }

export function toggleSaved(song: Song) {
  const songs = unpack(read("saved"));
  const remaining = songs.filter(item => !sameSong(song, item));
  if (songs.length === remaining.length) remaining.unshift(song);
  write("saved", remaining);
}
