import { parseLink } from "./links.ts";
import { pickByUrl, type Song } from "./picks.ts";
import type { ServiceId } from "./resolve";

export const core = ["spotify", "apple", "youtube"] as const;
export const extra = ["tidal", "deezer", "soundcloud", "amazon"] as const;
export type Destination = ServiceId | (typeof extra)[number];
export const names: Record<Destination, string> = {
  spotify: "Spotify", apple: "Apple Music", youtube: "YouTube Music",
  tidal: "TIDAL", deezer: "Deezer", soundcloud: "SoundCloud", amazon: "Amazon Music",
};
const searchBase: Record<Destination, string> = {
  spotify: "https://open.spotify.com/search/",
  apple: "https://music.apple.com/search?term=",
  youtube: "https://music.youtube.com/search?q=",
  tidal: "https://listen.tidal.com/search?q=",
  deezer: "https://www.deezer.com/search/",
  soundcloud: "https://soundcloud.com/search/sounds?q=",
  amazon: "https://music.amazon.com/search/",
};

export function direct(song: Song, service: Destination) {
  const raw = service === "spotify" ? song.spotifyUrl : service === "apple"
    ? song.appleMusicUrl : service === "youtube" ? song.youtubeMusicUrl : undefined;
  if (!raw) return;
  const link = parseLink(raw);
  if (link?.service !== service) return;
  if (service === "spotify") return "https://open.spotify.com/track/" + link.id;
  if (service === "youtube") return "https://music.youtube.com/watch?v=" + link.id;
  return "https://music.apple.com/" + (link.country || "us") + "/song/" + link.id;
}

export function target(song: Song, service: Destination) {
  const url = direct(song, service);
  const term = new URLSearchParams({ q: [song.title, song.artist].filter(Boolean).join(" ") });
  const encoded = term.toString().slice(2).replace(/\+/g, "%20");
  return { search: !url, url: url || searchBase[service] + encoded };
}

export function sameSong(a: Song, b: Song) {
  return core.some(s => {
    const id = parseLink(direct(a,s) ?? "")?.id;
    return !!id && parseLink(direct(b,s) ?? "")?.id === id;
  });
}

function text(input: string | null | undefined, limit = 140) {
  return (input || "").replace(/[\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, limit);
}

// Keep the song, provider IDs and optional note in a fragment. A friend can
// open the link without re-running catalog matches, cookies or an account.
export function shareFragment(song: Song, note = "") {
  const params = new URLSearchParams();
  // Store all matches, even for editorial picks. Rotating the shelf later
  // must never invalidate a link someone has already shared.
  for (const s of [song.source, ...core]) {
    const link = parseLink(direct(song, s) ?? "");
    if (!link) continue;
    params.set(s[0], link.id);
    if (link.country && link.country !== "us") params.set("c", link.country);
  }
  params.set("t", text(song.title));
  if (song.artist) params.set("b", text(song.artist));
  const cover = song.artworkUrl?.match(/^https:\/\/i\.scdn\.co\/image\/([\da-f]{40})$/i);
  if (cover) params.set("art", cover[1]);
  if (text(note, 180)) params.set("n", text(note, 180));
  return "#play?" + params;
}

// Never turn an arbitrary URL in an incoming share into an outbound href.
export function readShare(fragment: string): { song: Song; note: string } | null {
  if (!fragment.startsWith("#play?") || fragment.length > 8192) return null;
  const p = new URLSearchParams(fragment.slice(6));
  const note = text(p.get("n"), 180);
  const s = p.get("s") || "", a = p.get("a") || "", y = p.get("y") || "";
  const country = p.get("c") || "us";
  const art = p.get("art") || "";
  const spotifyUrl = /^[a-zA-Z0-9]{22}$/.test(s) ? "https://open.spotify.com/track/" + s : undefined;
  const appleMusicUrl = /^\d{1,15}$/.test(a) && /^[a-z]{2}$/.test(country)
    ? "https://music.apple.com/" + country + "/song/" + a : undefined;
  const youtubeMusicUrl = /^[\w-]{11}$/.test(y) ? "https://music.youtube.com/watch?v=" + y : undefined;
  const urls = { spotify: spotifyUrl, apple: appleMusicUrl, youtube: youtubeMusicUrl };
  const source = core.find(service => service[0] === p.keys().next().value && urls[service])
    ?? core.find(service => urls[service]);
  if (!source) return null;
  const pick = pickByUrl(urls[source]!);
  if (pick) return { song: pick, note };
  const title = text(p.get("t"));
  if (!title) return null;
  const artworkUrl = /^[\da-f]{40}$/i.test(art) ? "https://i.scdn.co/image/" + art
    : youtubeMusicUrl ? "https://i.ytimg.com/vi/" + y + "/hqdefault.jpg" : undefined;
  return { song: {
    title, artist: text(p.get("b")), artworkUrl, source,
    spotifyUrl, appleMusicUrl, youtubeMusicUrl,
  }, note };
}


// Accept a Duet URL in the Android share target or in pasted text. Only
// the fragment is interpreted. The shared host is never requested.
export function findShare(message: string) {
  for (const url of message.match(/https?:\/\/[^\s<>"]+/g) ?? []) {
    try {
      const share = readShare(new URL(url).hash);
      if (share) return share;
    } catch { /* Try the next URL. */ }
  }
}
