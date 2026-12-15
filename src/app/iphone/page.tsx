import type { Metadata } from "next";
import { youtubeConfigured } from "@/lib/catalog/youtube";
import { ShortcutGuide, type InstallLinks } from "./shortcut-guide";

export const metadata: Metadata = {
  title: "iPhone Shortcut · Duet",
  description: "Send songs from Spotify, Apple Music or YouTube Music's share sheet in one tap.",
};

/** Only accept real iCloud Shortcut links from configuration. */
function icloudShortcut(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v && /^https:\/\/www\.icloud\.com\/shortcuts\/[A-Za-z0-9]+\/?$/.test(v) ? v : undefined;
}

export default function IphonePage() {
  // Optional one-tap install: share the finished Shortcut via iCloud and set these.
  const installLinks: InstallLinks = {
    spotify: icloudShortcut(process.env.SHORTCUT_LINK_SPOTIFY),
    apple: icloudShortcut(process.env.SHORTCUT_LINK_APPLE),
    youtube: icloudShortcut(process.env.SHORTCUT_LINK_YOUTUBE),
  };
  return <ShortcutGuide installLinks={installLinks} youtubeEnabled={youtubeConfigured()} />;
}
