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

test("parses YouTube Music and YouTube video links", () => {
  assert.deepEqual(parseLink("https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=abc"), {
    service: "youtube",
    id: "dQw4w9WgXcQ",
  });
  assert.equal(parseLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42")?.id, "dQw4w9WgXcQ");
  assert.equal(parseLink("https://m.youtube.com/watch?v=dQw4w9WgXcQ")?.id, "dQw4w9WgXcQ");
  assert.equal(parseLink("https://youtu.be/dQw4w9WgXcQ?si=xyz")?.id, "dQw4w9WgXcQ");
});

test("rejects other links", () => {
  assert.equal(parseLink("https://music.youtube.com/playlist?list=PL123"), null);
  assert.equal(parseLink("https://music.youtube.com/watch?v=tooshort"), null);
  assert.equal(parseLink("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ"), null);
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
    findLink("Check out this song https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share"),
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share",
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
