import { Suspense } from "react";
import { findLink } from "@/lib/links";
import { resolveSong, ResolveError, type ResolvedSong } from "@/lib/resolve";
import { Converter } from "./converter";

/**
 * Links can arrive in the query string:
 * - Android's share menu sends `?text=…` (and sometimes `title`/`url`).
 * - The iPhone Shortcut and anyone else can open `/?url=<song link>`.
 * Those are converted on the server so the result is there on first paint.
 */
export default function Home({ searchParams }: PageProps<"/">) {
  // The plain converter is the instant shell; a shared link streams in.
  return (
    <Suspense fallback={<Converter />}>
      <SharedSong searchParams={searchParams} />
    </Suspense>
  );
}

async function SharedSong({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const shared = [params.url, params.text, params.title]
    .flat()
    .filter((v): v is string => typeof v === "string")
    .join(" ");

  if (!shared) return <Converter />;

  const link = findLink(shared);
  if (!link) {
    return <Converter initialError="That share didn't include a Spotify, Apple Music or YouTube Music song link." />;
  }

  let song: ResolvedSong | null = null;
  let error: string | null = null;
  try {
    song = await resolveSong(link);
  } catch (err) {
    error = err instanceof ResolveError ? err.message : "Something went wrong.";
    if (!(err instanceof ResolveError)) console.error(err);
  }
  return <Converter initialUrl={link} initialSong={song} initialError={error} />;
}
