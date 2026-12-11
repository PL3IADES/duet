"use client";

import { useState, useSyncExternalStore } from "react";
import { findLink } from "@/lib/links";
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

const noopSubscribe = () => () => {};

function readDirection(): Service {
  return localStorage.getItem(STORAGE_KEY) === "apple" ? "apple" : "spotify";
}

function saveDirection(next: Service) {
  localStorage.setItem(STORAGE_KEY, next);
  listeners.forEach((l) => l());
}

interface ConverterProps {
  /** A link that arrived from the share menu or a Shortcut, already converted on the server. */
  initialUrl?: string;
  initialSong?: ResolvedSong | null;
  initialError?: string | null;
}

export function Converter({ initialUrl = "", initialSong = null, initialError = null }: ConverterProps) {
  const from = useSyncExternalStore(subscribe, readDirection, () => "spotify" as Service);
  const [url, setUrl] = useState(initialUrl);
  const [song, setSong] = useState<ResolvedSong | null>(initialSong);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  // false on the server, real answer on the device: no hydration mismatch.
  const canShare = useSyncExternalStore(
    noopSubscribe,
    () => "share" in navigator,
    () => false,
  );

  // A result shows the direction of the link that was converted, which can
  // differ from this device's saved setting (e.g. a link opened from a Shortcut).
  const resultFrom: Service = song?.source ?? from;
  const to = other(resultFrom);

  function changeDirection(next: Service) {
    saveDirection(next);
    setCopied(false);
  }

  function clearResult() {
    setError(null);
    setNotice(null);
    setSong(null);
    setCopied(false);
  }

  function resolve(e: React.FormEvent) {
    e.preventDefault();
    convert(url);
  }

  /** Clear the box, drop in the song link from the clipboard, and convert it. */
  async function pasteFromClipboard() {
    clearResult();
    setUrl("");
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      // Denied, or a browser without clipboard reading.
      setError("Couldn't read your clipboard. Long-press the box and paste instead.");
      return;
    }
    const link = findLink(text);
    if (!link) {
      setError("Your clipboard doesn't have a Spotify or Apple Music song link.");
      return;
    }
    setUrl(link);
    convert(link);
  }

  async function convert(link: string) {
    clearResult();
    setLoading(true);
    try {
      const res = await fetch("/api/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: link }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      setSong(data);
      // Pasted a link from the other side? Flip the switch to match.
      if (data.source !== from) {
        changeDirection(data.source);
        setNotice(`That's a ${SERVICES[data.source as Service].name} link, so I switched directions.`);
      }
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

  async function shareConverted() {
    const target = song && urlFor(song, to);
    if (!target) return;
    try {
      await navigator.share({ title: `${song.title} by ${song.artist}`, url: target });
    } catch {
      // Closing the share sheet throws AbortError; nothing to do.
    }
  }

  const converted = song ? urlFor(song, to) : undefined;
  const original = song ? urlFor(song, resultFrom) : undefined;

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
        <div className="relative flex-1">
          <input
            id="song-url"
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={SERVICES[from].placeholder}
            className="w-full rounded-lg border border-neutral-300 bg-transparent py-3 pl-4 pr-20 outline-none focus:border-neutral-500 dark:border-neutral-700"
          />
          <button
            type="button"
            onClick={pasteFromClipboard}
            disabled={loading}
            aria-label="Replace with the link on your clipboard and convert it"
            className="absolute inset-y-1.5 right-1.5 rounded-md bg-neutral-100 px-3 text-sm font-medium hover:bg-neutral-200 disabled:opacity-50 dark:bg-neutral-800 dark:hover:bg-neutral-700"
          >
            Paste
          </button>
        </div>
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
              <div className={`grid gap-2 ${canShare ? "grid-cols-2" : "grid-cols-1"}`}>
                <button
                  onClick={copyConverted}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm dark:border-neutral-700"
                >
                  {copied ? "Copied!" : `Copy ${SERVICES[to].name} link`}
                </button>
                {canShare && (
                  <button
                    onClick={shareConverted}
                    className="rounded-lg border border-neutral-300 px-4 py-2 text-sm dark:border-neutral-700"
                  >
                    Share…
                  </button>
                )}
              </div>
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
              Open original in {SERVICES[resultFrom].name}
            </a>
          )}
        </section>
      )}
    </main>
  );
}
