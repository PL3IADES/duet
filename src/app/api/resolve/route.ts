import { LINK_SERVICES, linkFor, SERVICE_NAMES, trailingUrlParam, type LinkService } from "@/lib/links";
import { youtubeConfigured } from "@/lib/catalog/youtube";
import { resolveSong, ResolveError } from "@/lib/resolve";

/** JSON lookup used by the web page. Body: { "url": "<song link>" } */
export async function POST(request: Request) {
  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (typeof url !== "string") {
    return Response.json({ error: "Missing `url`." }, { status: 400 });
  }

  try {
    return Response.json(await resolveSong(url.trim()));
  } catch (err) {
    return errorResponse(err, (message, status) => Response.json({ error: message }, { status }));
  }
}

/**
 * Plain-text lookup for Apple Shortcuts and scripts:
 *   GET /api/resolve?to=spotify|apple|youtube&url=<song link>
 * Put `url` last and it needn't be URL-encoded (Shortcuts insert it raw).
 * Responds with just the converted link, or an error sentence with a 4xx/5xx status.
 * Without `to`, Spotify links convert to Apple Music and Apple Music and
 * YouTube Music links convert to Spotify.
 */
export async function GET(request: Request) {
  const { search, searchParams: params } = new URL(request.url);
  const url = trailingUrlParam(search) ?? params.get("url");
  const to = params.get("to");
  const text = (body: string, status = 200) =>
    new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

  if (!url) return text("Missing ?url=<song link>.", 400);
  if (to && !LINK_SERVICES.includes(to as LinkService)) {
    return text("`to` must be spotify, apple or youtube.", 400);
  }
  if (to === "youtube" && !youtubeConfigured()) {
    return text("YouTube Music isn't set up: add YOUTUBE_API_KEY to .env.local.", 503);
  }

  try {
    const song = await resolveSong(url);
    const target = (to as LinkService | null) ?? (song.source === "spotify" ? "apple" : "spotify");
    const link = linkFor(song, target);
    if (!link) return text(`Couldn't find "${song.title}" on ${SERVICE_NAMES[target]}.`, 404);
    return text(link);
  } catch (err) {
    return errorResponse(err, text);
  }
}

function errorResponse(err: unknown, respond: (message: string, status: number) => Response) {
  if (err instanceof ResolveError) return respond(err.message, err.status);
  console.error(err);
  return respond("Something went wrong.", 500);
}
