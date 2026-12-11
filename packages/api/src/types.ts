// Types of the Nolmu REST API (https://api.nolmu.com/v1/openapi.json). Field names match the API exactly.

export type Role = "viewer" | "editor" | "admin";

export interface App {
  slug: string;
  name: string;
  /** For example `["brewbird.nolmu.link", "brewbird.nlmu.link"]`. */
  domains: string[];
  review_status: "pending" | "approved" | "rejected";
  disabled: boolean;
  /** Where computers go when a link has no website of its own. */
  web_fallback: string | null;
  icon_url: string | null;
  brand_color: string;
  ios: { team_id: string | null; bundle_id: string | null; app_store_id: string | null };
  android: { package: string | null; sha256_fingerprints: string[] };
  created_at: string;
  updated_at: string | null;
}

export interface AppUpdate {
  name?: string;
  web_fallback?: string | null;
  icon_url?: string | null;
  brand_color?: string;
  ios?: { team_id?: string | null; bundle_id?: string | null; app_store_id?: string | null };
  android?: { package?: string | null; sha256_fingerprints?: string[] | null };
}

/** What chats and social posts show for a link. */
export interface Preview {
  title?: string | null;
  description?: string | null;
  /** `https` only. */
  image?: string | null;
}

export interface Link {
  /** The address after the domain, for example `/winter`. */
  path: string;
  /** The full link to share, for example `https://brewbird.nolmu.link/winter`. */
  url: string;
  /** An SVG QR code of `url`. */
  qr_url: string;
  /** The screen the app opens, for example `offers/winter`. */
  app_path: string;
  params: Record<string, string>;
  /** Where computers go for this link. */
  web_url: string | null;
  preview: { title: string | null; description: string | null; image: string | null };
  /** Turned off by you. */
  disabled: boolean;
  /** Turned off by Nolmu because its website was reported as harmful. */
  blocked: boolean;
  created_at: string;
  updated_at: string | null;
}

export type ParamValue = string | number | boolean;

export interface LinkCreate {
  /** Leave out for a short random path such as `/k7m2qxa`. */
  path?: string;
  app_path?: string;
  params?: Record<string, ParamValue>;
  web_url?: string | null;
  preview?: Preview;
  disabled?: boolean;
}

export interface LinkUpdate {
  app_path?: string;
  params?: Record<string, ParamValue> | null;
  web_url?: string | null;
  preview?: Preview;
  disabled?: boolean;
}

export interface LinkPage {
  data: Link[];
  /** Pass back as `cursor` for the next page; `null` on the last page. */
  next_cursor: string | null;
}

export interface Analytics {
  days: 7 | 30 | 90;
  clicks: number;
  previous_period_clicks: number;
  by_day: { day: string; clicks: number; ios: number; android: number; desktop: number; other: number }[];
  devices: { ios: number; android: number; desktop: number; other: number };
  /** In-app browsers by name; `null` is a normal browser or a typed link. */
  sources: { name: string | null; clicks: number }[];
  countries: { code: string; clicks: number }[];
  top_links: { path: string; clicks: number; previous_period_clicks: number; by_day: number[] }[];
  updated_at: string;
}

export type ErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "method_not_allowed"
  | "invalid_json"
  | "invalid_request"
  | "conflict"
  | "harmful_url"
  | "too_large"
  | "rate_limited"
  | "unavailable"
  | "internal";
