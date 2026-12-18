"use client";

import Link from "next/link";
import { useState } from "react";
import { findLink, parseLink } from "@/lib/links";
import type { ResolvedSong } from "@/lib/resolve";
import { SERVICES, useBrowserValue, type Service } from "./device";

const ORDER: Service[] = ["spotify", "apple", "youtube"];
const urlFor = (song: ResolvedSong, s: Service) =>
  s === "spotify" ? song.spotifyUrl : s === "apple" ? song.appleMusicUrl : song.youtubeMusicUrl;
const isSearchLink = (url: string) => url.includes("music.youtube.com/search");

interface ConverterProps {
  initialUrl?: string;
  initialSong?: ResolvedSong | null;
  initialError?: string | null;
}

export function Converter({ initialUrl = "", initialSong = null, initialError = null }: ConverterProps) {
  const [url, setUrl] = useState(initialUrl);
  const [song, setSong] = useState<ResolvedSong | null>(initialSong);
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<Service | null>(null);
  const canShare = useBrowserValue(() => "share" in navigator, false);
  const detected = parseLink(url)?.service;

  function clearResult() { setError(null); setSong(null); setCopied(null); }

  async function pasteFromClipboard() {
    clearResult(); setUrl("");
    let text: string;
    try { text = await navigator.clipboard.readText(); }
    catch { setError("Couldn't read your clipboard. Long-press the box and paste instead."); return; }
    const link = findLink(text);
    if (!link) { setError("Your clipboard doesn't have a Spotify, Apple Music or YouTube Music song link."); return; }
    setUrl(link); convert(link);
  }

  async function convert(link: string) {
    clearResult(); setLoading(true);
    try {
      const res = await fetch("/api/resolve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: link }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setSong(data);
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong."); }
    finally { setLoading(false); }
  }

  async function copy(s: Service) {
    const target = song && urlFor(song, s); if (!target) return;
    await navigator.clipboard.writeText(target); setCopied(s);
  }
  async function share(s: Service) {
    const target = song && urlFor(song, s); if (!target || !song) return;
    try { await navigator.share({ title: `${song.title} by ${song.artist}`, url: target }); } catch {}
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-8 px-6 py-16">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Duet</h1>
        <p className="mt-2 text-neutral-500">Paste a song link — get it on Spotify, Apple Music and YouTube Music.</p>
      </header>

      <form onSubmit={(e) => { e.preventDefault(); convert(url); }} className="flex flex-col gap-3">
        <label htmlFor="song-url" className="sr-only">Song link</label>
        <div className="relative">
          <input id="song-url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a Spotify, Apple Music or YouTube Music link…"
            className="w-full rounded-lg border border-neutral-300 bg-transparent py-3 pl-4 pr-20 outline-none focus:border-neutral-500 dark:border-neutral-700" />
          <button type="button" onClick={pasteFromClipboard} disabled={loading}
            className="absolute inset-y-1.5 right-1.5 rounded-md bg-neutral-100 px-3 text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:hover:bg-neutral-700">Paste</button>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-neutral-500" aria-live="polite">
            {detected ? <>Detected: <span className="font-medium text-foreground">{SERVICES[detected].name}</span></> : "Any of the three services works."}
          </p>
          <button type="submit" disabled={loading} className="rounded-lg bg-foreground px-5 py-2.5 font-medium text-background disabled:opacity-50">
            {loading ? "Finding…" : "Convert"}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}

      {song && (
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            {song.artworkUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- remote artwork from many CDNs
              <img src={song.artworkUrl} alt="" className="h-20 w-20 rounded-md object-cover" />
            )}
            <div className="min-w-0">
              <p className="truncate font-medium">{song.title}</p>
              <p className="truncate text-neutral-500">{song.artist}</p>
              <p className="mt-1 text-sm text-neutral-500">From {SERVICES[song.source].name}</p>
            </div>
          </div>

          <ul className="flex flex-col gap-3">
            {ORDER.map((s) => {
              const target = urlFor(song, s);
              const isSource = s === song.source;
              return (
                <li key={s} className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-medium">{SERVICES[s].name}</h2>
                    {isSource && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500 dark:bg-neutral-800">original</span>}
                    {target && isSearchLink(target) && <span className="text-xs text-neutral-500">search link</span>}
                  </div>
                  {target ? (
                    <>
                      <p className="mt-1 truncate text-sm text-neutral-500">{target}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a href={target} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-lg bg-foreground px-4 py-2.5 text-center text-sm font-medium text-background">Open</a>
                        <button onClick={() => copy(s)} className="flex-1 rounded-lg border border-neutral-300 px-4 py-2.5 text-sm dark:border-neutral-700">{copied === s ? "Copied!" : "Copy link"}</button>
                        {canShare && <button onClick={() => share(s)} className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm dark:border-neutral-700">Share…</button>}
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-neutral-500">Couldn&apos;t find this song on {SERVICES[s].name}.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <footer className="mt-auto pt-8 text-center text-sm text-neutral-500">
        <Link href="/iphone" className="underline underline-offset-4">On iPhone? Send songs straight from the share sheet →</Link>
      </footer>
    </main>
  );
}
