# Duet

**Share songs and keep playlists in sync between Spotify, Apple Music and YouTube Music.**

You use Spotify, they use Apple Music. Duet lets you send each other songs
that open in your own app, and (soon) build shared playlists that show up as
real playlists on both services and stay updated.

Duet is self-hosted: you run your own copy with your own Spotify and Apple
developer credentials. It's built for a couple or a small group of friends,
not as a public service.

## Status

Early. Here's what works and what's planned:

- [x] **Song sharing:** paste a Spotify, Apple Music or YouTube Music link
      and get the matching link on the other services, in any direction.
- [x] **Phone app:** add Duet to your home screen. On Android it appears in the
      share menu; on iPhone a Shortcut does the same. See [docs/phone-setup.md](docs/phone-setup.md).
- [ ] **Account linking:** sign in with Spotify (OAuth) and Apple Music (MusicKit JS).
- [ ] **Shared playlists:** a playlist stored in Duet and mirrored to both services.
- [ ] **Two-way sync:** songs added directly in Spotify or Apple Music flow back into Duet.
- [ ] **Song inbox:** send a song with a note; it lands in a shared "from them" playlist.

## How it works

```
         ┌──────────── Duet ──────────────────────┐
Spotify  │  Shared playlists stored in Duet's DB  │  Apple Music
user ──► │  (track = ISRC + title + artist)       │ ◄── user
         └───────────┬─────────────────┬──────────┘
                     ▼                 ▼
             Spotify Web API     Apple Music API
```

- Duet's database is the **source of truth**. Each service gets a mirrored playlist.
- Songs are matched across services by **ISRC** (a standard ID for each
  recording, which both APIs expose), with title + artist search as a fallback.
- Each service is a `MusicProvider` (see [`src/lib/providers/types.ts`](src/lib/providers/types.ts)),
  so adding another service (Tidal, Deezer) means writing one more provider.

### Known limitations

- **Apple Music's API can't remove or reorder tracks** in a playlist. When a
  song is removed in Duet, the Apple Music copy needs to be rebuilt or edited by hand.
- **Apple Music requires a paid Apple Developer Program membership** ($99/year)
  for whoever hosts Duet. People who only listen don't need one.
- **YouTube Music has no official API and no ISRCs.** Duet matches by
  title + artist via the YouTube Data API v3 (free key, `YOUTUBE_API_KEY`).
  Without a key, pasted YouTube links still resolve (keyless oEmbed) and
  songs from other services get a YouTube Music search link, not an exact
  track. Live/cover versions can occasionally win the match.
- **Spotify apps in development mode** only allow users you add to the app's
  allowlist. That's fine for self-hosting.

## Running it locally

Requires Node.js 22.18+ (tests use Node's built-in TypeScript support) and a
free [Spotify developer app](https://developer.spotify.com/dashboard). Song
sharing only uses the app's client ID and secret, with no Spotify sign-in.
Apple Music lookups use Apple's free iTunes Search API, so there's no Apple cost yet.
YouTube Music exact matches use a free YouTube Data API v3 key (`YOUTUBE_API_KEY`,
optional — see `.env.example`).

```bash
git clone <this repo>
cd duet
npm install
cp .env.example .env.local   # then add your Spotify client ID and secret
npm run dev
```

Open http://localhost:3000.

## Deploying

Duet runs anywhere Next.js does. The quickest option is [Vercel](https://vercel.com)'s
free plan: import your fork, add `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`
(and optionally `YOUTUBE_API_KEY` for exact YouTube Music matches)
as environment variables, and deploy. Then follow
[docs/phone-setup.md](docs/phone-setup.md) to put it on your phones.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Good
places to start are the unchecked items above and issues labeled
`good first issue`.

## License

[MIT](LICENSE)

Duet isn't affiliated with Spotify, Apple or YouTube.
