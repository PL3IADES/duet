/** Cache catalog responses in Next, but bound the time spent waiting on each service. */
export function catalogFetch(url: string, headers?: HeadersInit) {
  return fetch(url, {
    headers,
    next: { revalidate: 60 * 60 * 24 },
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
}
