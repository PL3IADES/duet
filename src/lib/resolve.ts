/**
 * Turn a Spotify, Apple Music or YouTube Music track link into links for
 * all three services.
 */

import { isSpotifyShortLink, parseLink, type ParsedLink } from "./links.ts";
import { bestMatch } from "./match.ts";
import { getAppleTrack, searchApple } from "./catalog/apple.ts";
import { getSpotifyTrack, searchSpotify } from "./catalog/spotify.ts";
import { getYouTubeTrack, searchYouTube, youtubeMusicSearchUrl } from "./catalog/youtube.ts";
import type { CatalogTrack } from "./catalog/types.ts";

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

/** Some short links return a script instead of a Location header. Read at most 128 KiB. */
async function embeddedTrack(response: Response): Promise<ParsedLink | null> {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let html = "";
  let remaining = 128 * 1024;
  try {
    while (remaining > 0) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value.subarray(0, remaining), { stream: true });
      remaining -= value.length;
    }
    const url = html.match(/https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/[A-Za-z0-9]{22}\b/);
    return url ? parseLink(url[0]) : null;
  } finally {
    await reader.cancel();
  }
}

/** Only request HTTPS spotify.link paths. Validate each hop before following it. */
async function expandSpotifyShortLink(input: string): Promise<ParsedLink | null> {
  if (!isSpotifyShortLink(input)) return null;
  const signal = AbortSignal.timeout(4000);
  let current = new URL(input);
  for (let hop = 0; hop < 3; hop++) {
    const url = "https://spotify.link" + current.pathname;
    const res = await fetch(url, { redirect: "manual", cache: "no-store", signal });
    if (res.ok) return embeddedTrack(res);
    await res.body?.cancel();
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) return null;
    current = new URL(location, url);
    const destination = parseLink(current.href);
    if (destination?.service === "spotify") return destination;
    if (!isSpotifyShortLink(current.href)) return null;
  }
  return null;
}

const SERVICE_NAMES: Record<ServiceId, string> = {
  spotify: "Spotify",
  apple: "Apple Music",
  youtube: "YouTube Music",
};

/** Only attempt a catalog match when we know both the title and the artist. */
async function match(
  source: CatalogTrack,
  search: (title: string, artist: string) => Promise<CatalogTrack[]>,
): Promise<CatalogTrack | null> {
  if (!source.artist.trim()) return null;
  try {
    return bestMatch(source, await search(source.title, source.artist));
  } catch {
    // Failure of one target must leave the source and other destinations usable.
    return null;
  }
}

export async function resolveSong(input: string): Promise<ResolvedSong> {
  let link: ParsedLink | null;
  try {
    link = parseLink(input) ?? await expandSpotifyShortLink(input);
  } catch {
    throw new ResolveError("Couldn't open this Spotify link. Try the full track URL.", 502);
  }
  if (!link) {
    throw new ResolveError("Paste a link to a song on Spotify, Apple Music or YouTube Music.", 400);
  }

  let source: CatalogTrack | null;
  try {
    source = link.service === "spotify"
      ? await getSpotifyTrack(link.id)
      : link.service === "apple"
        ? await getAppleTrack(link.id, link.country)
        : await getYouTubeTrack(link.id);
  } catch {
    throw new ResolveError(`Couldn't reach ${SERVICE_NAMES[link.service]}. Please try again.`, 502);
  }
  if (!source?.title.trim()) {
    throw new ResolveError(`Couldn't find that song on ${SERVICE_NAMES[link.service]}.`, 404);
  }

  const [spotify, apple, youtube] = await Promise.all([
    link.service === "spotify" ? source : match(source, searchSpotify),
    link.service === "apple" ? source : match(source, searchApple),
    link.service === "youtube" ? source : match(source, searchYouTube),
  ]);

  return {
    source: link.service,
    title: source.title,
    artist: source.artist,
    artworkUrl: source.artworkUrl ?? spotify?.artworkUrl ?? apple?.artworkUrl ?? youtube?.artworkUrl,
    spotifyUrl: spotify?.url,
    appleMusicUrl: apple?.url,
    youtubeMusicUrl: youtube?.url ?? youtubeMusicSearchUrl(source.title, source.artist),
  };
}
