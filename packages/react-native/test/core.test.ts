import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";
import { createNolmuWith, toLocation, type NolmuHost } from "../src/core";
import { linkFromInstallReferrer, linkFromPastedText, nolmuSubdomain } from "../src/links";

const RESOLVED = { link: "https://brewbird.nolmu.link/winter", app_path: "offers/winter", params: { campaign: "winter" } };

function host(over: Partial<NolmuHost> = {}) {
  const store = new Map<string, string>();
  let urlListener: ((url: string) => void) | null = null;
  const fetch = vi.fn(async (_url: string | URL | Request) => new Response(JSON.stringify(RESOLVED), { status: 200 }));
  const h: NolmuHost = {
    os: "ios",
    getInitialURL: async () => null,
    onURL(l) {
      urlListener = l;
      return () => (urlListener = null);
    },
    installReferrer: async () => null,
    clipboardHasURL: async () => false,
    storage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => void store.set(k, v) },
    fetch: fetch as unknown as typeof globalThis.fetch,
    ...over,
  };
  return { h, fetch, open: (url: string) => urlListener?.(url), store };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("links", () => {
  it("finds the subdomain on both domains, https only", () => {
    expect(nolmuSubdomain("https://brewbird.nolmu.link/winter")).toBe("brewbird");
    expect(nolmuSubdomain("https://BrewBird.nlmu.link/")).toBe("brewbird");
    expect(nolmuSubdomain("http://brewbird.nolmu.link/winter")).toBeNull();
    expect(nolmuSubdomain("https://a.b.nolmu.link/")).toBeNull();
    expect(nolmuSubdomain("https://nolmu.link/")).toBeNull();
    expect(nolmuSubdomain("https://brewbird.nolmu.link.evil.com/")).toBeNull();
  });

  it("reads Nolmu's install referrer, plain or encoded, and ignores others", () => {
    expect(linkFromInstallReferrer("nolmu_link=https://brewbird.nolmu.link/winter?src=qr")).toBe("https://brewbird.nolmu.link/winter?src=qr");
    expect(linkFromInstallReferrer("nolmu_link=https%3A%2F%2Fbrewbird.nolmu.link%2Fwinter")).toBe("https://brewbird.nolmu.link/winter");
    expect(linkFromInstallReferrer("utm_source=google-play&utm_medium=organic")).toBeNull();
    expect(linkFromInstallReferrer("nolmu_link=https://evil.com/x")).toBeNull();
    expect(linkFromInstallReferrer(undefined)).toBeNull();
  });

  it("picks the Nolmu link out of pasted text", () => {
    expect(linkFromPastedText("Open https://brewbird.nolmu.link/winter now")).toBe("https://brewbird.nolmu.link/winter");
    expect(linkFromPastedText("https://example.com and nothing else")).toBeNull();
  });

  it("builds router locations", () => {
    expect(toLocation("offers/winter", {})).toBe("/offers/winter");
    expect(toLocation("/invite", { from: "ana", n: "3" })).toBe("/invite?from=ana&n=3");
    expect(toLocation("", {})).toBe("/");
    expect(toLocation("search", { q: "flat white & cake" })).toBe("/search?q=flat+white+%26+cake");
  });
});

