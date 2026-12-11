/**
 * Turn a Spotify or Apple Music track link into links for both services.
 */

import { parseLink } from "./links";
import { bestMatch } from "./match";
import { getAppleTrack, searchApple } from "./catalog/apple";
import { getSpotifyTrack, searchSpotify, SpotifyNotConfiguredError } from "./catalog/spotify";
import type { CatalogTrack } from "./catalog/types";

export interface ResolvedSong {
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

export async function resolveSong(input: string): Promise<ResolvedSong> {
  const link = parseLink(input);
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
