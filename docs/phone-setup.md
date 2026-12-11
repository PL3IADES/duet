# Using Duet on your phone

Replace `https://YOUR-DUET.vercel.app` with your Duet address.

## 1. Add Duet to your home screen

- **iPhone (Safari):** open your Duet address → **Share** → **Add to Home Screen**.
- **Android (Chrome):** open your Duet address → **⋮** → **Add to Home screen** (or **Install app**).

Duet then opens full screen with its own icon. Each phone remembers its own
direction (Spotify → Apple Music or the reverse).

The quickest everyday flow: in your music app tap **Share → Copy Link**, open
Duet, and tap **Paste**. Duet replaces whatever was in the box with the
copied link and converts it straight away.

## 2. Android: share straight from Spotify or Apple Music

Once Duet is installed (step 1), it appears in Android's share menu:

1. In Spotify, tap **⋯** on a song → **Share** → **More** → **Duet**.
2. Duet opens with the song already converted. Tap **Share…** to send it.

## 3. iPhone: a Shortcut in the share sheet

iPhones don't let websites appear in the share menu, so an Apple Shortcut
does the job. It takes about two minutes to build.

### "Send as Spotify link" (for Apple Music listeners)

1. Open **Shortcuts** → **+** to make a new Shortcut. Name it **Send as Spotify link**.
2. Tap the **ⓘ** (details) button → turn on **Show in Share Sheet**.
3. At the top, set it to **Receive URLs and Text** from **Share Sheet**.
   Under "If there's no input", choose **Get Clipboard**.
4. Add **URL Encode** and set it to encode **Shortcut Input**.
5. Add **Get Contents of URL** and type this URL, inserting the
   **URL Encoded Text** variable at the end:
   ```
   https://YOUR-DUET.vercel.app/api/resolve?to=spotify&url=[URL Encoded Text]
   ```
6. Add **If** → *Contents of URL* **contains** `open.spotify.com`:
   - inside **If**: add **Share** → *Contents of URL*
   - inside **Otherwise**: add **Show Alert** → *Contents of URL* (Duet's error message)

To use it, in Apple Music tap **⋯** → **Share** → **Send as Spotify link**,
then pick Messages or whoever you're sending to.

### Other versions

- **Send as Apple Music link** (for Spotify listeners on iPhone): same steps,
  with `to=apple` in the URL and `music.apple.com` in the **If** check.
- **Open in Duet** (to see the song first): after **URL Encode**, add **URL** →
  `https://YOUR-DUET.vercel.app/?url=[URL Encoded Text]`, then **Open URLs**.

## For script writers

`GET /api/resolve?url=<song link>&to=spotify|apple` responds with just the
converted link as plain text, or an error sentence with a 4xx/5xx status.
Leave out `to` to convert to whichever service the link didn't come from.
