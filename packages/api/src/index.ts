// @nolmu/api: a typed client for the Nolmu REST API (https://docs.nolmu.com/docs/api).
// No dependencies: it uses the platform's fetch, so it runs on Node 18+, Deno, Bun and Cloudflare Workers.

import type {
  Analytics, App, AppUpdate, ErrorCode, Link, LinkCreate, LinkPage, LinkUpdate,
} from "./types";

export type * from "./types";

export const VERSION = "0.1.0";
const DEFAULT_BASE_URL = "https://api.nolmu.com";

export interface NolmuOptions {
  /** The app's API key (`nolmu_sk_…`). Defaults to the `NOLMU_API_KEY` environment variable. */
  apiKey?: string;
  /** Defaults to `https://api.nolmu.com`. */
  baseUrl?: string;
  /** Milliseconds before a request is abandoned. Default 30 000. */
  timeout?: number;
  /** Retries for rate limits, network errors and 5xx answers. Default 2. */
  maxRetries?: number;
  /** A fetch implementation, for tests or custom agents. Defaults to the global fetch. */
  fetch?: typeof fetch;
  /**
   * The SDK refuses to run in a web browser, because a key in a web page can be read by anyone.
   * Set this only for local tools that never ship to other people.
   */
  dangerouslyAllowBrowser?: boolean;
}

/** An error answer from the API, or a request that never got one. */
export class NolmuError extends Error {
  /** HTTP status; 0 when the request failed before an answer (network, timeout). */
  readonly status: number;
  /** The API's error code, such as `conflict` or `invalid_request`. */
  readonly code: ErrorCode | "network_error" | "timeout";
  /** The field at fault, such as `path` or `preview.title`, when there is one. */
  readonly field: string | undefined;
  /** Seconds to wait before retrying, from `Retry-After`. */
  readonly retryAfter: number | undefined;

  constructor(opts: { status: number; code: NolmuError["code"]; message: string; field?: string; retryAfter?: number }) {
    super(opts.message);
    this.name = "NolmuError";
    this.status = opts.status;
    this.code = opts.code;
    this.field = opts.field;
    this.retryAfter = opts.retryAfter;
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

function readEnv(name: string): string | undefined {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> }; Deno?: { env: { get(k: string): string | undefined } } };
  try {
    return g.process?.env?.[name] ?? g.Deno?.env.get(name);
  } catch {
    return undefined;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A link's path as it goes into the URL: no leading slash, each segment encoded, slashes kept. */
function pathSegment(path: string) {
  const clean = path.replace(/^\/+/, "");
  if (!clean) throw new TypeError("A link path is required, such as \"winter\" or \"/winter\".");
  return clean.split("/").map(encodeURIComponent).join("/");
}

/**
 * The Nolmu REST API for one app (the app the key belongs to).
 *
 * ```ts
 * import { Nolmu } from "@nolmu/api";
 * const nolmu = new Nolmu(); // reads NOLMU_API_KEY
 * const link = await nolmu.links.create({ app_path: "invite", params: { from: "ana" } });
 * console.log(link.url);
 * ```
 */
export class Nolmu {
  readonly links: Links;
  readonly app: AppResource;
  readonly analytics: AnalyticsResource;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly baseOrigin: string;
  private readonly timeout: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: NolmuOptions = {}) {
    const isBrowser = typeof window !== "undefined" && typeof (globalThis as { document?: unknown }).document !== "undefined";
    if (isBrowser && !options.dangerouslyAllowBrowser)
      throw new Error(
        "@nolmu/api runs on servers only: an API key in a web page can be read by anyone. Call your own server instead.",
      );
    const apiKey = options.apiKey ?? readEnv("NOLMU_API_KEY");
    if (!apiKey)
      throw new Error("Pass apiKey or set NOLMU_API_KEY. Make a key in the Nolmu dashboard on the app's API keys page.");
    if (!apiKey.startsWith("nolmu_sk_")) throw new Error("This isn't a Nolmu API key: keys start with nolmu_sk_.");
    const f = options.fetch ?? globalThis.fetch;
    if (!f) throw new Error("No fetch available. Use Node 18 or later, or pass options.fetch.");
    this.apiKey = apiKey;
    let base: URL;
    try {
      base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    } catch {
      throw new Error("baseUrl must be a full URL, such as https://api.nolmu.com.");
    }
    if ((base.protocol !== "https:" && base.protocol !== "http:") || base.username || base.password || base.search || base.hash)
      throw new Error("baseUrl must be an http or https URL with no user name, password, query or fragment.");
    this.baseOrigin = base.origin;
    this.baseUrl = (base.origin + base.pathname).replace(/\/+$/, "");
    this.timeout = options.timeout ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.fetchImpl = f.bind(globalThis);
    this.links = new Links(this);
    this.app = new AppResource(this);
    this.analytics = new AnalyticsResource(this);
  }

  /** Sends one request. Used by the resources; exposed for endpoints this version doesn't wrap yet. */
  async request<T>(method: Method, path: string, opts: { query?: Record<string, string | number | undefined>; body?: unknown } = {}): Promise<T> {
    // the API key goes only to the configured host: a path must start with "/" so it can't change the host
    if (typeof path !== "string" || !path.startsWith("/"))
      throw new TypeError(`An endpoint path must start with "/", such as "/v1/links". Got ${JSON.stringify(path)}.`);
    const url = new URL(this.baseUrl + path);
    if (url.origin !== this.baseOrigin)
      throw new Error(`Refusing to send the API key to ${url.origin}: requests go only to ${this.baseOrigin}.`);
    for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
    const headers: Record<string, string> = {
      authorization: `Bearer ${this.apiKey}`,
      accept: "application/json",
      "user-agent": `nolmu-js/${VERSION}`,
    };
    if (opts.body !== undefined) headers["content-type"] = "application/json";
    // a POST without a path makes a new random link each time, so it is never retried after it may have arrived
    const retrySafe = method !== "POST" || (opts.body as { path?: unknown } | undefined)?.path !== undefined;

    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await this.fetchImpl(url, {
          method,
          headers,
          body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
          signal: AbortSignal.timeout(this.timeout),
          // never follow a redirect: it could carry the API key to another host
          redirect: "manual",
        });
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
        const e = new NolmuError({
          status: 0,
          code: timedOut ? "timeout" : "network_error",
          message: timedOut ? `No answer from Nolmu within ${this.timeout} ms.` : `Couldn't reach Nolmu: ${err instanceof Error ? err.message : String(err)}`,
        });
        if (retrySafe && attempt < this.maxRetries) {
          await sleep(backoff(attempt));
          continue;
        }
        throw e;
      }

      if (res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400)) {
        // free the connection without waiting: cancelling a cloned body can stay pending; an opaque redirect has no body
        void res.body?.cancel().catch(() => {});
        throw new NolmuError({
          status: res.status,
          code: "network_error",
          message: `Nolmu answered with a redirect (${res.status}), which the client doesn't follow so the API key stays on ${this.baseOrigin}. Check baseUrl.`,
        });
      }

