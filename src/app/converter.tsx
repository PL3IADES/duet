"use client";

import Link from "next/link";
import { useState } from "react";
import { findLink, linkFor as urlFor } from "@/lib/links";
import type { ResolvedSong } from "@/lib/resolve";
import {
  availableServices,
  other,
  saveDirection,
  SERVICES,
  useBrowserValue,
  useDirection,
  type Direction,
  type Service,
} from "./device";

interface ConverterProps {
  /** A link that arrived from the share menu or a Shortcut, already converted on the server. */
  initialUrl?: string;
  initialSong?: ResolvedSong | null;
  initialError?: string | null;
  /** Whether this Duet has a YouTube API key, so YouTube Music can be offered. */
  youtubeEnabled?: boolean;
}

export function Converter({
  initialUrl = "",
  initialSong = null,
  initialError = null,
  youtubeEnabled = false,
}: ConverterProps) {
  const services = availableServices(youtubeEnabled);
  const { from, to } = useDirection(youtubeEnabled);
  const [url, setUrl] = useState(initialUrl);
  const [song, setSong] = useState<ResolvedSong | null>(initialSong);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  // false on the server, real answer on the device: no hydration mismatch.
  const canShare = useBrowserValue(() => "share" in navigator, false);

  // A result shows the direction of the link that was converted, which can
  // differ from this device's saved setting (e.g. a link opened from a Shortcut).
  const resultFrom: Service = song?.source ?? from;
  const resultTo: Service = to !== resultFrom ? to : other(resultFrom);

  /** Pick a side; picking the service already on the other side swaps them. */
  function changeDirection(next: Partial<Direction>) {
    let d = { from, to, ...next };
    if (d.from === d.to) d = next.from ? { from: d.from, to: from } : { from: to, to: d.to };
    saveDirection(d);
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
      setError(`Your clipboard doesn't have a ${listNames(services)} song link.`);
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
        changeDirection({ from: data.source });
        setNotice(`That's a ${SERVICES[data.source as Service].name} link, so I switched directions.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function copyConverted() {
    const target = song && urlFor(song, resultTo);
    if (!target) return;
    await navigator.clipboard.writeText(target);
    setCopied(true);
  }

  async function shareConverted() {
    const target = song && urlFor(song, resultTo);
    if (!target) return;
    try {
      await navigator.share({ title: `${song.title} by ${song.artist}`, url: target });
    } catch {
      // Closing the share sheet throws AbortError; nothing to do.
    }
  }

  const converted = song ? urlFor(song, resultTo) : undefined;
  const original = song ? urlFor(song, resultFrom) : undefined;
  // Any other service the song was found on, e.g. YouTube Music when converting Spotify → Apple Music.
  const elsewhere = song
    ? services.flatMap((s) => {
        const link = s !== resultFrom && s !== resultTo ? urlFor(song, s) : undefined;
        return link ? [{ service: s, link }] : [];
      })
    : [];

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-8 px-6 py-16">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Duet</h1>
        <p className="mt-2 text-neutral-500">
          Turn a song link from one service into a link for another.
        </p>
      </header>

      <div
        role="group"
        aria-label="Conversion direction"
        className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 p-2 dark:border-neutral-800"
      >
        <ServicePicker
          label="From"
          value={from}
          services={services}
          onChange={(s) => changeDirection({ from: s })}
        />
        <button
          type="button"
          onClick={() => changeDirection({ from: to, to: from })}
          aria-label={`Switch to ${SERVICES[to].name} to ${SERVICES[from].name}`}
          className="rounded-full border border-neutral-300 px-4 py-2 text-lg leading-none hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          ⇄
        </button>
        <ServicePicker label="To" value={to} services={services} onChange={(s) => changeDirection({ to: s })} />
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
                Open in {SERVICES[resultTo].name}
              </a>
              <div className={`grid gap-2 ${canShare ? "grid-cols-2" : "grid-cols-1"}`}>
                <button
                  onClick={copyConverted}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm dark:border-neutral-700"
                >
                  {copied ? "Copied!" : `Copy ${SERVICES[resultTo].name} link`}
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
              Couldn&apos;t find this song on {SERVICES[resultTo].name}.
            </p>
          )}

          {(original || elsewhere.length > 0) && (
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-neutral-500">
              {original && (
                <a href={original} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                  Open original in {SERVICES[resultFrom].name}
                </a>
              )}
              {elsewhere.map(({ service, link }) => (
                <a
                  key={service}
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  Open in {SERVICES[service].name}
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      <footer className="mt-auto pt-8 text-center text-sm text-neutral-500">
        <Link href="/iphone" className="underline underline-offset-4">
          On iPhone? Send songs straight from the share sheet →
        </Link>
      </footer>
    </main>
  );
}

/** "Spotify or Apple Music", "Spotify, Apple Music or YouTube Music". */
function listNames(services: Service[]): string {
  const names = services.map((s) => SERVICES[s].name);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names.join("");
}

function ServicePicker({
  label,
  value,
  services,
  onChange,
}: {
  label: string;
  value: Service;
  services: Service[];
  onChange: (s: Service) => void;
}) {
  return (
    <label className="relative flex-1 text-center font-medium">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Service)}
        className="w-full cursor-pointer appearance-none rounded-lg bg-transparent px-2 py-2 text-center font-medium hover:bg-neutral-100 dark:hover:bg-neutral-900"
      >
        {services.map((s) => (
          <option key={s} value={s}>
            {SERVICES[s].name}
          </option>
        ))}
      </select>
    </label>
  );
}
