# Share music from your phone

Open Duet in your browser. From Spotify, Apple Music or YouTube Music, choose **Share → Copy Link** on a song. Paste the link into Duet and choose your friend’s music app.

## Add Duet to your home screen

- In Safari on iPhone, choose **Share → Add to Home Screen**.
- In Chrome on Android, choose **⋮ → Add to home screen → Install** if available.

On Android browsers that support installed share targets, pick **Share → More → Duet** in your music app. Duet looks up the song automatically. If Duet is missing from the menu, use **Copy Link** and paste it into Duet.

## Send from the iPhone share sheet

Open `/iphone` at your Duet address on the iPhone you’re setting up. Pick your friend’s app. If an install button appears, tap it and review the shortcut in Shortcuts. Otherwise, follow the steps below. The guide fills in the address and gives you buttons to copy each value.

| Recipient’s app | Guide | Domain to check | Optional iCloud link variable |
| --- | --- | --- | --- |
| Spotify | `/iphone?to=spotify` | `open.spotify.com` | `SHORTCUT_LINK_SPOTIFY` |
| Apple Music | `/iphone?to=apple` | `music.apple.com` | `SHORTCUT_LINK_APPLE` |
| YouTube Music | `/iphone?to=youtube` | `music.youtube.com` | `SHORTCUT_LINK_YOUTUBE` |

### Build a shortcut

This example sends a Spotify link. For another app, use the corresponding name, `to` value and domain in the table.

1. Open **Shortcuts**, tap **+** and name the shortcut **Send as Spotify link**.
2. Open **Details**, turn on **Show in Share Sheet**, then set the input to **URLs** from **Share Sheet**. To accept copied links when running the shortcut directly, set **If there’s no input** to **Get Clipboard**.
3. Add **Get Contents of URL**. Replace the example host with your Duet host and paste `https://YOUR-DUET.vercel.app/api/resolve?to=spotify&url=`. Insert the **Shortcut Input** variable directly after the final equals sign.
4. Add **If** and set the condition to **Contents of URL** contains `open.spotify.com`. Inside **If**, add **Share** with **Contents of URL**. Under **Otherwise**, add **Show Alert** with **Contents of URL** so you can read any error message.
5. Open a song in Apple Music or YouTube Music. Choose **Share → Send as Spotify link**, then select the recipient.

If Duet can only provide a YouTube Music search link, the recipient can select the track from the results.

### Preview a song in Duet first

To choose your destination each time, create a second shortcut called **Open in Duet** with the same share sheet settings. Add **URL Encode** for **Shortcut Input**. Add a **URL** action with `https://YOUR-DUET.vercel.app/?url=` followed by the **URL Encoded Text** variable, then add **Open URLs**.

### Offer a shortcut to other people

Open your tested shortcut in the editor and use **Share → Copy iCloud Link**. You can send this link directly. If you host Duet, put the link in the matching environment variable above and redeploy. The guide accepts links of the form `https://www.icloud.com/shortcuts/<id>`.

## Use a script

`GET /api/resolve?to=spotify|apple|youtube&url=<song link>` returns a plain text link on success or an error message with a 4xx or 5xx status. Encode the song link as a query value, or leave it unencoded when `url` is last. If you omit `to`, Spotify tracks default to Apple Music, and Apple Music or YouTube Music tracks default to Spotify.
