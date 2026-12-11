import { resolveSong, ResolveError } from "@/lib/resolve";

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
    if (err instanceof ResolveError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
