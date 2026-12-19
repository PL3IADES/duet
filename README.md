# Duet

Share a song without asking which music app someone uses.

Search by song or artist, paste a Spotify, Apple Music or YouTube link, or choose a Duet pick. Add an optional note and tap **Copy Duet link**. The recipient opens the link, chooses a service, and can save the song or send it on. You can also open, copy or share a single service’s link.

## Run locally

Use Node.js 22.18 or newer. Node 24 matches CI.

```bash
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The ten Duet picks work without provider credentials. Try one, add a note, copy its Duet link, and open it in a second browser. Use the music app selector to put your preferred service first.

**To share across phones**, deploy the Next.js project on a stable HTTPS domain that both listeners can reach. A localhost link only works on the computer serving it. Use the live site to generate links that will keep working after a preview deployment expires. Clipboard access, installation, and native sharing depend on browser support and a secure context.

## Music apps

| App | Paste a track | Listen from a Duet link |
| --- | --- | --- |
| Spotify | Full links, track URIs and supported spotify.link redirects | Direct link for the source or a catalog match, otherwise search |
| Apple Music | Song links and album links with a track ID | Direct link for the source or a catalog match, otherwise search |
| YouTube Music | Music, YouTube watch and youtu.be links | Direct link for the source or a video match, otherwise search |
| TIDAL, Deezer, SoundCloud, Amazon Music | Use title and artist search in Duet | Opens that service’s search under **More music apps** |

Every search destination is labeled **Search**. Catalog matching compares normalized titles, artists and duration when available. Live versions and covers can still be mistaken for each other. Verify a result by opening its row. The app shares references to music and never downloads audio.

The Duet picks are an editorial selection with original illustrations. They are the same for everyone. **Saved** and the last 50 songs copied or shared in **History** belong to this browser. Both are local to your device. History records a share action, without confirming a recipient got the song. In browsers that block storage, changes may last only for the current tab.

## Hosting and optional credentials

Deploy from the repository root on a Next.js host such as Vercel. Keep the existing deployment’s server environment variables. For local development, copy `.env.example` to `.env.local` and fill in only the values you use. Never commit secrets.

| Setting | Purpose |
| --- | --- |
| `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` | Full Spotify metadata and finding Spotify matches. Configure a [Spotify developer app](https://developer.spotify.com/dashboard). Without these values, pasted tracks can use oEmbed, which may lack the artist. |
| `YOUTUBE_API_KEY` | YouTube Data API v3 search and video metadata. Without a key, pasted videos use oEmbed and other tracks get YouTube Music search links when needed. |
| `SHORTCUT_LINK_SPOTIFY`, `SHORTCUT_LINK_APPLE`, `SHORTCUT_LINK_YOUTUBE` | Optional iCloud links to ready-made shortcuts on the iPhone setup page. |

Song search uses the [Apple iTunes Search API](https://performance-partners.apple.com/search-api) without an Apple developer key. This app is intended for a small self-hosted group. Provider quotas apply. If exposing it publicly, configure rate limiting at the host.

## Phone setup

See [phone setup](docs/phone-setup.md) for the Android share target and iPhone Shortcuts. The in-app guide at `/iphone` fills in your deployed host and the selected destination.

## Links and privacy

A Duet link stores the matched track IDs, title, artist and optional note after `#play?`. The browser reads this fragment locally on a normal visit. **Anyone with the link can read or change its contents.** Avoid sensitive notes. Sharing through another app or an Android share target can pass the entire URL in a query string. Notes are omitted from saved songs, share history and the recipient’s re-share action. A recipient needs no account or fresh catalog lookup. Opening album art or an external music app can make a request to that provider.

## API and checks

- `GET /api/search?q=...` returns up to ten Apple Music song results in `tracks`.
- `POST /api/resolve` accepts a JSON body with a song `url` and returns metadata and available music links.
- `GET /api/resolve?to=apple&url=...` remains the plain-text Shortcut endpoint. Destinations are `spotify`, `apple` and `youtube`. See [phone setup](docs/phone-setup.md) for URL encoding and default behavior.
- `/?url=...` and the installed share target accept incoming songs.

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The Node tests mock provider responses. To check a deployment, open one track from each service, test a missing match, open a Duet link on a second device and check the native share sheet. Confirm that the original service link still opens if another provider fails.

## Roadmap

Account linking, playlist mirroring, two-way synchronization and a shared inbox remain future work. The provider interfaces live in [src/lib/providers](src/lib/providers/types.ts).

## Credits

[MIT](LICENSE). DM Sans and Lucide notices are bundled in [public/art](public/art). Duet is independent of the music services it links to. See [contributing](CONTRIBUTING.md) to help.
