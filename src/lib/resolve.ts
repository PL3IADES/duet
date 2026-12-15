/**
 * Turn a Spotify, Apple Music or YouTube Music track link into links for
 * every service.
 */

import { isSpotifyShortLink, parseLink, SERVICE_NAMES, type LinkService } from "./links";
import { bestMatch } from "./match";
import { getAppleTrack, searchApple } from "./catalog/apple";
import { getSpotifyTrack, searchSpotify, SpotifyNotConfiguredError } from "./catalog/spotify";
import {
  getYouTubeTrack,
  searchYouTube,
  youtubeConfigured,
  YouTubeNotConfiguredError,
  type YouTubeTrack,
} from "./catalog/youtube";
import type { CatalogTrack } from "./catalog/types";

export interface ResolvedSong {
  /** The service the pasted link came from. */
  source: LinkService;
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

/**
 * Prefer YouTube's official "Topic" upload of the recording (the one YouTube
 * Music lists as the song) over music videos and fan uploads.
 */
function bestYouTubeMatch(target: CatalogTrack, candidates: YouTubeTrack[]) {
  return bestMatch(target, candidates.filter((c) => c.official)) ?? bestMatch(target, candidates);
}

/**
 * YouTube Music is optional: with no API key, or when YouTube's daily quota
 * runs out, Spotify ↔ Apple Music conversion keeps working without it.
 */
async function findOnYouTube(target: CatalogTrack): Promise<YouTubeTrack | null> {
  if (!youtubeConfigured()) return null;
  try {
    return bestYouTubeMatch(target, await searchYouTube(target.title, target.artist));
  } catch (err) {
    console.error(err);
    return null;
  }
}

export async function resolveSong(input: string): Promise<ResolvedSong> {
  const link = parseLink(input) ?? parseLink((await expandSpotifyShortLink(input)) ?? "");
  if (!link) {
    throw new ResolveError("Paste a link to a song on Spotify, Apple Music or YouTube Music.", 400);
  }

  try {
    let spotify: CatalogTrack | null = null;
    let apple: CatalogTrack | null = null;
    let youtube: CatalogTrack | null = null;
    const notFound = () => new ResolveError(`Couldn't find that song on ${SERVICE_NAMES[link.service]}.`, 404);

    if (link.service === "spotify") {
      spotify = await getSpotifyTrack(link.id);
      if (!spotify) throw notFound();
      const target = spotify;
      [apple, youtube] = await Promise.all([
        searchApple(target.title, target.artist).then((r) => bestMatch(target, r)),
        findOnYouTube(target),
      ]);
    } else if (link.service === "apple") {
      apple = await getAppleTrack(link.id, link.country);
      if (!apple) throw notFound();
      const target = apple;
      [spotify, youtube] = await Promise.all([
        searchSpotify(target.title, target.artist).then((r) => bestMatch(target, r)),
        findOnYouTube(target),
      ]);
    } else {
      if (!youtubeConfigured()) throw new YouTubeNotConfiguredError();
      const video = await getYouTubeTrack(link.id);
      if (!video) throw notFound();
      youtube = video;
      // A video's title and artist are guessed from how it was uploaded, so
      // once Spotify has the song, use its cleaner details to search Apple.
      spotify = bestMatch(video, await searchSpotify(video.title, video.artist));
      const target = spotify ?? video;
      apple = bestMatch(target, await searchApple(target.title, target.artist));
    }

    // Show the cleanest details: Spotify's or Apple's beat a video title.
    const source = { spotify, apple, youtube }[link.service]!;
    const display = link.service === "youtube" ? (spotify ?? apple ?? source) : source;
    return {
      source: link.service,
      title: display.title,
      artist: display.artist,
      artworkUrl: display.artworkUrl ?? spotify?.artworkUrl ?? apple?.artworkUrl ?? youtube?.artworkUrl,
      spotifyUrl: spotify?.url,
      appleMusicUrl: apple?.url,
      // Always link a pasted YouTube video in YouTube Music form.
      youtubeMusicUrl: youtube?.url,
    };
  } catch (err) {
    if (err instanceof SpotifyNotConfiguredError) throw new ResolveError(err.message, 503);
    if (err instanceof YouTubeNotConfiguredError) throw new ResolveError(err.message, 503);
    throw err;
  }
}
