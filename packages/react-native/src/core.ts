// The Nolmu client without React Native imports: everything platform-specific comes in through `NolmuHost`,
// so the logic can be tested in plain Node. index.ts wires it to React Native and Expo.

import { linkFromInstallReferrer, linkFromPastedText, nolmuSubdomain } from "./links";
import type { DeferredLinkResult, NolmuLink, NolmuLinkSource, NolmuStorage } from "./types";

export interface NolmuHost {
  os: "ios" | "android" | string;
  /** The link that launched the app, if any. */
  getInitialURL(): Promise<string | null | undefined>;
  /** Links opened while the app runs; returns a function that stops listening. */
  onURL(listener: (url: string) => void): () => void;
  /** Google Play's install referrer (Android); throws or returns null elsewhere. */
  installReferrer(): Promise<string | null | undefined>;
  /** Whether the clipboard has a URL, without reading it and without a prompt (iOS). */
  clipboardHasURL(): Promise<boolean>;
  storage: NolmuStorage;
  fetch: typeof fetch;
}

export interface NolmuOptions {
  /** Your app's Nolmu subdomain: `brewbird` for brewbird.nolmu.link. */
  subdomain: string;
  /** Your app's own domains set up in the Nolmu dashboard, like `["links.brewbird.app"]`, so links on them are handled too. */
  domains?: string[];
  /** Milliseconds to wait for Nolmu when resolving a link. Default 5000. */
  timeout?: number;
}

export interface Nolmu {
  readonly subdomain: string;
  /** Whether `url` is a link for this app: on nolmu.link, nlmu.link or one of `domains`. */
  isNolmuLink(url: string): boolean;
  /**
   * The screen `url` opens, or null when it isn't this app's link, is unknown or turned off, or the network
   * fails. Never throws: on null, open your home screen.
   */
  resolve(url: string, source?: NolmuLinkSource): Promise<NolmuLink | null>;
  /**
   * Calls `listener` with every resolved link: the one that launched the app, each one opened while it runs,
   * deferred links found by `checkDeferredLink`, and pasted ones. Returns a function that unsubscribes.
   * Use this with React Navigation or your own navigation. With Expo Router use `redirectSystemPath` instead.
   */
  subscribe(listener: (link: NolmuLink) => void): () => void;
  /** Looks for a link opened before install. Call once on startup; only the first launch can find one. */
  checkDeferredLink(): Promise<DeferredLinkResult>;
  /** Resolves a link from pasted text (from `NolmuPasteButton`) and delivers it to listeners. */
  handlePastedText(text: string): Promise<NolmuLink | null>;
  /**
   * For Expo Router: export it from `app/+native-intent.tsx`. Nolmu links become the screen they open;
   * other paths pass through unchanged.
   */
  redirectSystemPath(event: { path: string; initial: boolean }): Promise<string>;
}

const FIRST_RUN_KEY = "nolmu:first-run-done";

export function toLocation(appPath: string, params: Record<string, string>): string {
  const path = `/${appPath.replace(/^\/+/, "")}`;
  const query = new URLSearchParams(params).toString();
  return query ? `${path}?${query}` : path;
}

