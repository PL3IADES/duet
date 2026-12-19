import { searchApple } from "../../../lib/catalog/apple.ts";

/** Let the listener choose a recording before resolving it on other services. */
export async function GET(request: Request) {
  const queries = new URL(request.url).searchParams.getAll("q");
  const term = queries[0]?.trim();
  if (queries.length !== 1 || !term || term.length > 200 || /\p{Cc}/u.test(term)) {
    return Response.json({ error: "Enter a song or artist using up to 200 characters." }, { status: 400 });
  }
  try {
    const tracks = await searchApple(term);
    return Response.json({ tracks });
  } catch {
    return Response.json(
      { error: "Search is unavailable. Try again or paste a song link." },
      { status: 502 },
    );
  }
}