      if (res.ok) {
        if (res.status === 204) return undefined as T;
        return (await res.json()) as T;
      }

      const retryAfter = Number(res.headers.get("retry-after")) || undefined;
      let payload: { error?: { code?: ErrorCode; message?: string; field?: string } } = {};
      try {
        payload = await res.json();
      } catch {
        // not JSON (a proxy error page): keep the status
      }
      const err = new NolmuError({
        status: res.status,
        code: payload.error?.code ?? (res.status >= 500 ? "internal" : "invalid_request"),
        message: payload.error?.message ?? `Nolmu answered ${res.status}.`,
        field: payload.error?.field,
        retryAfter,
      });
      const retryable = res.status === 429 || (res.status >= 500 && retrySafe);
      if (retryable && attempt < this.maxRetries) {
        await sleep(retryAfter ? Math.min(retryAfter, 60) * 1000 : backoff(attempt));
        continue;
      }
      throw err;
    }
  }
}

function backoff(attempt: number) {
  return Math.min(500 * 2 ** attempt, 8000) * (0.75 + Math.random() * 0.5);
}

class Links {
  constructor(private readonly c: Nolmu) {}

  /** One page of links, newest first. `limit` is 1 to 100 (default 50). */
  list(opts: { limit?: number; cursor?: string } = {}) {
    return this.c.request<LinkPage>("GET", "/v1/links", { query: { limit: opts.limit, cursor: opts.cursor } });
  }

  /** Every link, newest first, fetching pages as you go: `for await (const link of nolmu.links.listAll())`. */
  async *listAll(opts: { pageSize?: number } = {}): AsyncGenerator<Link> {
    let cursor: string | undefined;
    do {
      const page = await this.list({ limit: opts.pageSize ?? 100, cursor });
      yield* page.data;
      cursor = page.next_cursor ?? undefined;
    } while (cursor);
  }

  /** Creates a link. Leave out `path` for a short random one. It works as soon as this returns. */
  create(link: LinkCreate) {
    return this.c.request<Link>("POST", "/v1/links", { body: link });
  }

  /** One link by its path, such as `"winter"` or `"/invite/ana"`. */
  get(path: string) {
    return this.c.request<Link>("GET", `/v1/links/${pathSegment(path)}`);
  }

  /** Changes a link. Send only what changes; `null` clears a field. `disabled: true` turns it off. */
  update(path: string, changes: LinkUpdate) {
    return this.c.request<Link>("PATCH", `/v1/links/${pathSegment(path)}`, { body: changes });
  }

  /** Deletes a link for good. To pause it instead, use `update(path, { disabled: true })`. */
  async delete(path: string): Promise<void> {
    await this.c.request<void>("DELETE", `/v1/links/${pathSegment(path)}`);
  }
}

class AppResource {
  constructor(private readonly c: Nolmu) {}

  /** The app this key belongs to. */
  get() {
    return this.c.request<App>("GET", "/v1/app");
  }

  /** Changes the app's details (admin keys only). Changing the iOS or Android identity starts a new review. */
  update(changes: AppUpdate) {
    return this.c.request<App>("PATCH", "/v1/app", { body: changes });
  }
}

class AnalyticsResource {
  constructor(private readonly c: Nolmu) {}

  /** Clicks over the last 7, 30 (default) or 90 days. */
  get(opts: { days?: 7 | 30 | 90 } = {}) {
    return this.c.request<Analytics>("GET", "/v1/analytics", { query: { days: opts.days } });
  }
}

export default Nolmu;
