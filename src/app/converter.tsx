"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { findLink, parseLink } from "@/lib/links";
import { pickByUrl, picks, type Song } from "@/lib/picks";
import { core, extra, findShare, names, readShare, sameSong } from "@/lib/sharing";
import type { CatalogTrack } from "@/lib/catalog/types";
import { saveDirection, useDirection } from "./device";
import { clearHistory, useShelf } from "./library";
import { Icon, Logo, Wordmark } from "./icons";
import { Artwork, Save, Sheet, SongSheet } from "./song-sheet";

const tabs = { Home: "House", Saved: "Heart", History: "History" } as const;
type Tab = keyof typeof tabs;
type View = "services" | "settings" | "clear" | { song: Song; incoming?: string } | null;
type Result = { term: string; tracks: CatalogTrack[]; offline: boolean };
interface ConverterProps {
  initialUrl?: string;
  initialNote?: string;
  initialSong?: Song | null;
  initialError?: string | null;
}

function subscribeHash(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

function localResults(term: string) {
  const words = term.toLowerCase().split(/\s+/);
  return picks.filter(p => words.every(w => (p.title + " " + p.artist).toLowerCase().includes(w)))
    .map(p => ({ ...p, url: p.spotifyUrl! }));
}

export function Converter({ initialUrl = "", initialSong = null, initialNote, initialError = null }: ConverterProps) {
  const [tab, setTab] = useState<Tab>("Home");
  const [view, setView] = useState<View>(initialSong ? { song: initialSong, incoming: initialNote } : null);
  const [query, setQuery] = useState(initialUrl);
  const [error, setError] = useState(initialError);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState("");
  const request = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const preferred = useDirection();
  const saved = useShelf("saved");
  const history = useShelf("history");
  const hash = useSyncExternalStore(subscribeHash, () => location.hash, () => "");
  const incoming = readShare(hash);
  const current: View = incoming ? { song: incoming.song, incoming: incoming.note } : view;
  const selected = typeof current === "object" ? current : null;
  const isSaved = (song: Song) => saved.some(s => sameSong(song, s));
  const invalid = hash.startsWith("#play?") && !incoming;

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  function cancelRequest() {
    request.current?.abort();
    request.current = null;
    setPending("");
  }

  function reset() {
    cancelRequest(); setResult(null); setError(null);
  }
  function dismissLink() {
    if (hash || initialUrl || initialError || initialNote !== undefined) {
      window.history.replaceState(window.history.state, "", location.pathname);
      window.dispatchEvent(new Event("hashchange"));
    }
  }
  function close() {
    setView(null);
    dismissLink();
    if (selected && !result) setQuery("");
  }
  function navigate(next: Tab) {
    reset(); close(); setQuery(""); setTab(next);
    window.scrollTo({ top: 0 });
  }
  function openSong(song: Song) {
    cancelRequest(); setError(null); setView({ song });
  }

  async function submit(raw: string, chosen?: CatalogTrack) {
    const term = raw.trim();
    if (!chosen) reset();
    setError(null);
    if (!term) { input.current?.focus(); setError("Enter a song, artist or music link."); return; }
    const shared = findShare(term);
    if (shared) { setView({ song: shared.song, incoming: shared.note }); return; }
    const link = findLink(term) ?? (parseLink(term) ? term : null);
    const pick = link && pickByUrl(link);
    if (pick) { openSong(pick); return; }
    if (!link && (/https?:\/\/|^spotify:/i.test(term) || term.length > 200)) {
      setError("Use a track link from Spotify, Apple Music or YouTube, or search by title and artist.");
      return;
    }
    cancelRequest();
    const controller = new AbortController();
    request.current = controller;
    const signal = controller.signal;
    setPending(link ? "Finding this song…" : "Searching…");
    const local = link ? [] : localResults(term);
    if (local.length) setResult({term, tracks: local, offline: false});
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = link ? await fetch("/api/resolve", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: link }), signal,
      }) : await fetch("/api/search?q=" + encodeURIComponent(term), { signal });
      const data = await response.json();
      if (request.current !== controller) return;
      if (!response.ok) {
        if (!link || chosen) throw new Error("Unavailable");
        setError(data.error || "Unable to look up that track.");
      } else if (link) {
        openSong(data as Song);
      } else {
        const tracks: CatalogTrack[] = data.tracks;
        const unique = tracks.filter(t => !local.some(p => p.title.toLowerCase() === t.title.toLowerCase()
          && p.artist.toLowerCase() === t.artist.toLowerCase()));
        setResult({term, tracks: [...local, ...unique].slice(0, 10), offline: false});
      }
    } catch {
      if (request.current !== controller) return;
      if (!link) setResult({term, tracks: local, offline: true});
      else if (chosen) {
        openSong({ title: chosen.title, artist: chosen.artist, artworkUrl: chosen.artworkUrl,
          source: "apple", appleMusicUrl: chosen.url });
      } else setError("Couldn’t reach the music service. Check your connection and try again.");
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) { request.current = null; setPending(""); }
    }
  }

  async function paste() {
    try {
      const clip = await navigator.clipboard.readText();
      setQuery(clip); submit(clip);
    } catch {
      input.current?.focus();
      setError("Paste the link into the search box to continue.");
    }
  }
  function settings(panel: "services" | "settings") {
    cancelRequest();
    setView(panel);
  }

  function slide(direction: number) {
    const el = rail.current!;
    const end = el.scrollWidth - el.clientWidth;
    const step = el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;
    const left = direction > 0 && el.scrollLeft >= end - 2 ? 0 :
      direction < 0 && el.scrollLeft <= 2 ? end : el.scrollLeft + step * direction;
    el.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  function card(song: Song) {
    return <article className="track-card" key={song.spotifyUrl || song.appleMusicUrl || song.youtubeMusicUrl}>
      <button className="pick" onClick={() => openSong(song)} aria-label={"Share " + song.title + " by " + song.artist}>
        <Artwork song={song} />
        <span className="card-label"><strong title={song.title}>{song.title}</strong>
          <span>{song.artist || names[song.source]}</span></span>
        <span className="float-link"><Icon name="ArrowUpRight" size={22} /></span>
      </button>
      <Save song={song} saved={tab === "Saved" || isSaved(song)} />
    </article>;
  }
  const collection = tab === "Saved" ? saved : history;

  return <div className="duet">
    <header className="bar">
      <button className="wordmark" aria-label="Duet home" onClick={() => navigate("Home")}><Wordmark /></button>
      <nav aria-label="Main">
        {(Object.keys(tabs) as Tab[]).map(t =>
          <button key={t} onClick={() => navigate(t)} aria-current={tab === t ? "page" : undefined}>
            <Icon name={tabs[t]} size={18} /> {t}
          </button>)}
      </nav>
      <div className="controls">
        <button className="service-pill" aria-haspopup="dialog" onClick={() => settings("services")}
          aria-label={"Preferred music app, " + names[preferred]}>
          <Logo service={preferred} size={21} /> <span>{names[preferred]}</span> <Icon name="ChevronDown" size={16} />
        </button>
        <button className="round" aria-label="Settings" onClick={() => settings("settings")}>
          <Icon name="SlidersHorizontal" size={19} />
        </button>
      </div>
    </header>
    <main>
      {tab === "Home" ? <>
        <section className="hero">
          <div className="hero-copy">
            <h1>Share a song<svg aria-hidden="true" viewBox="0 0 42 44" fill="none" stroke="#f2472a" strokeWidth="5.5" strokeLinecap="round"><path d="m5 18 5-14m6 20L32 11m-10 24 16-2"/></svg></h1>
            <p>One link, no matter where they listen.</p>
            <form className="search-box" role="search" onSubmit={e => { e.preventDefault(); submit(query); }}>
              <Icon name="Search" size={23} />
              <input ref={input} type="search" maxLength={4096} aria-label="Search songs or paste a link"
                placeholder="Search or paste a song link" autoComplete="off" spellCheck={false} enterKeyHint="search"
                value={query} onChange={e => { reset(); dismissLink(); setQuery(e.target.value); }} />
              <button className="round paste" title="Paste from clipboard" aria-label="Paste from clipboard" type="button" onClick={paste}>
                <Icon name="Clipboard" size={19} />
              </button>
              <button className="round submit" aria-label="Find song" type="submit" disabled={!!pending}>
                <Icon name={pending ? "LoaderCircle" : "ArrowRight"} size={24} />
              </button>
            </form>
            <button className="providers" onClick={() => settings("services")} aria-label="Supported music services">
              <span>Works with</span>
              {core.map(service => <Logo key={service} service={service} size={23} />)}
              <span>+ 4 more</span>
            </button>
          </div>
        </section>
        {(error || invalid) && <div role="alert" className="error">
          <span>{error || "That Duet link is incomplete. Ask the sender for a fresh link."}</span>
          <button className="round" aria-label="Dismiss" onClick={() => { setError(null); dismissLink(); }}><Icon name="X" /></button>
        </div>}
        {pending && <p className="pending" role="status">{pending}</p>}
        {result && <section aria-label="Results" className="results">
          <div className="heading"><h2>Results for “{result.term}”</h2>
            <button className="round" aria-label="Close results" onClick={() => {reset(); setQuery("");}}><Icon name="X" /></button></div>
          {result.offline && <p role="status">Catalog search is unavailable. You can still search Duet picks or paste a link.</p>}
          {!result.tracks.length && !result.offline && <p role="status">No songs found. Try an artist name or a track link.</p>}
          {result.tracks.map(track => <button key={track.url} className="result-row" onClick={() => submit(track.url, track)}>
            <Artwork song={track} />
            <span><strong>{track.title}</strong><span>{[track.artist, track.album].filter(Boolean).join(" · ")}</span></span>
            <Icon name="ArrowRight" />
          </button>)}
        </section>}
        <section aria-label="Duet picks">
          <div className="heading">
            <h2>Duet picks</h2>
            <div className="controls">
              <button className="round" aria-label="Previous picks" onClick={() => slide(-1)}><Icon name="ChevronLeft" /></button>
              <button className="round" aria-label="Next picks" onClick={() => slide(1)}><Icon name="ChevronRight" /></button>
            </div>
          </div>
          <div className="picks" ref={rail}>{picks.map(card)}</div>
        </section>
        {!!history.length && <section><div className="heading"><h2>Recently shared</h2>
          <button className="link-btn" onClick={() => navigate("History")}>See all <Icon name="ArrowRight" size={17} /></button>
        </div><div className="song-grid">{history.slice(0,5).map(card)}</div></section>}
      </> : <section className="collection">
        <div className="heading"><h1>{tab === "Saved" ? "Saved songs" : "Share history"}</h1>
          {tab === "History" && !!history.length &&
            <button className="link-btn" onClick={() => setView("clear")}><Icon name="Trash2" size={17} /> Clear history</button>}
        </div>
        {collection.length ? <div className="song-grid">{collection.map(card)}</div>
          : <div className="empty"><Icon name={tabs[tab]} size={38} />
            <h2>{tab === "Saved" ? "Save a song for later" : "No shares yet"}</h2>
            <p>{tab === "Saved" ? "Tap the heart on a song to keep it on this device." : "Songs you copy or share from this device will appear here."}</p>
            <button className="primary" onClick={() => navigate("Home")}>Find a song <Icon name="ArrowRight" /></button>
          </div>}
      </section>}
    </main>
    <footer className="duet-footer">
      <Link href="/iphone"><Icon name="Smartphone" size={17} /> iPhone shortcuts <Icon name="ArrowUpRight" size={15} /></Link>
      <button onClick={() => settings("settings")}>Set up Duet on your phone <Icon name="ArrowRight" size={16} /></button>
    </footer>
    {selected && <SongSheet key={hash || selected.song.title} song={selected.song} saved={isSaved(selected.song)}
      incoming={selected.incoming} close={close} />}
    {current === "services" && <Sheet title="Music apps" close={close}>
      <p className="muted">Choose which app appears first when you open a song on this device.</p>
      {core.map(s => <button key={s} className="setting" onClick={() => { saveDirection(s); close(); }}
        aria-pressed={preferred === s}><Logo service={s} />{names[s]}{preferred === s && <Icon name="Check" />}</button>)}
      <p className="muted secondary-info">Paste a song link from any app above. When a match is unavailable, Duet offers a search instead.</p>
      <h3 className="listen">Also available by search</h3>
      <div className="extra">{extra.map(s => <div key={s}><Logo service={s} size={20} />{names[s]}</div>)}</div>
    </Sheet>}
    {current === "settings" && <Sheet title="Set up Duet" close={close}>
      <button className="setting" onClick={() => settings("services")}><Logo service={preferred} />{names[preferred]} first<Icon name="ChevronRight" /></button>
      <h3 className="listen">iPhone</h3>
      <p className="muted">In Safari, tap Share and choose Add to Home Screen. Use a Shortcut to convert songs straight from the share sheet.</p>
      <Link className="link-btn setup" href="/iphone">Set up a Shortcut <Icon name="ArrowRight" size={17} /></Link>
      <h3 className="listen">Android</h3>
      <p className="muted">In Chrome, open the menu and choose Install app or Add to Home screen. Then choose Duet when you share a song.</p>
      <h3 className="listen">On this device</h3>
      <p className="muted">Saved songs and the last 50 shares stay in this browser. Notes travel in the link and are left out of history.</p>
      {!!history.length && <button className="link-btn setup" onClick={() => setView("clear")}>Clear share history</button>}
    </Sheet>}
    {current === "clear" && <Sheet title="Clear share history?" close={close}>
      <p className="muted">This removes the history on this device. Your saved songs will stay.</p>
      <div className="share-actions"><button className="secondary" onClick={close}>Cancel</button>
        <button className="primary" onClick={() => { clearHistory(); close(); }}>Clear history</button></div>
    </Sheet>}
  </div>;
}
