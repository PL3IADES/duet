import { Suspense } from "react";
import { youtubeConfigured } from "@/lib/catalog/youtube";
import { findLink, SERVICE_NAMES } from "@/lib/links";
import { resolveSong, ResolveError, type ResolvedSong } from "@/lib/resolve";
import { Converter } from "./converter";

/**
 * Links can arrive in the query string:
 * - Android's share menu sends `?text=…` (and sometimes `title`/`url`).
 * - The iPhone Shortcut and anyone else can open `/?url=<song link>`.
 * Those are converted on the server so the result is there on first paint.
 */
export default function Home({ searchParams }: PageProps<"/">) {
  const youtubeEnabled = youtubeConfigured();
  // The plain converter is the instant shell; a shared link streams in.
  return (
    <Suspense fallback={<Converter youtubeEnabled={youtubeEnabled} />}>
      <SharedSong searchParams={searchParams} youtubeEnabled={youtubeEnabled} />
    </Suspense>
  );
}

async function SharedSong({
  searchParams,
  youtubeEnabled,
}: Pick<PageProps<"/">, "searchParams"> & { youtubeEnabled: boolean }) {
  const params = await searchParams;
  const shared = [params.url, params.text, params.title]
    .flat()
    .filter((v): v is string => typeof v === "string")
    .join(" ");

  if (!shared) return <Converter youtubeEnabled={youtubeEnabled} />;

  const link = findLink(shared);
  if (!link) {
    const names = youtubeEnabled
      ? `${SERVICE_NAMES.spotify}, ${SERVICE_NAMES.apple} or ${SERVICE_NAMES.youtube}`
      : `${SERVICE_NAMES.spotify} or ${SERVICE_NAMES.apple}`;
    return <Converter youtubeEnabled={youtubeEnabled} initialError={`That share didn't include a ${names} song link.`} />;
  }

  let song: ResolvedSong | null = null;
  let error: string | null = null;
  try {
    song = await resolveSong(link);
  } catch (err) {
    error = err instanceof ResolveError ? err.message : "Something went wrong.";
    if (!(err instanceof ResolveError)) console.error(err);
  }
  return (
    <Converter youtubeEnabled={youtubeEnabled} initialUrl={link} initialSong={song} initialError={error} />
  );
}