describe("client", () => {
  it("refuses a malformed subdomain", () => {
    expect(() => createNolmuWith(host().h, { subdomain: "brewbird.nolmu.link" })).toThrow(/subdomain/);
  });

  it("resolves through nolmu.link, also for nlmu.link links", async () => {
    const { h, fetch } = host();
    const nolmu = createNolmuWith(h, { subdomain: "brewbird" });
    const link = await nolmu.resolve("https://brewbird.nlmu.link/winter?src=qr");
    expect(link).toMatchObject({ appPath: "offers/winter", location: "/offers/winter?campaign=winter", source: "app-link" });
    expect(String(fetch.mock.calls[0]![0])).toBe(
      "https://brewbird.nolmu.link/v1/resolve?url=https%3A%2F%2Fbrewbird.nolmu.link%2Fwinter%3Fsrc%3Dqr&source=app_link&platform=ios",
    );
  });

  it("handles links on the app's own domains through its nolmu.link address", async () => {
    const { h, fetch } = host();
    const nolmu = createNolmuWith(h, { subdomain: "brewbird", domains: ["Links.Brewbird.App"] });
    expect(nolmu.isNolmuLink("https://links.brewbird.app/winter")).toBe(true);
    expect(nolmu.isNolmuLink("http://links.brewbird.app/winter")).toBe(false);
    expect(nolmu.isNolmuLink("https://evil.app/winter")).toBe(false);
    const link = await nolmu.resolve("https://links.brewbird.app/winter?src=qr");
    expect(link).toMatchObject({ appPath: "offers/winter" });
    expect(String(fetch.mock.calls[0]![0])).toBe(
      "https://brewbird.nolmu.link/v1/resolve?url=https%3A%2F%2Fbrewbird.nolmu.link%2Fwinter%3Fsrc%3Dqr&source=app_link&platform=ios",
    );
  });

  it("ignores other apps' links and never throws on failures", async () => {
    const { h, fetch } = host({ fetch: (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch });
    const nolmu = createNolmuWith(h, { subdomain: "brewbird" });
    expect(await nolmu.resolve("https://otherapp.nolmu.link/winter")).toBeNull();
    expect(await nolmu.resolve("https://brewbird.nolmu.link/winter")).toBeNull();
    void fetch;
  });

  it("sends a request that failed once more, but not after an answer or a timeout", async () => {
    const link = "https://brewbird.nolmu.link/winter";
    const ok = vi.fn(async () => new Response(JSON.stringify(RESOLVED), { status: 200 }));
    ok.mockRejectedValueOnce(new TypeError("Network request failed"));
    const resolved = await createNolmuWith(host({ fetch: ok as unknown as typeof fetch }).h, { subdomain: "brewbird" }).resolve(link);
    expect(resolved?.appPath).toBe("offers/winter");
    expect(ok).toHaveBeenCalledTimes(2);

    const gone = vi.fn(async () => new Response("{}", { status: 404 }));
    await createNolmuWith(host({ fetch: gone as unknown as typeof fetch }).h, { subdomain: "brewbird" }).resolve(link);
    expect(gone).toHaveBeenCalledTimes(1);

    const slow = vi.fn((_: unknown, init: RequestInit) => new Promise((_r, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted")))));
    expect(await createNolmuWith(host({ fetch: slow as unknown as typeof fetch }).h, { subdomain: "brewbird", timeout: 20 }).resolve(link)).toBeNull();
    expect(slow).toHaveBeenCalledTimes(1);
  });

  it("returns null for a 404 from the Resolve API", async () => {
    const { h } = host({ fetch: (async () => new Response('{"error":"not_found"}', { status: 404 })) as unknown as typeof fetch });
    expect(await createNolmuWith(h, { subdomain: "brewbird" }).resolve("https://brewbird.nolmu.link/gone")).toBeNull();
  });

  it("delivers the launch link and later links to subscribers, once each", async () => {
    const { h, open } = host({ getInitialURL: async () => "https://brewbird.nolmu.link/winter" });
    const nolmu = createNolmuWith(h, { subdomain: "brewbird" });
    const got: string[] = [];
    const stop = nolmu.subscribe((l) => got.push(l.link));
    await tick();
    open("https://brewbird.nolmu.link/winter"); // the same launch link as an event: not delivered twice
    open("https://example.com/not-ours");
    await tick();
    expect(got).toEqual(["https://brewbird.nolmu.link/winter"]);
    stop();
  });

  it("Android: finds a deferred link in the install referrer, only on the first launch", async () => {
    const { h } = host({ os: "android", installReferrer: async () => "nolmu_link=https://brewbird.nolmu.link/winter" });
    const nolmu = createNolmuWith(h, { subdomain: "brewbird" });
    const got: string[] = [];
    nolmu.subscribe((l) => got.push(l.source));
    const first = await nolmu.checkDeferredLink();
    expect(first.type).toBe("found");
    expect(got).toContain("install-referrer");
    expect((await nolmu.checkDeferredLink()).type).toBe("none");
  });

  it("Android: an emulator without Play answers none", async () => {
    const { h } = host({ os: "android", installReferrer: async () => { throw new Error("ERR_APPLICATION_INSTALL_REFERRER_UNAVAILABLE"); } });
    expect((await createNolmuWith(h, { subdomain: "brewbird" }).checkDeferredLink()).type).toBe("none");
  });

  it("iOS: a URL on the clipboard asks for the paste button", async () => {
    const { h } = host({ os: "ios", clipboardHasURL: async () => true });
    expect((await createNolmuWith(h, { subdomain: "brewbird" }).checkDeferredLink()).type).toBe("needs-paste");
  });

  it("pasted text resolves with the paste source", async () => {
    const nolmu = createNolmuWith(host().h, { subdomain: "brewbird" });
    expect(await nolmu.handlePastedText("https://brewbird.nolmu.link/winter")).toMatchObject({ source: "paste" });
    expect(await nolmu.handlePastedText("hello")).toBeNull();
  });

  it("Expo Router: rewrites Nolmu links to their screen and passes others through", async () => {
    const nolmu = createNolmuWith(host().h, { subdomain: "brewbird" });
    expect(await nolmu.redirectSystemPath({ path: "https://brewbird.nolmu.link/winter", initial: true })).toBe("/offers/winter?campaign=winter");
    expect(await nolmu.redirectSystemPath({ path: "/settings", initial: false })).toBe("/settings");
    const failing = createNolmuWith(host({ fetch: (async () => new Response("", { status: 500 })) as unknown as typeof fetch }).h, { subdomain: "brewbird" });
    expect(await failing.redirectSystemPath({ path: "https://brewbird.nolmu.link/winter", initial: true })).toBe("/");
  });
});

describe("config plugin", () => {
  const require = createRequire(import.meta.url);
  const withNolmu = require("../plugin/withNolmu.js") as (c: Record<string, any>, p: Record<string, unknown>) => Record<string, any>;

  it("adds both domains for iOS and a verified Android filter", () => {
    const out = withNolmu({ name: "Brewbird", slug: "brewbird", ios: { associatedDomains: ["applinks:brewbird.app"] } }, { subdomain: "brewbird" });
    expect(out.ios.associatedDomains).toEqual(["applinks:brewbird.app", "applinks:brewbird.nolmu.link", "applinks:brewbird.nlmu.link"]);
    expect(out.android.intentFilters).toEqual([
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          { scheme: "https", host: "brewbird.nolmu.link" },
          { scheme: "https", host: "brewbird.nlmu.link" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ]);
  });

  it("running twice doesn't duplicate anything", () => {
    const once = withNolmu({ name: "B", slug: "b" }, { subdomain: "brewbird" });
    const twice = withNolmu(once, { subdomain: "brewbird" });
    expect(twice.ios.associatedDomains).toHaveLength(2);
    expect(twice.android.intentFilters).toHaveLength(1);
  });

  it("refuses a missing subdomain and wildcard domains", () => {
    expect(() => withNolmu({ name: "B", slug: "b" }, {})).toThrow(/subdomain/);
    expect(() => withNolmu({ name: "B", slug: "b" }, { subdomain: "brewbird", customDomains: ["*.example.com"] })).toThrow(/wildcards/);
  });
});
