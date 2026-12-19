import { useEffect, useRef, useState, type ReactNode } from "react";
import { type Song } from "@/lib/picks";
import { core, extra, names, shareFragment, target, type Destination } from "@/lib/sharing";
import { useBrowserValue, useDirection } from "./device";
import { Icon, Logo } from "./icons";
import { recordShare, toggleSaved } from "./library";

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title}
      onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="sheet-content">
        <div className="sheet-heading">
          <h2>{title}</h2>
          <button className="round" aria-label="Close" onClick={close}><Icon name="X" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Artwork({ song }: { song: Pick<Song, "sleeve" | "artworkUrl"> }) {
  const [failed, setFailed] = useState(false);
  if (song.sleeve !== undefined) {
    const x = 0.125 + (song.sleeve % 5) * 24.9375;
    const y = song.sleeve >= 5 ? 99.5 : 0.5;
    return <span aria-hidden className="cover sleeve" style={{ backgroundPosition: x + "% " + y + "%" }} />;
  }
  if (song.artworkUrl && !failed) {
    // eslint-disable-next-line @next/next/no-img-element -- catalog CDN artwork
    return <img className="cover" alt="" referrerPolicy="no-referrer" src={song.artworkUrl} onError={() => setFailed(true)} />;
  }
  return <span className="cover fallback-cover"><Icon name="Disc3" size={34} /></span>;
}

export function Save({ song, saved }: {song: Song; saved: boolean}) {
  return <button className="round save" onClick={() => toggleSaved(song)} aria-pressed={saved}
    aria-label={(saved ? "Remove from saved · " : "Save · ") + song.title}>
    <Icon name="Heart" size={21} />
  </button>;
}

interface SongProps {
  song: Song;
  saved: boolean;
  close: () => void;
  incoming?: string;
}

export function SongSheet({ song, saved, close, incoming }: SongProps) {
  const [note, setNote] = useState("");
  const [more, setMore] = useState(false);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [manual, setManual] = useState("");
  const canShare = useBrowserValue(() => typeof navigator.share === "function", false);
  const preferred = useDirection();
  const order = [preferred, ...core.filter(service => service !== preferred)];
  const received = incoming !== undefined;

  function universal() {
    return window.location.origin + "/" + shareFragment(song, received ? "" : note);
  }

  async function send(share: boolean, service?: Destination) {
    const url = service ? target(song, service).url : universal();
    setManual(""); setFeedback("");
    if (share) {
      try {
        await navigator.share({ title: [song.title, song.artist].filter(Boolean).join(" · "), url });
        setFeedback("Share sheet opened");
        recordShare(song);
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setFeedback((service ? names[service] : "Duet") + " link copied");
      recordShare(song);
    } catch {
      setManual(url);
      setFeedback("Select the link below and copy it.");
    }
  }

  function provider(service: Destination) {
    const dest = target(song, service);
    const label = (dest.search ? "Search " : "Open in ") + names[service];
    return (
      <li key={service} className="destination">
        <a href={dest.url} target="_blank" rel="noopener noreferrer" aria-label={label}>
          <Logo service={service} size={26} />
          <strong>{names[service]}</strong>
          {dest.search && <span className="tag">Search</span>}
          <Icon name={dest.search ? "Search" : "ArrowUpRight"} size={17} />
        </a>
        <button className="round" aria-label={"Copy " + names[service] + " link"} onClick={() => send(false, service)}>
          <Icon name="Copy" size={18} />
        </button>
        {canShare && <button className="round" aria-label={"Share " + names[service] + " link"} onClick={() => send(true, service)}>
          <Icon name="Share" size={18} />
        </button>}
      </li>
    );
  }

  return (
    <Sheet title={received ? "Shared with you" : "Share a song"} close={close}>
      <div className="song-summary">
        <Artwork song={song} />
        <div><h3>{song.title}</h3><p>{song.artist || names[song.source]}</p></div>
        <Save song={song} saved={saved} />
      </div>
      {incoming && <blockquote>{incoming}</blockquote>}
      {!received && (adding ?
        <label className="note">
          <span>Note for your Duet link <small>{note.length}/180</small></span>
          <textarea autoFocus rows={2} maxLength={180} value={note} placeholder="This made me think of you…"
            onChange={event => { setNote(event.target.value); setFeedback(""); setManual(""); }} />
          <small>Anyone with the link can read this note.</small>
        </label>
        : <button className="link-btn add-note" onClick={() => setAdding(true)}><Icon name="Plus" size={17} /> Add a note</button>
      )}
      {!received && <ShareButtons native={canShare} send={send} />}
      {!received && <Status message={feedback} manual={manual} />}
      <h3 className="listen">Listen on</h3>
      <ul>{order.map(provider)}{more && extra.map(provider)}</ul>
      <button aria-expanded={more} className="more-apps" onClick={() => setMore(!more)}>
        {more ? "Fewer apps" : "More music apps"} <Icon name="ChevronDown" size={17} />
      </button>
      {received && <><ShareButtons native={canShare} send={send} /><Status message={feedback} manual={manual} /></>}
    </Sheet>
  );
}

function ShareButtons({ native, send }: { native: boolean; send: (share: boolean) => void }) {
  return <div className="share-actions">
    <button className="primary" onClick={() => send(false)}><Icon name="Link2" /> Copy Duet link</button>
    {native && <button className="secondary" onClick={() => send(true)}><Icon name="Share" size={18} /> Share</button>}
  </div>;
}

function Status({ message, manual }: { message: string; manual: string }) {
  return <div role="status" className="feedback">
    {message}
    {manual && <input aria-label="Link to copy" readOnly value={manual} onFocus={e => e.target.select()} />}
  </div>;
}
