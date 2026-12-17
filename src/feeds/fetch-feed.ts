// Downloads a feed. The URL carries the owner's API key, so it is never put
// in an error, a log line or a report: only the host name and the status are.

const MAX_REDIRECTS = 3;

export class FeedFetchError extends Error {
  readonly status: number | null;
  readonly host: string;
  constructor(message: string, status: number | null, host: string) {
    super(message);
    this.name = "FeedFetchError";
    this.status = status;
    this.host = host;
    // The stack would repeat the message only; keep it free of anything else.
    this.stack = `${this.name}: ${message}`;
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown host";
  }
}

export async function fetchFeed(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ body: AsyncIterable<Uint8Array>; hosts: string[] }> {
  let current = url;
  const hosts: string[] = [];
  for (let redirects = 0; ; redirects++) {
    const host = hostOf(current);
    if (!current.startsWith("https://")) {
      throw new FeedFetchError(`the feed address must be https (host ${host})`, null, host);
    }
    hosts.push(host);
    let response: Response;
    try {
      response = await fetchImpl(current, { redirect: "manual" });
    } catch {
      throw new FeedFetchError(`could not reach ${host}`, null, host);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (location === null) throw new FeedFetchError(`HTTP ${response.status} without a location from ${host}`, response.status, host);
      if (redirects >= MAX_REDIRECTS) throw new FeedFetchError(`too many redirects (last from ${host})`, response.status, host);
      const next = new URL(location, current).toString();
      if (!next.startsWith("https://")) {
        throw new FeedFetchError(`refused a redirect that is not https (to ${hostOf(next)})`, response.status, hostOf(next));
      }
      current = next;
      continue;
    }
    if (!response.ok || response.body === null) {
      throw new FeedFetchError(`HTTP ${response.status} from ${host}`, response.status, host);
    }
    return { body: response.body as unknown as AsyncIterable<Uint8Array>, hosts };
  }
}
