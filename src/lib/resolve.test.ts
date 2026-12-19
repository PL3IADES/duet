import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { GET as shortcut, POST as resolve } from "../app/api/resolve/route.ts";
import { GET as search } from "../app/api/search/route.ts";
import { resolveSong } from "./resolve.ts";

const spotify = "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT";
const apple = "https://music.apple.com/gb/album/name/123?i=456";
const youtube = "https://music.youtube.com/watch?v=dQw4w9WgXcQ";
const track = {
  wrapperType: "track", kind: "song", trackId: 456, trackName: "Dreams",
  artistName: "Fleetwood Mac", trackViewUrl: apple + "&uo=4", trackTimeMillis: 257000,
};
const itunes = () => Response.json({ results: [track] });

const keys = ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET", "YOUTUBE_API_KEY"];
const original = keys.map((key) => process.env[key]);
const originalFetch = globalThis.fetch;
const requests: { url: URL; options?: RequestInit }[] = [];
let replies: Response[];

beforeEach(() => {
  for (const key of keys) delete process.env[key];
  requests.length = 0;
  replies = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: new URL(String(url)), options });
    const reply = replies.shift();
    if (!reply) throw new Error("Unexpected provider request");
    return reply;
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  keys.forEach((key, i) => {
    const value = original[i];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
});

test("keyword search returns only distinct songs and preserves track IDs inside album URLs", async () => {
  replies.push(Response.json({ results: [
    null, { ...track, kind: "music-video" }, track, track,
    { ...track, trackId: 457, trackViewUrl: "https://example.org" },
  ] }));
  const response = await search(new Request("https://duet.test/api/search?q=%20Rock+%26+Roll%20"));
  assert.equal(response.status, 200);
  const { tracks } = await response.json();
  assert.equal(tracks.length, 2);
  assert.equal(tracks[0].url, apple);
  assert.equal(tracks[0].artist, track.artistName);
  assert.equal(tracks[1].url, "https://music.apple.com/us/song/457");
  assert.equal(requests[0].url.host, "itunes.apple.com");
  assert.equal(requests[0].url.searchParams.get("term"), "Rock & Roll");
  assert.equal(requests[0].options?.redirect, "error");
  assert.ok(requests[0].options?.signal instanceof AbortSignal);
});

test("bad queries never leave Duet and catalog errors are distinct from empty search results", async () => {
  const lookup = (query: string) => search(new Request("https://duet.test/api/search?" + query));
  for (const q of ["", "q=++", "q=%00", "q=a&q=b", "q=" + "x".repeat(201)]) {
    assert.equal((await lookup(q)).status, 400);
  }
  assert.equal(requests.length, 0);
  replies.push(Response.json({ results: [] }), new Response("private detail", { status: 429 }));
  assert.deepEqual(await (await lookup("q=test")).json(), { tracks: [] });
  const error = await lookup("q=test");
  assert.equal(error.status, 502);
  assert.doesNotMatch(await error.text(), /private detail/);
});

