/**
 * YouTube Music catalog lookups through the YouTube Data API v3. YouTube
 * Music has no public API of its own, but its songs are YouTube videos, so a
 * video ID opens in YouTube Music at music.youtube.com/watch?v={id}.
 *
 * Needs a free API key (YOUTUBE_API_KEY) from the Google Cloud console with
 * "YouTube Data API v3" enabled. The free quota is 10,000 units a day: a
 * lookup costs 1 unit and a search about 101, so roughly 100 conversions
 * into YouTube Music a day. https://developers.google.com/youtube/v3
 */

import type { CatalogTrack } from "./types";

export interface YouTubeTrack extends CatalogTrack {
  /**
   * True for "Artist - Topic" channel uploads: YouTube's auto-generated copy
   * of the official recording, which is what YouTube Music shows as the song.
   */
  official: boolean;
}

interface Thumbnail {
  url: string;
  width?: number;
}

interface YouTubeVideo {
  id: string;
  snippet: {
    title: string;
    channelTitle: string;
    thumbnails?: Record<string, Thumbnail>;
  };
  contentDetails?: { duration?: string };
}

export class YouTubeNotConfiguredError extends Error {
  constructor() {
    super("YouTube Music isn't set up: add YOUTUBE_API_KEY to .env.local.");
  }
}

/** Whether a key is set, so callers can skip YouTube Music without erroring. */
export function youtubeConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY?.trim());
}

/** "PT3M33S" → 213000. Returns undefined for anything else (e.g. live streams' "P0D"). */
export function parseDuration(iso: string | undefined): number | undefined {
  const m = iso?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return undefined;
  const ms = ((Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0)) * 1000;
  return ms || undefined;
}

// "(Official Video)", "[Official Music Video]", "(Lyrics)", "(Audio)", "| Official Visualizer"…
const VIDEO_TAGS =
  /\s*(?:[([][^)\]]*\b(?:official|video|audio|lyrics?|visuali[sz]er|hd|hq|4k|mv)\b[^)\]]*[)\]]|\|.*$)/gi;

/**
 * Work out song title and artist from a video. "Artist - Topic" channels
 * already use the plain song title. Other uploads usually follow
 * "Artist - Title (Official Video)" on a channel like "ArtistVEVO".
 */
export function describeVideo(title: string, channel: string): { title: string; artist: string; official: boolean } {
  const topic = channel.match(/^(.*) - Topic$/);
  if (topic) return { title: title.trim(), artist: topic[1].trim(), official: true };

  const clean = title.replace(VIDEO_TAGS, "").trim();
  const dash = clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dash) return { title: dash[2].trim(), artist: dash[1].trim(), official: false };

  const artist = channel.replace(/\s*(?:VEVO|Official|- Official)$/i, "").trim() || channel;
  return { title: clean || title, artist, official: false };
}

function toTrack(v: YouTubeVideo): YouTubeTrack {
  const { title, artist, official } = describeVideo(v.snippet.title, v.snippet.channelTitle);
  const thumbs = v.snippet.thumbnails ?? {};
  const art = thumbs.high ?? thumbs.medium ?? thumbs.standard ?? thumbs.default;
  return {
    title,
    artist,
    official,
    durationMs: parseDuration(v.contentDetails?.duration),
    artworkUrl: art?.url,
    url: `https://music.youtube.com/watch?v=${v.id}`,
  };
}

async function youtube<T>(path: string, params: Record<string, string>): Promise<T> {
  // Trim: a stray space pasted into a hosting dashboard breaks auth.
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) throw new YouTubeNotConfiguredError();
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key })}`, {
    next: { revalidate: 60 * 60 * 24 },
  });
  // The error body explains quota or key problems and never echoes the key.
  if (!res.ok) throw new Error(`YouTube API ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

async function getVideos(ids: string[]): Promise<YouTubeTrack[]> {
  if (ids.length === 0) return [];
  const data = await youtube<{ items: YouTubeVideo[] }>("videos", {
    part: "snippet,contentDetails",
    id: ids.join(","),
  });
  // Keep the order the IDs were given in (search relevance).
  const byId = new Map(data.items.map((v) => [v.id, v]));
  return ids.flatMap((id) => (byId.has(id) ? [toTrack(byId.get(id)!)] : []));
}

export async function getYouTubeTrack(id: string) {
  const [track] = await getVideos([id]);
  return track ?? null;
}

export async function searchYouTube(title: string, artist: string): Promise<YouTubeTrack[]> {
  const data = await youtube<{ items: { id: { videoId?: string } }[] }>("search", {
    part: "id",
    q: `${artist.split(",")[0]} ${title}`,
    type: "video",
    videoCategoryId: "10", // Music
    maxResults: "10",
  });
  // Search snippets are HTML-escaped and have no duration, so fetch the
  // videos themselves (1 more unit) for clean titles and lengths.
  return getVideos(data.items.flatMap((i) => (i.id.videoId ? [i.id.videoId] : [])));
}
