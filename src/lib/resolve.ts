/**
 * Turn a Spotify or Apple Music track link into links for both services.
 */

import { isSpotifyShortLink, parseLink } from "./links";
import { bestMatch } from "./match";
import { getAppleTrack, searchApple } from "./catalog/apple";
import { getSpotifyTrack, searchSpotify, SpotifyNotConfiguredError } from "./catalog/spotify";
import type { CatalogTrack } from "./catalog/types";

export interface ResolvedSong {
  /** The service the pasted link came from. */
  source: "spotify" | "apple";
  title: string;
  artist: string;
  artworkUrl?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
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

export async function resolveSong(input: string): Promise<ResolvedSong> {
  const link = parseLink(input) ?? parseLink((await expandSpotifyShortLink(input)) ?? "");
  if (!link) {
    throw new ResolveError("Paste a link to a song on Spotify or Apple Music.", 400);
  }

  try {
    let spotify: CatalogTrack | null;
    let apple: CatalogTrack | null;

    if (link.service === "spotify") {
      spotify = await getSpotifyTrack(link.id);
      if (!spotify) throw new ResolveError("Couldn't find that song on Spotify.", 404);
      apple = bestMatch(spotify, await searchApple(spotify.title, spotify.artist));
    } else {
      apple = await getAppleTrack(link.id, link.country);
      if (!apple) throw new ResolveError("Couldn't find that song on Apple Music.", 404);
      spotify = bestMatch(apple, await searchSpotify(apple.title, apple.artist));
    }

    const source = (link.service === "spotify" ? spotify : apple)!;
    return {
      source: link.service,
      title: source.title,
      artist: source.artist,
      artworkUrl: source.artworkUrl ?? spotify?.artworkUrl ?? apple?.artworkUrl,
      spotifyUrl: spotify?.url,
      appleMusicUrl: apple?.url,
    };
  } catch (err) {
    if (err instanceof SpotifyNotConfiguredError) throw new ResolveError(err.message, 503);
    throw err;
  }
}
