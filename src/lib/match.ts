/**
 * Fuzzy matching for when two services describe the same recording slightly
 * differently ("Song - 2011 Remaster" vs "Song", "A & B" vs "A, B").
 * Pure functions, no dependencies, so they're easy to test.
 */

export interface Candidate {
  title: string;
  artist: string;
  durationMs?: number;
}

/** Lowercase, drop "(feat. …)", "- Remastered 2011", punctuation and accents. */
export function normalize(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s*[([][^)\]]*(feat\.?|ft\.?|with|remaster|version|edit|mono|stereo)[^)\]]*[)\]]/g, "")
    .replace(/\s+-\s+.*(remaster|version|edit|mono|stereo|live|mix).*$/g, "")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function artistTokens(artist: string): Set<string> {
  return new Set(
    normalize(artist)
      .split(/\s+(?:and|feat|ft|x|with)\s+|\s*,\s*/)
      .flatMap((a) => a.split(" "))
      .filter(Boolean),
  );
}

/** Score in [0, 1]: how likely `b` is the same recording as `a`. */
export function similarity(a: Candidate, b: Candidate): number {
  const ta = normalize(a.title);
  const tb = normalize(b.title);
  const title = ta === tb ? 1 : ta.includes(tb) || tb.includes(ta) ? 0.7 : 0;
  if (title === 0) return 0;

  const aa = artistTokens(a.artist);
  const ab = artistTokens(b.artist);
  const shared = [...aa].filter((t) => ab.has(t)).length;
  const artist = shared / Math.max(1, Math.min(aa.size, ab.size));
  if (artist === 0) return 0;

  let duration = 0.5; // unknown: neutral
  if (a.durationMs && b.durationMs) {
    const diff = Math.abs(a.durationMs - b.durationMs);
    duration = diff <= 3000 ? 1 : diff <= 10000 ? 0.6 : 0.1;
  }

  return title * 0.5 + artist * 0.35 + duration * 0.15;
}

/** Best candidate above `threshold`, or null if nothing is close enough. */
export function bestMatch<T extends Candidate>(
  target: Candidate,
  candidates: T[],
  threshold = 0.6,
): T | null {
  let best: T | null = null;
  let bestScore = threshold;
  for (const c of candidates) {
    const score = similarity(target, c);
    if (score >= bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}
