/**
 * YouTube Music catalog lookups.
 *
 * There is no official YouTube Music API and YouTube videos carry no ISRC,
 * so matching is title + artist only. With YOUTUBE_API_KEY set (free, from
 * https://console.cloud.google.com/apis/credentials — enable "YouTube Data
 * API v3") we use that API for metadata and search. Without a key we fall
 * back to YouTube's keyless oEmbed endpoint for a pasted link's metadata,
 * and to a YouTube Music search link instead of an exact track match.
 */

import { catalogFetch } from "./http.ts";
import type { CatalogTrack } from "./types.ts";

export class YouTubeNotConfiguredError extends Error {
  constructor() {
    super(
      "YouTube Music search isn't set up: add YOUTUBE_API_KEY to .env.local " +
        "(free YouTube Data API v3 key) for exact matches.",
    );
  }
}

export function youtubeMusicUrl(videoId: string): string {
  return `https://music.youtube.com/watch?v=${videoId}`;
}

/** Fallback when no API key: a search that lands on the song in YouTube Music. */
export function youtubeMusicSearchUrl(title: string, artist: string): string {
  return `https://music.youtube.com/search?q=${encodeURIComponent(`${artist} ${title}`.trim())}`;
}

/**
 * Split a video title/channel into song title + artist.
 * Auto-generated YouTube Music uploads use channel "Artist - Topic" and a
 * bare song title; official videos are usually "Artist - Title (Official …)".
 */
export function parseYouTubeTitle(
  rawTitle: string,
  channelTitle: string,
): { title: string; artist: string } {
  const cleaned = rawTitle
    .replace(/\s*[([][^)\]]*(official|lyric|audio|video|visualizer|mv)[^)\]]*[)\]]/gi, "")
    .replace(/\s*\|\s*.*$/, "")
    .trim();
  const topic = channelTitle.replace(/\s*-\s*Topic$/i, "").trim();
  if (topic !== channelTitle.trim()) return { title: cleaned, artist: topic };
  const dash = cleaned.indexOf(" - ");
  if (dash > 0) {
    return { artist: cleaned.slice(0, dash).trim(), title: cleaned.slice(dash + 3).trim() };
  }
  return { title: cleaned, artist: channelTitle.replace(/\s*-\s*Topic$/i, "").trim() };
}

/** ISO 8601 duration ("PT3M33S") to milliseconds. */
export function parseDurationMs(iso: string): number | undefined {
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return undefined;
  return ((Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0)) * 1000;
}

interface YouTubeVideo {
  id: string;
  snippet: {
    title: string;
    channelTitle: string;
    thumbnails?: Record<string, { url: string } | undefined>;
  };
  contentDetails?: { duration: string };
}

function toTrack(v: YouTubeVideo): CatalogTrack {
  const { title, artist } = parseYouTubeTitle(v.snippet.title, v.snippet.channelTitle);
  const thumbs = v.snippet.thumbnails ?? {};
  return {
    title,
    artist,
    durationMs: v.contentDetails ? parseDurationMs(v.contentDetails.duration) : undefined,
    artworkUrl: (thumbs.high ?? thumbs.medium ?? thumbs.default)?.url,
    url: youtubeMusicUrl(v.id),
  };
}

function apiKey(): string | undefined {
  return process.env.YOUTUBE_API_KEY?.trim() || undefined;
}

async function youtubeApi<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = apiKey();
  if (!key) throw new YouTubeNotConfiguredError();
  const res = await catalogFetch(
    `https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key })}`,
  );
  if (!res.ok) throw new Error(`YouTube API ${res.status}`);
  return (await res.json()) as T;
}

async function videosById(ids: string[]): Promise<CatalogTrack[]> {
  if (ids.length === 0) return [];
  const data = await youtubeApi<{ items: YouTubeVideo[] }>("videos", {
    part: "snippet,contentDetails",
    id: ids.join(","),
  });
  // videos.list doesn't guarantee order; restore the requested (search) order.
  const byId = new Map(data.items.map((v) => [v.id, v]));
  return ids.flatMap((id) => {
    const v = byId.get(id);
    return v ? [toTrack(v)] : [];
  });
}

/** Keyless metadata via oEmbed; no duration, title parsing does the work. */
async function oEmbedTrack(id: string): Promise<CatalogTrack | null> {
  const res = await catalogFetch(
    `https://www.youtube.com/oembed?${new URLSearchParams({
      url: `https://www.youtube.com/watch?v=${id}`,
      format: "json",
    })}`,
  );
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`YouTube oEmbed ${res.status}`);
  const data = (await res.json()) as { title: string; author_name: string; thumbnail_url?: string };
  if (typeof data?.title !== "string" || !data.title.trim()) return null;
  const { title, artist } = parseYouTubeTitle(data.title, data.author_name ?? "");
  return { title, artist, artworkUrl: data.thumbnail_url, url: youtubeMusicUrl(id) };
}

export async function getYouTubeTrack(id: string): Promise<CatalogTrack | null> {
  if (apiKey()) {
    try {
      const [track] = await videosById([id]);
      if (track) return track;
    } catch {
      // A public video may still be available after an API quota or key failure.
    }
  }
  return oEmbedTrack(id);
}

/**
 * Search YouTube for the song. Throws YouTubeNotConfiguredError without a
 * key — callers fall back to youtubeMusicSearchUrl.
 */
export async function searchYouTube(title: string, artist: string): Promise<CatalogTrack[]> {
  const data = await youtubeApi<{ items: { id: { videoId?: string } }[] }>("search", {
    part: "snippet",
    type: "video",
    videoCategoryId: "10", // Music
    maxResults: "10",
    q: `${artist} ${title}`,
  });
  return videosById(data.items.flatMap((i) => (i.id.videoId ? [i.id.videoId] : [])));
}
