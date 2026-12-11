"use client";

import { useState, useSyncExternalStore } from "react";
import { parseLink } from "@/lib/links";
import type { ResolvedSong } from "@/lib/resolve";

type Service = "spotify" | "apple";

const SERVICES: Record<Service, { name: string; placeholder: string }> = {
  spotify: { name: "Spotify", placeholder: "https://open.spotify.com/track/…" },
  apple: { name: "Apple Music", placeholder: "https://music.apple.com/us/album/…?i=…" },
};

const other = (s: Service): Service => (s === "spotify" ? "apple" : "spotify");
const urlFor = (song: ResolvedSong, s: Service) =>
  s === "spotify" ? song.spotifyUrl : song.appleMusicUrl;

// Each device remembers its own direction: your phone and theirs can differ.
const STORAGE_KEY = "duet:from";
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readDirection(): Service {
  return localStorage.getItem(STORAGE_KEY) === "apple" ? "apple" : "spotify";
}

function saveDirection(next: Service) {
  localStorage.setItem(STORAGE_KEY, next);
  listeners.forEach((l) => l());
}

export default function Home() {
  const from = useSyncExternalStore(subscribe, readDirection, () => "spotify" as Service);
  const [url, setUrl] = useState("");
  const [song, setSong] = useState<ResolvedSong | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const to = other(from);

  function changeDirection(next: Service) {
    saveDirection(next);
    setCopied(false);
  }

  async function resolve(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSong(null);
    setCopied(false);

    // Pasted a link from the other side? Flip the switch to match.
    const link = parseLink(url);
    if (link && link.service !== from) {
      changeDirection(link.service);
      setNotice(`That's a ${SERVICES[link.service].name} link, so I switched directions.`);
    }

    setLoading(true);
    try {
      const res = await fetch("/api/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setSong(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function copyConverted() {
    const target = song && urlFor(song, to);
    if (!target) return;
    await navigator.clipboard.writeText(target);
    setCopied(true);
  }

  const converted = song ? urlFor(song, to) : undefined;
  const original = song ? urlFor(song, from) : undefined;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-8 px-6 py-16">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Duet</h1>
        <p className="mt-2 text-neutral-500">
          Turn a song link from one service into a link for the other.
        </p>
      </header>

      <div
        role="group"
        aria-label="Conversion direction"
        className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 p-2 dark:border-neutral-800"
      >
        <span className="flex-1 text-center font-medium">{SERVICES[from].name}</span>
        <button
          type="button"
          onClick={() => changeDirection(to)}
          aria-label={`Switch to ${SERVICES[to].name} to ${SERVICES[from].name}`}
          className="rounded-full border border-neutral-300 px-4 py-2 text-lg leading-none hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          ⇄
        </button>
        <span className="flex-1 text-center font-medium">{SERVICES[to].name}</span>
      </div>

      <form onSubmit={resolve} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="song-url" className="sr-only">
          {SERVICES[from].name} song link
        </label>
        <input
          id="song-url"
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={SERVICES[from].placeholder}
          className="flex-1 rounded-lg border border-neutral-300 bg-transparent px-4 py-3 outline-none focus:border-neutral-500 dark:border-neutral-700"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-foreground px-5 py-3 font-medium text-background disabled:opacity-50"
        >
          {loading ? "Finding…" : "Convert"}
        </button>
      </form>

      {notice && <p className="text-sm text-neutral-500">{notice}</p>}
      {error && (
        <p role="alert" className="text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {song && (
        <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
          <div className="flex items-center gap-4">
            {song.artworkUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- remote artwork from many CDNs
              <img src={song.artworkUrl} alt="" className="h-20 w-20 rounded-md object-cover" />
            )}
            <div className="min-w-0">
              <p className="truncate font-medium">{song.title}</p>
              <p className="truncate text-neutral-500">{song.artist}</p>
            </div>
          </div>

          {converted ? (
            <>
              <a
                href={converted}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-foreground px-4 py-3 text-center font-medium text-background"
              >
                Open in {SERVICES[to].name}
              </a>
              <button
                onClick={copyConverted}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-sm dark:border-neutral-700"
              >
                {copied ? "Copied!" : `Copy ${SERVICES[to].name} link`}
              </button>
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-3 text-center text-sm text-neutral-500 dark:border-neutral-700">
              Couldn&apos;t find this song on {SERVICES[to].name}.
            </p>
          )}

          {original && (
            <a
              href={original}
              target="_blank"
              rel="noopener noreferrer"
              className="text-center text-sm text-neutral-500 underline underline-offset-4"
            >
              Open original in {SERVICES[from].name}
            </a>
          )}
        </section>
      )}
    </main>
  );
}
