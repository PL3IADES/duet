/**
 * Apple Music catalog lookups through the free iTunes Search API.
 * No key or Apple Developer membership needed. Fine for sharing songs;
 * playlist sync will use the full Apple Music API instead.
 * https://performance-partners.apple.com/search-api
 */

import { parseLink } from "../links.ts";
import { catalogFetch } from "./http.ts";
import type { CatalogTrack } from "./types.ts";

interface ItunesTrack {
  wrapperType: string;
  kind?: string;
  trackId: number;
  trackName: string;
  artistName?: string;
  collectionName?: string;
  trackViewUrl?: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
}

function toTrack(t: ItunesTrack, country: string): CatalogTrack {
  const url = typeof t.trackViewUrl === "string" ? t.trackViewUrl : "";
  const parsed = parseLink(url);
  const trusted = parsed?.service === "apple" && parsed.id === String(t.trackId);
  const link = trusted ? new URL(url) : new URL(`https://music.apple.com/${country}/song/${t.trackId}`);
  link.hostname = "music.apple.com";
  link.search = link.pathname.includes("/album/") ? `?i=${t.trackId}` : "";
  link.hash = "";
  return {
    title: t.trackName.trim(),
    artist: typeof t.artistName === "string" ? t.artistName.trim() : "",
    album: typeof t.collectionName === "string" ? t.collectionName : undefined,
    durationMs: typeof t.trackTimeMillis === "number" ? t.trackTimeMillis : undefined,
    artworkUrl: typeof t.artworkUrl100 === "string" && t.artworkUrl100.startsWith("https://")
      ? t.artworkUrl100.replace("100x100bb", "300x300bb")
      : undefined,
    url: link.href,
  };
}

async function itunes(path: "search" | "lookup", params: Record<string, string>) {
  const res = await catalogFetch(`https://itunes.apple.com/${path}?${new URLSearchParams(params)}`);
  if (!res.ok) throw new Error(`iTunes API ${res.status}`);
  const data = (await res.json()) as { results: ItunesTrack[] };
  if (!Array.isArray(data?.results)) throw new Error("Missing iTunes results");
  const tracks = new Map<number, ItunesTrack>();
  for (const row of data.results) {
    if (row?.wrapperType !== "track" || row.kind !== "song") continue;
    if (!Number.isSafeInteger(row.trackId) || row.trackId <= 0 || tracks.has(row.trackId)) continue;
    if (typeof row.trackName === "string" && row.trackName.trim()) tracks.set(row.trackId, row);
  }
  return tracks;
}

export async function getAppleTrack(id: string, country = "us") {
  const tracks = await itunes("lookup", { id, country, entity: "song" });
  const track = tracks.get(Number(id));
  return track ? toTrack(track, country) : null;
}

export async function searchApple(title: string, artist = "", country = "us") {
  const results = await itunes("search", {
    term: `${title} ${artist}`.trim(),
    entity: "song",
    limit: "10",
    country,
  });
  return [...results.values()].slice(0, 10).map((row) => toTrack(row, country));
}
