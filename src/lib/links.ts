/** Recognize Spotify and Apple Music track share links. */

export type ParsedLink = { service: "spotify" | "apple"; id: string; country?: string };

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
