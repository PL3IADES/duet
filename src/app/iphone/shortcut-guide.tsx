"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, Logo } from "../icons";
import { other, SERVICES, useBrowserValue, useDirection, type Service } from "../device";

export type InstallLinks = Partial<Record<Service, string>>;

const destinations = ["spotify", "apple", "youtube"] as const;

export function ShortcutGuide({ installLinks }: { installLinks: InstallLinks }) {
  const from = useDirection();
  const [choice, setChoice] = useState<Service | null>(null);
  const requested = useBrowserValue(() => {
    const value = new URLSearchParams(window.location.search).get("to");
    return destinations.find((service) => service === value);
  }, undefined);
  const to = choice ?? requested ?? other(from);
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
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-5 pb-16 sm:px-8 sm:pt-8">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:underline">
        <Icon name="ArrowLeft" size={18} /> Back to Duet
      </Link>

      <div className="mt-5 grid items-start gap-9 lg:mt-9 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div className="min-w-0 space-y-6">
          <header className="space-y-3">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">iPhone shortcuts</h1>
            <p className="leading-relaxed text-neutral-600 dark:text-neutral-300">
              Share a song from your music app and send a link that opens in your friend’s app.
            </p>
          </header>
          <fieldset className="min-w-0">
            <legend className="mb-3 font-semibold">Which app does your friend use?</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {destinations.map((service) => (
                <label key={service} className="flex cursor-pointer">
                  <input
                    type="radio"
                    name="destination"
                    value={service}
                    checked={to === service}
                    onChange={() => setChoice(service)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-20 flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-foreground/15 px-1 py-2 text-center text-sm leading-tight font-semibold hover:border-foreground peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                    <Logo service={service} />
                    {SERVICES[service].name}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="rounded-3xl bg-[#ffc9c6] p-5 text-black">
            <p className="mb-3 text-sm font-medium">Look for this action when you tap Share</p>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold" aria-live="polite">
              {shortcutName}
              <span className="shrink-0"><Icon name="Share" /></span>
            </div>
            {to === "youtube" && (
              <p className="mt-3 text-sm">If Duet returns a search link, your friend can pick the track in YouTube Music.</p>
            )}
          </div>

          {!isIphone && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Open this guide on your iPhone</p>
              <CopyField key={to} label="guide link" value={`${origin}/iphone?to=${to}`} />
            </div>
          )}
          {installLink && (
            <a href={installLink} className="block rounded-full bg-foreground px-5 py-3 text-center font-semibold text-background hover:opacity-80">
              Add {target.name} shortcut
            </a>
          )}
        </div>

        <section className="min-w-0">
          <h2 className="mb-6 text-2xl font-bold tracking-tight">
            {installLink ? "Or build it yourself" : "Set up your shortcut"}
          </h2>
          <ol className="space-y-7">
            <Step n={1} title="Name your shortcut">
              <p>Open <strong>Shortcuts</strong>, tap <strong>+</strong> and rename the new shortcut.</p>
              <CopyField key={to} label="shortcut name" value={shortcutName} />
            </Step>
            <Step n={2} title="Add it to the share sheet">
              <p>
                In <strong>Details</strong>, turn on <strong>Show in Share Sheet</strong>. In the editor,
                set the input to <strong>URLs</strong> from <strong>Share Sheet</strong>.
              </p>
              <p>
                To run it with a copied link too, set <strong>If there’s no input</strong> to <strong>Get Clipboard</strong>.
              </p>
            </Step>
            <Step n={3} title="Connect to Duet">
              <p>Add <strong>Get Contents of URL</strong> and paste this in the URL field.</p>
              <CopyField key={to} label="Duet URL" value={endpoint} />
              <p>Tap right after <code>url=</code> and insert the <strong>Shortcut Input</strong> variable.</p>
            </Step>
            <Step n={4} title="Check the link before sharing">
              <p>Add <strong>If</strong>. Choose <strong>Contents of URL</strong> and <strong>contains</strong>, then paste this domain.</p>
              <CopyField key={to} label="music app domain" value={target.host} />
              <p>
                Add <strong>Share</strong> inside the If block and <strong>Show Alert</strong> under Otherwise.
                Give both actions the <strong>Contents of URL</strong> variable.
              </p>
              <div className="space-y-1 border-l-2 border-[#ffc9c6] pl-3 text-sm">
                <div><strong>If</strong> Contents of URL contains {target.host}</div>
                <div className="pl-4"><strong>Share</strong> Contents of URL</div>
                <div><strong>Otherwise</strong></div>
                <div className="pl-4"><strong>Show Alert</strong> Contents of URL</div>
                <div><strong>End If</strong></div>
              </div>
            </Step>
            <Step n={5} title="Try it with a song">
              <p>
                In {SERVICES[from === to ? other(to) : from].name}, tap <strong>Share</strong> on a song, choose <strong>{shortcutName}</strong> and pick a recipient.
              </p>
              <p>Use <strong>Edit Actions</strong> in the share sheet to move the shortcut to the top.</p>
            </Step>
          </ol>

          <details className="mt-8 border-t border-foreground/15 pt-3 text-sm leading-relaxed">
            <summary className="cursor-pointer py-3 font-semibold">Share your finished shortcut</summary>
            <p>
              Open the shortcut in the editor and choose <strong>Share → Copy iCloud Link</strong>.
              Send the link to a friend. If you host Duet, set <code className="break-all">SHORTCUT_LINK_{to.toUpperCase()}</code> to
              that link and redeploy to add an install button here.
            </p>
          </details>
        </section>
      </div>
    </main>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
      <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-[#ffc9c6] text-sm font-bold text-black">{n}</span>
      <div className="space-y-2.5 text-[15px] leading-relaxed text-neutral-700 dark:text-neutral-300">
        <h3 className="text-lg leading-8 font-bold tracking-tight text-foreground">{title}</h3>
        {children}
      </div>
    </li>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");

  useEffect(() => {
    if (status !== "copied") return;
    const timer = window.setTimeout(() => setStatus("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return (
    <div className="text-foreground">
      <div className="flex items-center gap-2 rounded-xl border border-foreground/15 bg-white py-1 pr-1 pl-3 dark:bg-neutral-900">
        <code className="min-w-0 flex-1 text-[13px] leading-5 break-all select-all">{value}</code>
        <button
          type="button"
          onClick={copy}
          aria-label={`Copy ${label}`}
          className="min-h-11 min-w-20 shrink-0 cursor-pointer rounded-lg bg-foreground px-3 text-sm font-semibold text-background hover:opacity-80"
        >
          {status === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <p role="status" className="text-sm">
        {status === "copied" && <span className="sr-only">Copied {label}</span>}
        {status === "manual" && "Select the text above and copy it manually."}
      </p>
    </div>
  );
}
