import { test } from "node:test";
import assert from "node:assert/strict";
import { bestMatch, normalize, similarity } from "./match.ts";

test("normalize strips remaster and feature tags", () => {
  assert.equal(normalize("Here Comes the Sun - Remastered 2009"), "here comes the sun");
  assert.equal(normalize("Señorita (feat. Someone)"), "senorita");
  assert.equal(normalize("Simon & Garfunkel"), "simon and garfunkel");
});

test("same song scores higher than a different song", () => {
  const target = { title: "Dreams", artist: "Fleetwood Mac", durationMs: 257800 };
  const same = { title: "Dreams (2004 Remaster)", artist: "Fleetwood Mac", durationMs: 257000 };
  const cover = { title: "Dreams", artist: "The Cranberries", durationMs: 271000 };
  assert.ok(similarity(target, same) > 0.9);
  assert.equal(similarity(target, cover), 0);
});

test("bestMatch picks the closest duration and rejects weak matches", () => {
  const target = { title: "Hey Jude", artist: "The Beatles", durationMs: 431000 };
  const picked = bestMatch(target, [
    { id: "live", title: "Hey Jude - Live", artist: "The Beatles", durationMs: 480000 },
    { id: "studio", title: "Hey Jude", artist: "The Beatles", durationMs: 431300 },
  ]);
  assert.equal(picked?.id, "studio");
  assert.equal(bestMatch(target, [{ title: "Yesterday", artist: "The Beatles" }]), null);
});
