import { test } from "node:test";
import assert from "node:assert/strict";
import { core, direct, extra, findShare, readShare, sameSong, shareFragment, target } from "./sharing.ts";
import { pickByUrl, picks, type Song } from "./picks.ts";

const album: Song = {
  source: "apple", title: "Before & After", artist: "Søren + Quinn",
  appleMusicUrl: "https://music.apple.com/gb/album/name/300?i=456&uo=4",
  spotifyUrl: "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=personal",
  youtubeMusicUrl: "https://music.youtube.com/search?q=unconfirmed",
};

test("Duet links preserve the storefront and track IDs, including when pasted from a share sheet", () => {
  const note = "Café ☕\n#12? + 30% & you";
  const hash = shareFragment(album, note);
  assert.doesNotMatch(hash, /personal|unconfirmed|uo=|https/);
  const result = findShare("Listen to this! https://duet.example/" + hash);
  assert.equal(result?.note, note);
  assert.equal(result?.song.source, "apple");
  assert.equal(result?.song.title, album.title);
  assert.equal(result?.song.artist, album.artist);
  assert.equal(result?.song.appleMusicUrl, "https://music.apple.com/gb/song/456");
  assert.equal(result?.song.spotifyUrl, album.spotifyUrl?.split("?")[0]);
  assert.equal(result?.song.youtubeMusicUrl, undefined);
  assert.ok(result && sameSong(result.song, album));
});

test("every pick has three usable IDs and embeds its details even after the pick rotates off the shelf", () => {
  for (const pick of picks) {
    for (const service of core) {
      const url = direct(pick, service);
      assert.ok(url);
      const found = pickByUrl(url);
      assert.equal(found?.source, service);
      assert.equal(found?.sleeve, pick.sleeve);
      const hash = shareFragment({ ...pick, source: service });
      const fields = new URLSearchParams(hash.slice(6));
      for (const key of ["s", "a", "y", "t", "b"]) assert.ok(fields.get(key));
      assert.deepEqual(readShare(hash)?.song, found);
    }
  }
});

test("unmatched and additional platforms are search-only, with encoded titles and artist", () => {
  for (const service of [...extra, "youtube"] as const) {
    const link = target(album, service);
    assert.ok(link.search);
    assert.ok(link.url.includes("Before%20%26%20After%20S%C3%B8ren%20%2B%20Quinn"));
    assert.equal(new URL(link.url).protocol, "https:");
  }
  assert.equal(target(album, "spotify").search, false);
  assert.equal(target(album, "apple").search, false);
});

test("only known track routes survive tampering with a shared link", () => {
  for (const hash of ["#play?", "#play?s=not-a-track&t=x", "#play?a=123&c=//evil&t=song",
    "#play?y=https://example.com&t=song", "#play?s=abc&t="+"x".repeat(8192)]) {
    assert.equal(readShare(hash), null);
  }
  const tampered = readShare("#play?a=123&t=Hello&art=https://example.com/&n="+"x".repeat(230));
  assert.equal(tampered?.song.artworkUrl, undefined);
  assert.equal(tampered?.note.length, 180);
  const safe = target({ ...album, spotifyUrl: "https://example.com/" }, "spotify");
  assert.equal(new URL(safe.url).hostname, "open.spotify.com");
  assert.equal(safe.search, true);
});
