/**
 * Apple Music catalog lookups through the free iTunes Search API.
 * No key or Apple Developer membership needed. Fine for sharing songs;
 * playlist sync will use the full Apple Music API instead.
 * https://performance-partners.apple.com/search-api
 */

import type { CatalogTrack } from "./types";

interface ItunesTrack {
  wrapperType: string;
  kind?: string;
  trackId: number;
  trackName: string;
  artistName: string;
  collectionName?: string;
  trackViewUrl: string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
}

function toTrack(t: ItunesTrack): CatalogTrack {
  return {
    title: t.trackName,
    artist: t.artistName,
    album: t.collectionName,
    durationMs: t.trackTimeMillis,
    // Swap the 100px thumbnail for a larger one.
    artworkUrl: t.artworkUrl100?.replace("100x100bb", "300x300bb"),
    url: t.trackViewUrl.replace(/[?&]uo=\d+/, ""),
  };
}

async function itunes(path: string, params: Record<string, string>) {
  const res = await fetch(`https://itunes.apple.com/${path}?${new URLSearchParams(params)}`, {
    next: { revalidate: 60 * 60 * 24 },
  });
  if (!res.ok) throw new Error(`iTunes API ${res.status}`);
  const data = (await res.json()) as { results: ItunesTrack[] };
  return data.results.filter((r) => r.wrapperType === "track" && r.kind === "song");
}

export async function getAppleTrack(id: string, country = "us") {
  const [track] = await itunes("lookup", { id, country, entity: "song" });
  return track ? toTrack(track) : null;
}

export async function searchApple(title: string, artist: string, country = "us") {
  const results = await itunes("search", {
    term: `${title} ${artist}`,
    entity: "song",
    limit: "10",
    country,
  });
  return results.map(toTrack);
}
