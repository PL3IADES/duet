import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLink } from "./links.ts";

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

test("rejects other links", () => {
  assert.equal(parseLink("https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy"), null);
  assert.equal(parseLink("http://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"), null);
  assert.equal(parseLink("https://evil.example.com/track/123"), null);
  assert.equal(parseLink("not a url"), null);
});
