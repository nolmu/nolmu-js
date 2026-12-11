// Recognising Nolmu links. Pure functions, no React Native: shared by the client and the tests.

/** The domains Nolmu serves app links on. */
export const NOLMU_DOMAINS = ["nolmu.link", "nlmu.link"] as const;

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** The subdomain of an https Nolmu link (`brewbird` for brewbird.nolmu.link or brewbird.nlmu.link), else null. */
export function nolmuSubdomain(url: string): string | null {
  const u = parse(url);
  if (!u || u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  for (const domain of NOLMU_DOMAINS) {
    const suffix = `.${domain}`;
    if (host.endsWith(suffix)) {
      const sub = host.slice(0, -suffix.length);
      if (sub && !sub.includes(".")) return sub;
    }
  }
  return null;
}

/**
 * The Nolmu link inside a Google Play install referrer. Nolmu's Play Store links carry
 * `referrer=nolmu_link=<link>`; Play hands back `nolmu_link=https://brewbird.nolmu.link/winter?src=qr`.
 * Returns null for any other referrer, such as Play's own `utm_source=google-play`.
 */
export function linkFromInstallReferrer(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  const key = "nolmu_link=";
  let value: string | null = null;
  if (referrer.startsWith(key)) {
    value = referrer.slice(key.length);
    if (value.startsWith("https%3A")) {
      try {
        value = decodeURIComponent(value);
      } catch {
        return null;
      }
    }
  } else {
    try {
      value = new URLSearchParams(referrer).get("nolmu_link");
    } catch {
      return null;
    }
  }
  return value && nolmuSubdomain(value) ? value : null;
}

/** The first Nolmu link in pasted text, which may hold the link alone or among other words. */
export function linkFromPastedText(text: string): string | null {
  for (const m of text.matchAll(/https:\/\/[^\s<>"]+/g)) {
    if (nolmuSubdomain(m[0])) return m[0];
  }
  return null;
}