export function createNolmuWith(host: NolmuHost, options: NolmuOptions): Nolmu {
  const subdomain = options.subdomain.toLowerCase().trim();
  if (!/^[a-z0-9-]{3,40}$/.test(subdomain))
    throw new Error(`"${options.subdomain}" isn't a Nolmu subdomain: use the part before .nolmu.link, such as "brewbird".`);
  const domains = new Set((options.domains ?? []).map((d) => d.toLowerCase().trim()));
  const timeout = options.timeout ?? 5000;
  const listeners = new Set<(link: NolmuLink) => void>();
  let urlSubscription: (() => void) | null = null;
  const handled = new Set<string>(); // the launch link can arrive twice (initial URL and an event)

  const emit = (link: NolmuLink) => {
    for (const l of listeners) {
      try {
        l(link);
      } catch (err) {
        console.error("[nolmu] a link listener threw", err);
      }
    }
  };

  const onOwnDomain = (url: string) => {
    try {
      const u = new URL(url);
      return u.protocol === "https:" && domains.has(u.hostname.toLowerCase());
    } catch {
      return false;
    }
  };
  const isNolmuLink = (url: string) => nolmuSubdomain(url) === subdomain || onOwnDomain(url);

  async function resolve(url: string, source: NolmuLinkSource = "app-link"): Promise<NolmuLink | null> {
    if (!isNolmuLink(url)) return null;
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return null;
    }
    // the Resolve API lives on nolmu.link: links on nlmu.link and on the app's own domains resolve as the same path there
    u.hostname = `${subdomain}.nolmu.link`;
    // source and platform let Nolmu count the app open once (deferred links were counted on the page) and by device
    const platform = host.os === "ios" || host.os === "android" ? host.os : "other";
    const endpoint =
      `https://${subdomain}.nolmu.link/v1/resolve?url=${encodeURIComponent(u.toString())}` +
      `&source=${source.replace("-", "_")}&platform=${platform}`;
    // a plain timer: AbortSignal.timeout isn't available on every React Native engine
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeout);
    try {
      const get = () => host.fetch(endpoint, { signal: abort.signal, headers: { accept: "application/json" } });
      // a connection kept from before the app was in the background can be dead: send a failed request once more
      const res = await get().catch((e) => {
        if (abort.signal.aborted) throw e;
        return get();
      });
      if (res.status !== 200) return null;
      const body = (await res.json()) as { link?: unknown; app_path?: unknown; params?: unknown };
      if (typeof body.link !== "string" || typeof body.app_path !== "string" || !body.params || typeof body.params !== "object")
        return null;
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.params as Record<string, unknown>)) {
        if (v !== null && v !== undefined) params[k] = String(v);
      }
      return { link: body.link, appPath: body.app_path, params, location: toLocation(body.app_path, params), source };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function onIncoming(url: string | null | undefined) {
    if (!url || !isNolmuLink(url) || handled.has(url)) return;
    handled.add(url);
    setTimeout(() => handled.delete(url), 2000);
    const link = await resolve(url, "app-link");
    if (link) emit(link);
  }

  return {
    subdomain,
    isNolmuLink,
    resolve,

    subscribe(listener) {
      listeners.add(listener);
      if (!urlSubscription) {
        urlSubscription = host.onURL((url) => void onIncoming(url));
        void host.getInitialURL().then(onIncoming, () => {});
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && urlSubscription) {
          urlSubscription();
          urlSubscription = null;
        }
      };
    },

    async checkDeferredLink() {
      try {
        if ((await host.storage.getItem(FIRST_RUN_KEY)) === "1") return { type: "none" };
        await host.storage.setItem(FIRST_RUN_KEY, "1");
      } catch {
        return { type: "none" };
      }

      if (host.os === "android") {
        let referrer: string | null | undefined = null;
        try {
          referrer = await host.installReferrer();
        } catch {
          return { type: "none" }; // no Play Store (emulators), or Play couldn't answer
        }
        const url = linkFromInstallReferrer(referrer);
        if (!url || !isNolmuLink(url)) return { type: "none" };
        const link = await resolve(url, "install-referrer");
        if (!link) return { type: "none" };
        emit(link);
        return { type: "found", link };
      }

      if (host.os === "ios") {
        try {
          return (await host.clipboardHasURL()) ? { type: "needs-paste" } : { type: "none" };
        } catch {
          return { type: "none" };
        }
      }
      return { type: "none" };
    },

    async handlePastedText(text) {
      const url = linkFromPastedText(text);
      if (!url || !isNolmuLink(url)) return null;
      const link = await resolve(url, "paste");
      if (link) emit(link);
      return link;
    },

    async redirectSystemPath({ path }) {
      try {
        if (!isNolmuLink(path)) return path;
        const link = await resolve(path, "app-link");
        return link ? link.location : "/";
      } catch {
        return "/";
      }
    },
  };
}
