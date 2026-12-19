/**
 * Spotify catalog lookups using the client-credentials flow: an app token,
 * with no user sign-in. Needs SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET
 * from https://developer.spotify.com/dashboard (free).
 */

import { parseLink } from "../links.ts";
import { catalogFetch } from "./http.ts";
import type { CatalogTrack } from "./types.ts";

interface SpotifyTrack {
  name: string;
  artists: { name: string }[];
  album: { name: string; images: { url: string; width: number }[] };
  duration_ms: number;
  external_ids?: { isrc?: string };
  external_urls: { spotify: string };
}

export class SpotifyNotConfiguredError extends Error {
  constructor() {
    super("Spotify isn't set up: add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to .env.local.");
  }
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function appToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  // Trim: a stray space pasted into a hosting dashboard breaks auth.
  const id = process.env.SPOTIFY_CLIENT_ID?.trim();
  const secret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  if (!id || !secret) throw new SpotifyNotConfiguredError();

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Spotify token request failed: ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cachedToken.value;
}

async function spotify<T>(path: string): Promise<T | null> {
  const res = await catalogFetch(`https://api.spotify.com/v1/${path}`, {
    authorization: `Bearer ${await appToken()}`,
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Spotify API ${res.status}`);
  return (await res.json()) as T;
}

function toTrack(t: SpotifyTrack): CatalogTrack {
  const art = [...t.album.images].sort((a, b) => a.width - b.width).find((i) => i.width >= 300);
  return {
    title: t.name.trim(),
    artist: t.artists.map((a) => a.name?.trim()).filter(Boolean).join(", "),
    album: t.album.name,
    isrc: t.external_ids?.isrc,
    durationMs: t.duration_ms,
    artworkUrl: art?.url ?? t.album.images[0]?.url,
    url: t.external_urls.spotify,
  };
}

// Spotify oEmbed generally provides just a title and thumbnail. Leave an
// unknown artist blank so the resolver cannot turn a title into a guessed match.
async function oEmbedTrack(id: string): Promise<CatalogTrack | null> {
  const url = `https://open.spotify.com/track/${id}`;
  const res = await catalogFetch(`https://open.spotify.com/oembed?${new URLSearchParams({ url })}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Spotify oEmbed ${res.status}`);
  const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
  if (typeof data?.title !== "string" || !data.title.trim()) return null;
  const author = typeof data.author_name === "string" ? data.author_name.trim() : "";
  return {
    title: data.title.trim(),
    artist: author.toLowerCase() === "spotify" ? "" : author,
    artworkUrl: typeof data.thumbnail_url === "string" && data.thumbnail_url.startsWith("https://")
      ? data.thumbnail_url
      : undefined,
    url,
  };
}

export async function getSpotifyTrack(id: string, market = "US"): Promise<CatalogTrack | null> {
  try {
    const t = await spotify<SpotifyTrack>(`tracks/${encodeURIComponent(id)}?market=${market}`);
    if (t && parseLink(t.external_urls.spotify)?.service === "spotify") return toTrack(t);
  } catch {
    // A missing token, rate limit or API outage can still leave oEmbed usable.
  }
  return oEmbedTrack(id);
}

export async function searchSpotify(title: string, artist: string, market = "US") {
  // Quote-free field filters: Spotify's search handles quotes poorly.
  const q = `track:${title.replace(/"/g, "")} artist:${artist.split(",")[0].replace(/"/g, "")}`;
  const data = await spotify<{ tracks: { items: SpotifyTrack[] } }>(
    `search?${new URLSearchParams({ q, type: "track", limit: "10", market })}`,
  );
  return data?.tracks.items
    .filter((track) => parseLink(track.external_urls.spotify)?.service === "spotify")
    .map(toTrack) ?? [];
}
