/** How the app received a link. */
export type NolmuLinkSource =
  /** The operating system opened the app from the link (Universal Link on iOS, App Link on Android). */
  | "app-link"
  /** Opened before install, handed over by Google Play's Install Referrer on the first launch (Android). */
  | "install-referrer"
  /** The person tapped the system paste button after installing from Nolmu's page (iOS). */
  | "paste";

/** A resolved Nolmu link: the screen to open and its parameters. */
export interface NolmuLink {
  /** The canonical link, such as `https://brewbird.nolmu.link/winter`. */
  link: string;
  /** The screen to open, as stored with the link, such as `offers/winter`. */
  appPath: string;
  /**
   * The shared link's query, then the link's stored values (stored values win). Anyone can add query
   * values to a shared link: check them before acting on them.
   */
  params: Record<string, string>;
  /**
   * `appPath` and `params` as one in-app location for a router: `/offers/winter?campaign=winter`.
   * An empty `appPath` gives `/`.
   */
  location: string;
  source: NolmuLinkSource;
}

/** The result of `checkDeferredLink()`. */
export type DeferredLinkResult =
  /** Not the first launch, or the app wasn't installed from a Nolmu link. */
  | { type: "none" }
  /** Found through the Install Referrer (Android). Also delivered to `subscribe` listeners. */
  | { type: "found"; link: NolmuLink }
  /**
   * The clipboard probably holds the link copied on Nolmu's page (iOS). Show a screen with
   * `<NolmuPasteButton>`: iOS hands the link over when the person taps it, with no "Allow Paste" prompt.
   */
  | { type: "needs-paste" };

/** Where the SDK keeps its one flag ("first launch done"). AsyncStorage fits; so does any async key-value store. */
export interface NolmuStorage {
  getItem(key: string): Promise<string | null | undefined>;
  setItem(key: string, value: string): Promise<void>;
}
