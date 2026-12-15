"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { availableServices, other, SERVICES, useBrowserValue, useDirection, type Service } from "../device";

export type InstallLinks = Partial<Record<Service, string>>;

export function ShortcutGuide({
  installLinks,
  youtubeEnabled = false,
}: {
  installLinks: InstallLinks;
  youtubeEnabled?: boolean;
}) {
  const services = availableServices(youtubeEnabled);
  const direction = useDirection(youtubeEnabled);
  const [choice, setChoice] = useState<Service | null>(null);
  // Default to this phone's saved direction: an Apple Music listener
  // converting to Spotify gets "Send as Spotify link".
  const to = choice ?? direction.to;
  // The app this phone shares songs from.
  const sourceApp = direction.from !== to ? direction.from : other(to);
  const target = SERVICES[to];
  const shortcutName = `Send as ${target.name} link`;

  const origin = useBrowserValue(() => window.location.origin, "https://your-duet.vercel.app");
  const isIphone = useBrowserValue(
    () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)),
    true,
  );
  const endpoint = `${origin}/api/resolve?to=${to}&url=`;
  const installLink = installLinks[to];

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-8 px-6 py-12">
      <Link href="/" className="text-sm text-neutral-500 hover:text-foreground">
        ← Duet
      </Link>

      <header className="flex flex-col gap-3">
        <ShareSheetPreview name={shortcutName} />
        <h1 className="text-3xl font-semibold tracking-tight">Send songs from the share sheet</h1>
        <p className="text-neutral-500">
          Set up a Shortcut once. After that, on any song tap{" "}
          <strong className="font-medium text-foreground">Share → {shortcutName}</strong> and pick who
          to send it to. No copying, no pasting.
        </p>
      </header>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Send links as</span>
        <div
          role="radiogroup"
          aria-label="Send links as"
          className={`grid ${services.length > 2 ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-neutral-900`}
        >
          {services.map((s) => (
            <button
              key={s}
              role="radio"
              aria-checked={to === s}
              onClick={() => setChoice(s)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                to === s
                  ? "bg-background shadow-sm"
                  : "text-neutral-500 hover:text-foreground"
              }`}
            >
              {SERVICES[s].name}
            </button>
          ))}
        </div>
        <p className="text-sm text-neutral-500">
          Pick the service the <em>other</em> person uses.
        </p>
      </div>

      {!isIphone && (
        <Callout>
          Open this page on the iPhone you&apos;re setting up, so you can copy each piece straight
          into Shortcuts:
          <CopyField value={`${origin}/iphone`} />
        </Callout>
      )}

      {installLink && (
        <section className="flex flex-col gap-3 rounded-2xl bg-foreground p-5 text-background">
          <h2 className="text-lg font-semibold">Quickest: add the ready-made Shortcut</h2>
          <p className="text-sm opacity-80">
            One tap opens it in Shortcuts. Tap <strong>Add Shortcut</strong> and you&apos;re done.
          </p>
          <a
            href={installLink}
            className="rounded-xl bg-background px-4 py-3 text-center font-medium text-foreground"
          >
            Add “{shortcutName}”
          </a>
        </section>
      )}

      <section className="flex flex-col gap-5">
        <h2 className="text-xl font-semibold tracking-tight">
          {installLink ? "Or build it yourself" : "Build it"}{" "}
          <span className="font-normal text-neutral-500">· about 2 minutes</span>
        </h2>

        <Step n={1} title="Create the Shortcut">
          <p>
            Open the <strong>Shortcuts</strong> app and tap <strong>+</strong>. Tap the name at the
            top and call it:
          </p>
          <CopyField value={shortcutName} />
        </Step>

        <Step n={2} title="Put it in the share sheet">
          <p>
            Tap <strong>ⓘ</strong> at the bottom and turn on <strong>Show in Share Sheet</strong>.
            Back in the editor, a block appears at the top. Set it to:
          </p>
          <Action tone="slate" icon="share">
            Receive <Token>URLs</Token> from <Token>Share Sheet</Token>
            <Sub>
              If there&apos;s no input: <Token>Get Clipboard</Token>
            </Sub>
          </Action>
        </Step>

        <Step n={3} title="Ask Duet for the link">
          <p>
            Search for and add <strong>Get Contents of URL</strong>. Paste this into its URL field:
          </p>
          <CopyField value={endpoint} />
          <p>
            Then tap right after <code className="text-xs">url=</code> and pick{" "}
            <Token>Shortcut Input</Token> from the bar above the keyboard.
          </p>
          <Action tone="blue" icon="globe">
            Get contents of{" "}
            <span className="whitespace-nowrap font-mono text-xs">
              …/api/resolve?to={to}&url=
            </span>
            <Token>Shortcut Input</Token>
          </Action>
        </Step>

        <Step n={4} title="Share it, or say what went wrong">
          <p>
            Add <strong>If</strong>. Set it to <Token>Contents of URL</Token>{" "}
            <strong>contains</strong>:
          </p>
          <CopyField value={target.host} />
          <p>
            Drag <strong>Share</strong> inside the If, and <strong>Show Alert</strong> under
            Otherwise. Set both to <Token>Contents of URL</Token>.
          </p>
          <div className="flex flex-col gap-2">
            <Action tone="orange" icon="branch">
              If <Token>Contents of URL</Token> contains{" "}
              <span className="font-mono text-xs">{target.host}</span>
            </Action>
            <Action tone="indigo" icon="share" indent>
              Share <Token>Contents of URL</Token>
            </Action>
            <Action tone="orange" icon="branch">
              Otherwise
            </Action>
            <Action tone="red" icon="alert" indent>
              Show alert <Token>Contents of URL</Token>
            </Action>
            <Action tone="orange" icon="branch">
              End If
            </Action>
          </div>
          <p className="text-neutral-500">
            The alert shows Duet&apos;s message, like “Couldn&apos;t find this song on{" "}
            {target.name}”, instead of sending a broken link.
          </p>
        </Step>

        <Step n={5} title="Try it" last>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            <li>
              In {SERVICES[sourceApp].name}, tap <strong>⋯</strong> on any song →{" "}
              <strong>Share</strong>.
            </li>
            <li>
              Scroll to <strong>{shortcutName}</strong> and tap it.
            </li>
            <li>Pick Messages and your person. Done.</li>
          </ol>
          <p className="text-neutral-500">
            Tip: in the share sheet, <strong>Edit Actions</strong> lets you move it to the top.
          </p>
        </Step>
      </section>

      <section className="flex flex-col gap-2 rounded-2xl border border-neutral-200 p-5 text-sm dark:border-neutral-800">
        <h2 className="font-semibold">Save the next person the setup</h2>
        <p className="text-neutral-500">
          Once it works, long-press the Shortcut → <strong>Share</strong> →{" "}
          <strong>Copy iCloud Link</strong>, and send it to whoever runs this Duet. Set it as{" "}
          <code className="text-xs">SHORTCUT_LINK_{to.toUpperCase()}</code> and this page gets a
          one-tap <strong>Add Shortcut</strong> button.
        </p>
      </section>
    </main>
  );
}

/* ---------- pieces ---------- */

function Step({ n, title, last, children }: { n: number; title: string; last?: boolean; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[2rem_1fr] gap-x-3">
      <div className="flex flex-col items-center">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-background">
          {n}
        </span>
        {!last && <span className="mt-2 w-px flex-1 bg-neutral-200 dark:bg-neutral-800" />}
      </div>
      <div className="flex flex-col gap-3 pb-2 text-[15px] leading-relaxed">
        <h3 className="pt-1 font-semibold">{title}</h3>
        {children}
      </div>
    </div>
  );
}

const TONES = {
  slate: "bg-neutral-500",
  blue: "bg-sky-500",
  orange: "bg-amber-500",
  indigo: "bg-indigo-500",
  red: "bg-rose-500",
} as const;

/** A block styled after a Shortcuts editor action. */
function Action({
  tone,
  icon,
  indent,
  children,
}: {
  tone: keyof typeof TONES;
  icon: keyof typeof ICONS;
  indent?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl bg-neutral-100 p-3 text-sm dark:bg-neutral-900 ${indent ? "ml-6" : ""}`}
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${TONES[tone]}`}>
        {ICONS[icon]}
      </span>
      <div className="min-w-0 flex-1 pt-1 leading-6">{children}</div>
    </div>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return <div className="mt-1 text-neutral-500">{children}</div>;
}

/** A variable chip, like the blue tokens in Shortcuts. */
function Token({ children }: { children: ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex items-center rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[13px] font-medium leading-none text-sky-700 dark:text-sky-300">
      {children}
    </span>
  );
}

function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border border-neutral-300 dark:border-neutral-700">
      <code className="min-w-0 flex-1 break-all px-3 py-2.5 text-[13px] leading-5">{value}</code>
      <button
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="shrink-0 border-l border-neutral-300 px-4 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      {children}
    </div>
  );
}

/** A mini share-sheet row showing where the Shortcut will appear. */
function ShareSheetPreview({ name }: { name: string }) {
  return (
    <div aria-hidden className="mb-2 flex flex-col gap-1.5 rounded-2xl bg-neutral-100 p-2 dark:bg-neutral-900">
      <div className="rounded-xl bg-background px-3 py-2.5 text-sm text-neutral-400">Copy</div>
      <div className="flex items-center justify-between rounded-xl bg-background px-3 py-2.5 text-sm font-medium ring-2 ring-sky-500">
        {name}
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-emerald-400 to-rose-400 text-white">
          {ICONS.share}
        </span>
      </div>
      <div className="rounded-xl bg-background px-3 py-2.5 text-sm text-neutral-400">Add to Playlist</div>
    </div>
  );
}

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);

const ICONS = {
  share: svg(
    <>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </>,
  ),
  globe: svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>,
  ),
  branch: svg(
    <>
      <circle cx="6" cy="6" r="2" />
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="8" r="2" />
      <path d="M6 8v8M18 10c0 4-6 3-11.5 6" />
    </>,
  ),
  alert: svg(
    <>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    </>,
  ),
} as const;
