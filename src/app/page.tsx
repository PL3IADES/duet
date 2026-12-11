"use client";

import { useState } from "react";
import type { ResolvedSong } from "@/lib/resolve";

export default function Home() {
  const [url, setUrl] = useState("");
  const [song, setSong] = useState<ResolvedSong | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function resolve(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSong(null);
    setCopied(false);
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

  async function copyShareLink() {
    if (!song) return;
    const lines = [`${song.title} by ${song.artist}`];
    if (song.spotifyUrl) lines.push(`Spotify: ${song.spotifyUrl}`);
    if (song.appleMusicUrl) lines.push(`Apple Music: ${song.appleMusicUrl}`);
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-8 px-6 py-16">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Duet</h1>
        <p className="mt-2 text-neutral-500">
          Share songs between Spotify and Apple Music. Paste a link from either one.
        </p>
      </header>

      <form onSubmit={resolve} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="song-url" className="sr-only">
          Song link
        </label>
        <input
          id="song-url"
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://open.spotify.com/track/…"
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
              <img
                src={song.artworkUrl}
                alt=""
                className="h-20 w-20 rounded-md object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="truncate font-medium">{song.title}</p>
              <p className="truncate text-neutral-500">{song.artist}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <ServiceLink href={song.spotifyUrl} label="Spotify" />
            <ServiceLink href={song.appleMusicUrl} label="Apple Music" />
          </div>

          <button
            onClick={copyShareLink}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm dark:border-neutral-700"
          >
            {copied ? "Copied!" : "Copy both links"}
          </button>
        </section>
      )}
    </main>
  );
}

function ServiceLink({ href, label }: { href?: string; label: string }) {
  if (!href) {
    return (
      <span className="rounded-lg border border-dashed border-neutral-300 px-4 py-2 text-center text-sm text-neutral-400 dark:border-neutral-700">
        Not on {label}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-lg border border-neutral-300 px-4 py-2 text-center text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
    >
      Open in {label}
    </a>
  );
}
