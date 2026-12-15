# Using Duet on your phone

Replace `https://YOUR-DUET.vercel.app` with your Duet address.

## 1. Add Duet to your home screen

- **iPhone (Safari):** open your Duet address → **Share** → **Add to Home Screen**.
- **Android (Chrome):** open your Duet address → **⋮** → **Add to Home screen** (or **Install app**).

Duet then opens full screen with its own icon. Each phone remembers its own
direction (for example Spotify → Apple Music, or YouTube Music → Spotify if
your Duet has YouTube Music set up).

The quickest everyday flow: in your music app tap **Share → Copy Link**, open
Duet, and tap **Paste**. Duet replaces whatever was in the box with the
copied link and converts it straight away.

## 2. Android: share straight from your music app

Once Duet is installed (step 1), it appears in Android's share menu:

1. In Spotify, tap **⋯** on a song → **Share** → **More** → **Duet**.
   YouTube Music works the same way: **⋮** → **Share** → **Duet**.
2. Duet opens with the song already converted. Tap **Share…** to send it.

## 3. iPhone: a Shortcut in the share sheet

iPhones don't let websites appear in the share menu, so an Apple Shortcut
does the job. It takes about two minutes to build.

**Easiest:** open `https://YOUR-DUET.vercel.app/iphone` on the iPhone. It walks
through each step with copy buttons for everything you need to type, and
fills in your Duet address automatically.

**One-tap install for others:** once the Shortcut works, long-press it →
**Share** → **Copy iCloud Link**. Set that link as `SHORTCUT_LINK_SPOTIFY`
(or `SHORTCUT_LINK_APPLE` / `SHORTCUT_LINK_YOUTUBE` for the other Shortcuts) in your hosting
environment variables and redeploy. The `/iphone` page then shows an
**Add Shortcut** button.

The steps below are the same as on that page.

### "Send as Spotify link" (for Apple Music listeners)

1. Open **Shortcuts** → **+** to make a new Shortcut. Name it **Send as Spotify link**.
2. Tap the **ⓘ** (details) button → turn on **Show in Share Sheet**.
3. At the top, set it to **Receive URLs** from **Share Sheet**.
   Under "If there's no input", choose **Get Clipboard**.
4. Add **Get Contents of URL** and type this URL, inserting the
   **Shortcut Input** variable at the end (it doesn't need encoding):
   ```
   https://YOUR-DUET.vercel.app/api/resolve?to=spotify&url=[Shortcut Input]
   ```
5. Add **If** → *Contents of URL* **contains** `open.spotify.com`:
   - inside **If**: add **Share** → *Contents of URL*
   - inside **Otherwise**: add **Show Alert** → *Contents of URL* (Duet's error message)

To use it, in Apple Music tap **⋯** → **Share** → **Send as Spotify link**,
then pick Messages or whoever you're sending to.

### Other versions

- **Send as Apple Music link** (for Spotify listeners on iPhone): same steps,
  with `to=apple` in the URL and `music.apple.com` in the **If** check.
- **Send as YouTube Music link** (needs `YOUTUBE_API_KEY`): same steps, with
  `to=youtube` in the URL and `music.youtube.com` in the **If** check.
- **Open in Duet** (to see the song first): add **URL Encode** on
  **Shortcut Input**, then **URL** →
  `https://YOUR-DUET.vercel.app/?url=[URL Encoded Text]`, then **Open URLs**.

## For script writers

`GET /api/resolve?to=spotify|apple|youtube&url=<song link>` responds with just the
converted link as plain text, or an error sentence with a 4xx/5xx status.
When `url` is the last parameter it doesn't need to be URL-encoded.
Leave out `to` to convert Spotify links to Apple Music, and Apple Music or
YouTube Music links to Spotify.
