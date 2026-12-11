// Expo config plugin for Nolmu: registers the app's Nolmu domains as iOS associated domains and Android
// verified App Links. Usage in app.json: "plugins": [["@nolmu/react-native", { "subdomain": "brewbird" }]]
"use strict";

const SUBDOMAIN = /^[a-z0-9-]{3,40}$/;

/**
 * @param {import('@expo/config-types').ExpoConfig} config
 * @param {{ subdomain: string, customDomains?: string[] }} props
 */
function withNolmu(config, props) {
  const subdomain = String((props && props.subdomain) || "").toLowerCase().trim();
  if (!SUBDOMAIN.test(subdomain))
    throw new Error('@nolmu/react-native: set the plugin\'s "subdomain", for example ["@nolmu/react-native", { "subdomain": "brewbird" }].');
  const custom = ((props && props.customDomains) || []).map((d) => String(d).toLowerCase().trim()).filter(Boolean);
  for (const d of custom)
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) || d.includes("*"))
      throw new Error(`@nolmu/react-native: "${d}" isn't a domain name. List exact domains, never wildcards.`);
  const hosts = [`${subdomain}.nolmu.link`, `${subdomain}.nlmu.link`, ...custom];

  // iOS: applinks entries, kept alongside any the app already has
  config.ios = config.ios || {};
  const domains = new Set(config.ios.associatedDomains || []);
  for (const h of hosts) domains.add(`applinks:${h}`);
  config.ios.associatedDomains = [...domains];

  // Android: one verified https filter for the Nolmu hosts, replacing an earlier one from this plugin
  config.android = config.android || {};
  const filters = (config.android.intentFilters || []).filter(
    (f) => !(f.data && [].concat(f.data).some((d) => d && typeof d.host === "string" && /\.(nolmu|nlmu)\.link$/.test(d.host))),
  );
  filters.push({
    action: "VIEW",
    autoVerify: true,
    data: hosts.map((host) => ({ scheme: "https", host })),
    category: ["BROWSABLE", "DEFAULT"],
  });
  config.android.intentFilters = filters;
  return config;
}

module.exports = withNolmu;
