import { test } from "node:test";
import assert from "node:assert/strict";
import { findLink, parseLink, trailingUrlParam } from "./links.ts";

test("parses Spotify track links", () => {
  assert.deepEqual(parseLink("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc"), {
    service: "spotify",
    id: "4cOdK2wGLETKBW3PvgPWqT",
  });
  assert.equal(
    parseLink("https://open.spotify.com/intl-de/track/4cOdK2wGLETKBW3PvgPWqT")?.id,
    "4cOdK2wGLETKBW3PvgPWqT",
  );
});

test("parses Apple Music album-track and song links", () => {
  assert.deepEqual(
    parseLink("https://music.apple.com/us/album/never-gonna-give-you-up/1773292758?i=1773293184"),
    { service: "apple", id: "1773293184", country: "us" },
  );
  assert.equal(parseLink("https://music.apple.com/gb/song/some-song/1440857781")?.id, "1440857781");
});

test("parses YouTube Music and YouTube watch links", () => {
  assert.deepEqual(parseLink("https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=abc"), {
    service: "youtube",
    id: "dQw4w9WgXcQ",
  });
  assert.equal(parseLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.service, "youtube");
  assert.equal(parseLink("https://youtu.be/dQw4w9WgXcQ?t=42")?.id, "dQw4w9WgXcQ");
  assert.equal(parseLink("https://www.youtube.com/shorts/dQw4w9WgXcQ")?.id, "dQw4w9WgXcQ");
  assert.equal(parseLink("https://music.youtube.com/playlist?list=OLAK5uy_abc"), null);
  assert.equal(parseLink("https://www.youtube.com/watch?v=short"), null);
});

test("rejects other links", () => {
  assert.equal(parseLink("https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy"), null);
  assert.equal(parseLink("http://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"), null);
  assert.equal(parseLink("https://evil.example.com/track/123"), null);
  assert.equal(parseLink("not a url"), null);
});

test("finds a song link inside shared text", () => {
  assert.equal(
    findLink("Listen to this! https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=x via Spotify"),
    "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=x",
  );
  assert.equal(findLink("try https://spotify.link/AbC123 now"), "https://spotify.link/AbC123");
  assert.equal(
    findLink("song https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=x enjoy"),
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=x",
  );
  assert.equal(findLink("see https://example.com/track/1 instead"), null);
  assert.equal(findLink(""), null);
});

test("reads a raw, unencoded url= as the last parameter", () => {
  assert.equal(
    trailingUrlParam("?to=spotify&url=https://music.apple.com/us/album/x/1?i=2&l=en"),
    "https://music.apple.com/us/album/x/1?i=2&l=en",
  );
  assert.equal(
    trailingUrlParam("?url=https%3A%2F%2Fopen.spotify.com%2Ftrack%2Fabc&to=apple"),
    "https://open.spotify.com/track/abc",
  );
  assert.equal(trailingUrlParam("?to=spotify"), null);
  assert.equal(trailingUrlParam("?url="), null);
});

test("accepts storefront-free song links, old Apple shares and Spotify URIs", () => {
  assert.deepEqual(parseLink("https://music.apple.com/song/123"), {
    service: "apple", id: "123", country: "us",
  });
  assert.deepEqual(parseLink("https://itunes.apple.com/de/album/name/id123?i=456"), {
    service: "apple", id: "456", country: "de",
  });
  const uri = "spotify:track:4cOdK2wGLETKBW3PvgPWqT";
  assert.equal(findLink("A track (" + uri + ")."), uri);
  assert.equal(parseLink(uri)?.service, "spotify");
  assert.equal(findLink("Try (https://youtu.be/dQw4w9WgXcQ)."), "https://youtu.be/dQw4w9WgXcQ");
});

test("rejects misleading routes, credentials, ports and lookalike hosts", () => {
  for (const url of [
    "https://music.apple.com/us/artist/name/123?i=456",
    "https://music.apple.com/us/album/name/123",
    "https://music.apple.com.evil.example/us/song/123",
    "https://name@spotify.link/AbC123",
    "https://spotify.link:444/AbC123",
    "https://spotify.link/abc/extra",
    "https://open.spotify.com:8888/track/4cOdK2wGLETKBW3PvgPWqT",
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ" + "0".repeat(4100),
  ]) assert.equal(findLink(url), null, url);
});
