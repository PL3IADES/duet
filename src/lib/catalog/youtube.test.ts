import { test } from "node:test";
import assert from "node:assert/strict";
import { describeVideo, parseDuration } from "./youtube.ts";

test("parses ISO 8601 video durations", () => {
  assert.equal(parseDuration("PT3M33S"), 213_000);
  assert.equal(parseDuration("PT1H2M3S"), 3_723_000);
  assert.equal(parseDuration("PT45S"), 45_000);
  assert.equal(parseDuration("P0D"), undefined);
  assert.equal(parseDuration(undefined), undefined);
});

test("uses Topic channel uploads as-is", () => {
  assert.deepEqual(describeVideo("Never Gonna Give You Up", "Rick Astley - Topic"), {
    title: "Never Gonna Give You Up",
    artist: "Rick Astley",
    official: true,
  });
});

test("splits 'Artist - Title (Official Video)' uploads", () => {
  assert.deepEqual(
    describeVideo("Rick Astley - Never Gonna Give You Up (Official Music Video)", "Rick Astley"),
    { title: "Never Gonna Give You Up", artist: "Rick Astley", official: false },
  );
  assert.deepEqual(describeVideo("Daft Punk – Get Lucky [Official Audio] | HD", "DaftPunkVEVO"), {
    title: "Get Lucky",
    artist: "Daft Punk",
    official: false,
  });
});

test("falls back to the channel name for the artist", () => {
  assert.deepEqual(describeVideo("Bad Guy (Lyrics)", "BillieEilishVEVO"), {
    title: "Bad Guy",
    artist: "BillieEilish",
    official: false,
  });
  // Keeps tags that are part of the song, like a feature credit.
  assert.equal(describeVideo("Song (feat. Someone)", "Artist").title, "Song (feat. Someone)");
});
