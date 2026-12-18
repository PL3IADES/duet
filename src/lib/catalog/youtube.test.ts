import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getYouTubeTrack,
  parseDurationMs,
  parseYouTubeTitle,
  searchYouTube,
  youtubeMusicSearchUrl,
  YouTubeNotConfiguredError,
} from "./youtube.ts";

test("parses Topic-channel uploads as bare title + artist", () => {
  assert.deepEqual(parseYouTubeTitle("Never Gonna Give You Up", "Rick Astley - Topic"), {
    title: "Never Gonna Give You Up",
    artist: "Rick Astley",
  });
});

test("parses official-video titles and strips suffixes", () => {
  assert.deepEqual(
    parseYouTubeTitle("Rick Astley - Never Gonna Give You Up (Official Video)", "Rick Astley"),
    { title: "Never Gonna Give You Up", artist: "Rick Astley" },
  );
  assert.deepEqual(parseYouTubeTitle("Dreams [Official Audio] | Fleetwood Mac", "Fleetwood Mac"), {
    title: "Dreams",
    artist: "Fleetwood Mac",
  });
});

test("parses ISO durations", () => {
  assert.equal(parseDurationMs("PT3M33S"), 213_000);
  assert.equal(parseDurationMs("PT1H2M3S"), 3_723_000);
  assert.equal(parseDurationMs("P1D"), undefined);
});

test("search fallback URL encodes artist and title", () => {
  assert.equal(
    youtubeMusicSearchUrl("Never Gonna Give You Up", "Rick Astley"),
    "https://music.youtube.com/search?q=Rick%20Astley%20Never%20Gonna%20Give%20You%20Up",
  );
});

test("search without an API key throws a clear not-configured error", async () => {
  delete process.env.YOUTUBE_API_KEY;
  await assert.rejects(searchYouTube("Dreams", "Fleetwood Mac"), YouTubeNotConfiguredError);
});

test("getYouTubeTrack falls back to oEmbed without a key", async () => {
  delete process.env.YOUTUBE_API_KEY;
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    assert.match(String(input), /youtube\.com\/oembed/);
    return Response.json({
      title: "Never Gonna Give You Up",
      author_name: "Rick Astley - Topic",
      thumbnail_url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    });
  };
  try {
    assert.deepEqual(await getYouTubeTrack("dQw4w9WgXcQ"), {
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      artworkUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      url: "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
    });
  } finally {
    globalThis.fetch = original;
  }
});

test("search with a key returns parsed tracks in search order", async () => {
  process.env.YOUTUBE_API_KEY = "test-key";
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("/search?")) {
      assert.match(url, /videoCategoryId=10/);
      return Response.json({ items: [{ id: { videoId: "aaaaaaaaaaa" } }, { id: { videoId: "bbbbbbbbbbb" } }] });
    }
    // videos.list returns them reversed; order must be restored.
    return Response.json({
      items: [
        {
          id: "bbbbbbbbbbb",
          snippet: { title: "Dreams (Live)", channelTitle: "Fleetwood Mac" },
          contentDetails: { duration: "PT5M0S" },
        },
        {
          id: "aaaaaaaaaaa",
          snippet: { title: "Dreams", channelTitle: "Fleetwood Mac - Topic" },
          contentDetails: { duration: "PT4M17S" },
        },
      ],
    });
  };
  try {
    const results = await searchYouTube("Dreams", "Fleetwood Mac");
    assert.deepEqual(
      results.map((r) => [r.title, r.artist, r.durationMs, r.url]),
      [
        ["Dreams", "Fleetwood Mac", 257_000, "https://music.youtube.com/watch?v=aaaaaaaaaaa"],
        ["Dreams (Live)", "Fleetwood Mac", 300_000, "https://music.youtube.com/watch?v=bbbbbbbbbbb"],
      ],
    );
  } finally {
    globalThis.fetch = original;
    delete process.env.YOUTUBE_API_KEY;
  }
});
