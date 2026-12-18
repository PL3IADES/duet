/** Recognize Spotify, Apple Music and YouTube Music track share links. */

export type ParsedLink = { service: "spotify" | "apple" | "youtube"; id: string; country?: string };

/** Pull the service and track ID out of a share link, or null if it isn't one. */
export function parseLink(input: string): ParsedLink | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;

  if (url.hostname === "open.spotify.com") {
    // /track/{id} or /intl-xx/track/{id}
    const m = url.pathname.match(/^\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})\/?$/);
    return m ? { service: "spotify", id: m[1] } : null;
  }

  if (url.hostname === "music.apple.com") {
    const country = url.pathname.split("/")[1];
    // /us/album/{slug}/{albumId}?i={trackId}
    const i = url.searchParams.get("i");
    if (i && /^\d+$/.test(i)) return { service: "apple", id: i, country };
    // /us/song/{slug}/{trackId}
    const m = url.pathname.match(/^\/[a-z]{2}\/song\/(?:[^/]+\/)?(\d+)\/?$/);
    return m ? { service: "apple", id: m[1], country } : null;
  }

  if (
    url.hostname === "music.youtube.com" ||
    url.hostname === "www.youtube.com" ||
    url.hostname === "youtube.com" ||
    url.hostname === "m.youtube.com"
  ) {
    // /watch?v={videoId} or /shorts/{videoId}
    const v = url.pathname === "/watch" ? url.searchParams.get("v") : null;
    const m = url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})\/?$/);
    const id = v ?? m?.[1];
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? { service: "youtube", id } : null;
  }

  if (url.hostname === "youtu.be") {
    const m = url.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/);
    return m ? { service: "youtube", id: m[1] } : null;
  }

  return null;
}

/** Spotify's app often shares short links (https://spotify.link/…) instead of track links. */
export function isSpotifyShortLink(input: string): boolean {
  try {
    const url = new URL(input.trim());
    return url.protocol === "https:" && url.hostname === "spotify.link" && url.pathname.length > 1;
  } catch {
    return false;
  }
}

/**
 * Find the first song link inside shared text, e.g. Android's share menu sends
 * "Check out this song on Spotify! https://open.spotify.com/track/…".
 */
export function findLink(text: string): string | null {
  for (const candidate of text.match(/https:\/\/[^\s<>"']+/g) ?? []) {
    if (parseLink(candidate) || isSpotifyShortLink(candidate)) return candidate;
  }
  return null;
}

/**
 * Read `url=` from a query string when it's the last parameter, without
 * requiring it to be URL-encoded. Apple Shortcuts insert the shared link
 * as-is, so `?to=spotify&url=https://music.apple.com/…?i=123&l=en` must keep
 * the whole Apple link, including its own `&l=en`. Encoded values work too.
 */
export function trailingUrlParam(search: string): string | null {
  const m = search.match(/[?&]url=([^]*)$/);
  if (!m || !m[1]) return null;
  const raw = m[1];
  if (/^https?%3A/i.test(raw)) {
    // Encoded: it ends at the next parameter, like a normal query string.
    try {
      return decodeURIComponent(raw.split("&")[0]);
    } catch {
      return null;
    }
  }
  return raw;
}