test("Spotify without keys uses oEmbed and never guesses a recording from a title alone", async () => {
  process.env.YOUTUBE_API_KEY = "test";
  replies.push(Response.json({ title: "Dreams", thumbnail_url: "https://i.scdn.co/image/abc" }));
  const response = await resolve(new Request("https://duet.test/api/resolve", {
    method: "POST", body: JSON.stringify({ url: spotify + "?si=private" }),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    source: "spotify", title: "Dreams", artist: "", artworkUrl: "https://i.scdn.co/image/abc",
    spotifyUrl: spotify, youtubeMusicUrl: "https://music.youtube.com/search?q=Dreams",
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.origin + requests[0].url.pathname, "https://open.spotify.com/oembed");
  assert.equal(requests[0].url.searchParams.get("url"), spotify);
});

test("token failure falls back to oEmbed and a target outage keeps the original usable", async () => {
  process.env.SPOTIFY_CLIENT_ID = "test";
  process.env.SPOTIFY_CLIENT_SECRET = "secret";
  replies.push(new Response("", { status: 401 }), Response.json({ title: "Dreams", author_name: "Fleetwood Mac" }),
    new Response("", { status: 503 }));
  const song = await resolveSong(spotify);
  assert.equal(song.spotifyUrl, spotify);
  assert.equal(song.appleMusicUrl, undefined);
  assert.deepEqual(requests.map((r) => r.url.hostname), [
    "accounts.spotify.com", "open.spotify.com", "itunes.apple.com",
  ]);
  assert.ok(requests.every((r) => r.options?.signal instanceof AbortSignal && r.options.redirect === "error"));
});

test("configured Spotify keeps full catalog matching and a plain-text Shortcut response", async () => {
  process.env.SPOTIFY_CLIENT_ID = "test";
  process.env.SPOTIFY_CLIENT_SECRET = "test";
  replies.push(
    Response.json({ access_token: "token", expires_in: 1 }),
    Response.json({
      name: "Dreams", artists: [{ name: "Fleetwood Mac" }], album: { name: "Rumours", images: [] },
      duration_ms: 257000, external_urls: { spotify },
    }),
    itunes(),
  );
  const response = await shortcut(new Request("https://duet.test/api/resolve?to=apple&url=" + spotify));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /text\/plain/);
  assert.equal(await response.text(), apple);
  assert.equal(requests[1].url.hostname, "api.spotify.com");
  assert.equal(requests[2].url.searchParams.get("term"), "Dreams Fleetwood Mac");
});

test("Shortcut keeps raw Apple song parameters and storefront, and reports missing destinations", async () => {
  replies.push(itunes(), itunes());
  const request = (to: string) => new Request("https://duet.test/api/resolve?to=" + to + "&url=" + apple + "&l=en");
  const response = await shortcut(request("youtube"));
  assert.equal(await response.text(), "https://music.youtube.com/search?q=Fleetwood%20Mac%20Dreams");
  assert.equal(requests[0].url.searchParams.get("id"), "456");
  assert.equal(requests[0].url.searchParams.get("country"), "gb");
  assert.equal((await shortcut(request("spotify"))).status, 404);
});

test("YouTube quota failure uses oEmbed then matches Apple", async () => {
  process.env.YOUTUBE_API_KEY = "test";
  replies.push(new Response("", { status: 403 }),
    Response.json({ title: "Dreams", author_name: "Fleetwood Mac - Topic" }), itunes());
  const song = await resolveSong(youtube);
  assert.equal(song.appleMusicUrl, apple);
  assert.equal(song.youtubeMusicUrl, youtube);
  assert.equal(song.spotifyUrl, undefined);
});

test("short links follow only Spotify short paths and recognize script redirects", async () => {
  const short = "https://spotify.link/123";
  replies.push(
    Response.redirect("https://spotify.link/456"), Response.redirect(spotify), Response.json({ title: "Dreams" }),
    new Response("<script>location='" + spotify + "'</script>"), Response.json({ title: "Dreams" }),
  );
  assert.equal((await resolveSong(short + "?tracking=abc")).spotifyUrl, spotify);
  assert.equal(requests[0].url.href, short);
  assert.equal(requests[0].options?.redirect, "manual");
  assert.equal(requests[1].options?.signal, requests[0].options?.signal);
  assert.equal((await resolveSong(short)).spotifyUrl, spotify);
});

test("short links cannot redirect the server to arbitrary hosts or loop indefinitely", async () => {
  const short = "https://spotify.link/123";
  replies.push(Response.redirect("https://example.org/track/1"), Response.redirect("https://spotify.link:9000/123"));
  for (let i = 0; i < 2; i++) await assert.rejects(resolveSong(short), { status: 400 });
  assert.equal(requests.length, 2);
  replies.push(Response.redirect(short), Response.redirect(short), Response.redirect(short));
  await assert.rejects(resolveSong(short), { status: 400 });
  assert.equal(requests.length, 5);
  assert.ok(requests.every((request) => request.url.href === short));
});

test("wrong Apple IDs are rejected and failed source lookups return a safe status", async () => {
  replies.push(
    Response.json({ results: [{ ...track, trackId: 999 }] }),
    new Response("private detail", { status: 502 }),
  );
  await assert.rejects(resolveSong(apple), { status: 404 });
  const response = await shortcut(new Request("https://duet.test/api/resolve?url=" + encodeURIComponent(apple)));
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /private detail/);
});
