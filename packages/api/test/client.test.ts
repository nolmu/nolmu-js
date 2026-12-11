import { describe, expect, it, vi } from "vitest";
import { Nolmu, NolmuError } from "../src/index";

const KEY = "nolmu_sk_test_0123456789";

type Call = { url: string; method: string; headers: Record<string, string>; body?: unknown };

/** A fake fetch that answers with the given responses in order and records each call. */
function fakeFetch(...answers: (Response | Error)[]) {
  const calls: Call[] = [];
  const f = vi.fn(async (url: URL | string, init: RequestInit = {}) => {
    calls.push({
      url: String(url),
      method: init.method ?? "GET",
      headers: init.headers as Record<string, string>,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    const next = answers.shift();
    if (!next) throw new Error("no more answers");
    if (next instanceof Error) throw next;
    return next;
  });
  return { fetch: f as unknown as typeof fetch, calls };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

const link = { path: "/winter", url: "https://brewbird.nolmu.link/winter" };

describe("Nolmu client", () => {
  it("needs a key that looks like a Nolmu key", () => {
    expect(() => new Nolmu({ apiKey: "sk_live_123" })).toThrow(/nolmu_sk_/);
  });

  it("sends the key, JSON and a user agent", async () => {
    const { fetch, calls } = fakeFetch(json(link, 201));
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    await nolmu.links.create({ path: "/winter", app_path: "offers/winter" });
    expect(calls[0]!.url).toBe("https://api.nolmu.com/v1/links");
    expect(calls[0]!.method).toBe("POST");
    expect(calls[0]!.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(calls[0]!.headers["content-type"]).toBe("application/json");
    expect(calls[0]!.headers["user-agent"]).toMatch(/^nolmu-js\//);
    expect(calls[0]!.body).toEqual({ path: "/winter", app_path: "offers/winter" });
  });

  it("puts link paths in the URL without the leading slash, keeping slashes", async () => {
    const { fetch, calls } = fakeFetch(json(link), json(link), new Response(null, { status: 204 }));
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    await nolmu.links.get("/invite/ana");
    await nolmu.links.update("winter", { disabled: true });
    await nolmu.links.delete("/winter");
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "GET https://api.nolmu.com/v1/links/invite/ana",
      "PATCH https://api.nolmu.com/v1/links/winter",
      "DELETE https://api.nolmu.com/v1/links/winter",
    ]);
  });

  it("turns error answers into NolmuError with code and field", async () => {
    const { fetch } = fakeFetch(json({ error: { code: "conflict", message: "/winter already exists.", field: "path" } }, 409));
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    const err = await nolmu.links.create({ path: "/winter" }).catch((e) => e);
    expect(err).toBeInstanceOf(NolmuError);
    expect(err).toMatchObject({ status: 409, code: "conflict", field: "path", message: "/winter already exists." });
  });

  it("retries a rate limit after Retry-After", async () => {
    vi.useFakeTimers();
    const { fetch, calls } = fakeFetch(json({ error: { code: "rate_limited", message: "slow down" } }, 429, { "retry-after": "1" }), json(link));
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    const p = nolmu.links.get("winter");
    await vi.advanceTimersByTimeAsync(1000);
    await expect(p).resolves.toEqual(link);
    expect(calls).toHaveLength(2);
    vi.useRealTimers();
  });

  it("never retries a create without a path, which would make a second random link", async () => {
    const { fetch, calls } = fakeFetch(json({ error: { code: "internal", message: "boom" } }, 500), json(link, 201));
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    await expect(nolmu.links.create({ app_path: "invite" })).rejects.toMatchObject({ status: 500 });
    expect(calls).toHaveLength(1);
  });

  it("does not retry a client error", async () => {
    const { fetch, calls } = fakeFetch(json({ error: { code: "invalid_request", message: "bad", field: "path" } }, 422));
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    await expect(nolmu.links.create({ path: "/x y" })).rejects.toMatchObject({ code: "invalid_request" });
    expect(calls).toHaveLength(1);
  });

  it("reports network failures as network_error after retrying", async () => {
    const { fetch, calls } = fakeFetch(new TypeError("fetch failed"), new TypeError("fetch failed"));
    const nolmu = new Nolmu({ apiKey: KEY, fetch, maxRetries: 1 });
    vi.useFakeTimers();
    const p = nolmu.app.get().catch((e) => e);
    await vi.advanceTimersByTimeAsync(2000);
    const err = await p;
    vi.useRealTimers();
    expect(err).toMatchObject({ status: 0, code: "network_error" });
    expect(calls).toHaveLength(2);
  });

  it("walks every page with listAll", async () => {
    const { fetch, calls } = fakeFetch(
      json({ data: [{ path: "/a" }, { path: "/b" }], next_cursor: "c1" }),
      json({ data: [{ path: "/c" }], next_cursor: null }),
    );
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    const paths: string[] = [];
    for await (const l of nolmu.links.listAll({ pageSize: 2 })) paths.push(l.path);
    expect(paths).toEqual(["/a", "/b", "/c"]);
    expect(calls[1]!.url).toBe("https://api.nolmu.com/v1/links?limit=2&cursor=c1");
  });

  it("asks analytics for the period", async () => {
    const { fetch, calls } = fakeFetch(json({ days: 7, clicks: 10 }));
    const nolmu = new Nolmu({ apiKey: KEY, fetch });
    await nolmu.analytics.get({ days: 7 });
    expect(calls[0]!.url).toBe("https://api.nolmu.com/v1/analytics?days=7");
  });

  it("refuses to run in a web page", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", {});
    expect(() => new Nolmu({ apiKey: KEY, fetch: fakeFetch().fetch })).toThrow(/servers only/);
    vi.unstubAllGlobals();
  });
});
