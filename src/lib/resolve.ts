/**
 * Turn a Spotify, Apple Music or YouTube Music track link into links for
 * all three services.
 */

import { isSpotifyShortLink, parseLink } from "./links";
import { bestMatch } from "./match";
import { getAppleTrack, searchApple } from "./catalog/apple";
import { getSpotifyTrack, searchSpotify, SpotifyNotConfiguredError } from "./catalog/spotify";
import {
  getYouTubeTrack,
  searchYouTube,
  youtubeMusicSearchUrl,
  YouTubeNotConfiguredError,
} from "./catalog/youtube";
import type { CatalogTrack } from "./catalog/types";

export type ServiceId = "spotify" | "apple" | "youtube";

export interface ResolvedSong {
  /** The service the pasted link came from. */
  source: ServiceId;
  title: string;
  artist: string;
  artworkUrl?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  youtubeMusicUrl?: string;
}

export class ResolveError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Expand https://spotify.link/… to the open.spotify.com track link. Only
 * spotify.link URLs are ever fetched here, so this can't be used to make the
 * server request arbitrary addresses.
 */
async function expandSpotifyShortLink(input: string): Promise<string | null> {
  if (!isSpotifyShortLink(input)) return null;
  const res = await fetch(input.trim(), { redirect: "follow", cache: "no-store" });
  if (parseLink(res.url)) return res.url;
  // Some short links answer with a page that redirects via script instead.
  const html = await res.text();
  return html.match(/https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}/)?.[0] ?? null;
}

const SERVICE_NAMES: Record<ServiceId, string> = {
  spotify: "Spotify",
  apple: "Apple Music",
  youtube: "YouTube Music",
};

/** A failed lookup for a *target* service shouldn't sink the whole result. */
async function attempt<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

export async function resolveSong(input: string): Promise<ResolvedSong> {
  const link = parseLink(input) ?? parseLink((await expandSpotifyShortLink(input)) ?? "");
  if (!link) {
    throw new ResolveError("Paste a link to a song on Spotify, Apple Music or YouTube Music.", 400);
  }

  try {
    const source: CatalogTrack | null =
      link.service === "spotify"
        ? await getSpotifyTrack(link.id)
        : link.service === "apple"
          ? await getAppleTrack(link.id, link.country)
          : await getYouTubeTrack(link.id);
    if (!source) {
      throw new ResolveError(`Couldn't find that song on ${SERVICE_NAMES[link.service]}.`, 404);
    }

    const [spotify, apple, youtube] = await Promise.all([
      link.service === "spotify"
        ? source
        : attempt(async () => bestMatch(source, await searchSpotify(source.title, source.artist))),
      link.service === "apple"
        ? source
        : attempt(async () => bestMatch(source, await searchApple(source.title, source.artist))),
      link.service === "youtube"
        ? source
        : attempt(async () => {
            try {
              return bestMatch(source, await searchYouTube(source.title, source.artist));
            } catch (err) {
              if (!(err instanceof YouTubeNotConfiguredError)) throw err;
              // No API key: link to a YouTube Music search for the song
              // instead of an exact track.
              return { ...source, url: youtubeMusicSearchUrl(source.title, source.artist) };
            }
          }),
    ]);

    return {
      source: link.service,
      title: source.title,
      artist: source.artist,
      artworkUrl: source.artworkUrl ?? spotify?.artworkUrl ?? apple?.artworkUrl ?? youtube?.artworkUrl,
      spotifyUrl: spotify?.url,
      appleMusicUrl: apple?.url,
      youtubeMusicUrl: youtube?.url,
    };
  } catch (err) {
    if (err instanceof SpotifyNotConfiguredError) throw new ResolveError(err.message, 503);
    throw err;
  }
}
