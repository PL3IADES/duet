/**
 * Spotify catalog lookups using the client-credentials flow: an app token,
 * with no user sign-in. Needs SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET
 * from https://developer.spotify.com/dashboard (free).
 */

import type { CatalogTrack } from "./types";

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
  });
  if (!res.ok) {
    // Spotify's error body ("invalid_client", etc.) never includes the secret.
    throw new Error(`Spotify token request failed: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cachedToken.value;
}

async function spotify<T>(path: string): Promise<T | null> {
  const res = await fetch(`https://api.spotify.com/v1/${path}`, {
    headers: { authorization: `Bearer ${await appToken()}` },
    next: { revalidate: 60 * 60 * 24 },
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Spotify API ${res.status}`);
  return (await res.json()) as T;
}

function toTrack(t: SpotifyTrack): CatalogTrack {
  const art = [...t.album.images].sort((a, b) => a.width - b.width).find((i) => i.width >= 300);
  return {
    title: t.name,
    artist: t.artists.map((a) => a.name).join(", "),
    album: t.album.name,
    isrc: t.external_ids?.isrc,
    durationMs: t.duration_ms,
    artworkUrl: art?.url ?? t.album.images[0]?.url,
    url: t.external_urls.spotify,
  };
}

export async function getSpotifyTrack(id: string, market = "US") {
  const t = await spotify<SpotifyTrack>(`tracks/${encodeURIComponent(id)}?market=${market}`);
  return t ? toTrack(t) : null;
}

export async function searchSpotify(title: string, artist: string, market = "US") {
  // Quote-free field filters: Spotify's search handles quotes poorly.
  const q = `track:${title.replace(/"/g, "")} artist:${artist.split(",")[0].replace(/"/g, "")}`;
  const data = await spotify<{ tracks: { items: SpotifyTrack[] } }>(
    `search?${new URLSearchParams({ q, type: "track", limit: "10", market })}`,
  );
  return data?.tracks.items.map(toTrack) ?? [];
}
