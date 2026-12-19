import type { ResolvedSong } from "./resolve";
import { parseLink } from "./links.ts";

// Individually selected tracks. Artwork is an original Duet illustration per pick.
const selections: [string, string, string, string, string][] = [
  ["Pink + White", "Frank Ocean", "3xKsf9qdS1CyvXSMEid6g8", "1146195714", "9cHbvRUALrc"],
  ["The Less I Know The Better", "Tame Impala", "6K4t31amVTZDgR3sKmwUJJ", "1440838488", "PvM79DJ2PmM"],
  ["Good Days", "SZA", "4PMqSO5qyjpvzhlLI5GnID", "1657869723", "-JIazHCRk9A"],
  ["Midnight City", "M83", "1eyzqe2QqGZUmfcPZtrIyt", "1674217008", "7ID-1jzek4Y"],
  ["Something About Us", "Daft Punk", "2dVNTxLs6VIPMyvVgZ6pGP", "697195941", "Om4L8mlTiAA"],
  ["Space Song", "Beach House", "7H0ya83CMmgFcOhw0UB6ow", "997914096", "m_npTC0Rvgg"],
  ["Nights", "Frank Ocean", "7eqoqGkKwgOaWNNHx90uEZ", "1146195720", "Fx3b85eDQvw"],
  ["BIRDS OF A FEATHER", "Billie Eilish", "6dOtVTDdiauQNBQEDOtlAB", "1739659142", "WKZO-CWeOVA"],
  ["Redbone", "Childish Gambino", "3kxfsdsCpFgN412fpnW85Y", "1771719595", "k49I5m1J6Is"],
  ["Sunset Lover", "Petit Biscuit", "0hNduWmlWmEmuwEFcYvRu1", "1111535562", "-d4jwvzt0RI"],
];

export type Song = ResolvedSong & { sleeve?: number };
export const picks: Song[] = selections.map(([title, artist, spotify, apple, youtube], sleeve) => ({
  source: "spotify",
  title, artist, sleeve,
  spotifyUrl: `https://open.spotify.com/track/${spotify}`,
  appleMusicUrl: `https://music.apple.com/us/song/${apple}`,
  youtubeMusicUrl: `https://music.youtube.com/watch?v=${youtube}`,
}));

export function pickByUrl(url: string): Song | undefined {
  const ref = parseLink(url);
  if (!ref) return;
  const column = { spotify: 2, apple: 3, youtube: 4 }[ref.service];
  const index = selections.findIndex((row) => row[column] === ref.id);
  if (index >= 0) return { ...picks[index], source: ref.service };
}
