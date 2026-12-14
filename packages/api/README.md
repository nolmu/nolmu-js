# @nolmu/api

A typed client for the [Nolmu](https://nolmu.com) REST API, for your server. Create a deep link for every
invite, product or campaign the moment it exists, and read click analytics.

**Status:** 0.1.0, the first public release. Field names follow the API exactly, and the API may still
change before 1.0.

```bash
npm install @nolmu/api
```

```ts
import { Nolmu } from "@nolmu/api";

const nolmu = new Nolmu(); // reads NOLMU_API_KEY

const link = await nolmu.links.create({
  app_path: "invite",
  params: { from: "ana" },
  preview: { title: "Ana invited you to Brewbird" },
});
console.log(link.url); // https://brewbird.nolmu.link/k7m2qxa
```

Make a key in the [dashboard](https://app.nolmu.com) on your app's **API keys** page. Each key belongs to
one app and has a role: Viewer, Editor or Admin. Keep keys on your server. The SDK throws if it finds
itself in a web page.

## What it covers

| Call | Does |
| --- | --- |
| `links.create(link)` | Create a link; without `path`, a short random one |
| `links.get(path)` | One link |
| `links.update(path, changes)` | Change a link, or turn it off with `{ disabled: true }` |
| `links.delete(path)` | Delete a link |
| `links.list({ limit, cursor })` | One page of links |
| `links.listAll()` | Every link, page by page: `for await (const l of nolmu.links.listAll())` |
| `app.get()` / `app.update(changes)` | The app's details (update needs an Admin key) |
| `analytics.get({ days: 7 \| 30 \| 90 })` | Clicks by day, device, source, country and link |

Full reference: https://docs.nolmu.com/docs/api

## Errors

A failed call throws `NolmuError`. It has `status`, a `code` (such as `conflict` or `invalid_request`),
`field` when one field is at fault, and a plain-English `message`.

```ts
import { NolmuError } from "@nolmu/api";

try {
  await nolmu.links.create({ path: "/winter" });
} catch (err) {
  if (err instanceof NolmuError && err.code === "conflict") {
    // the link already exists
  } else throw err;
}
```

Rate limits (`429`), network errors and server errors are retried twice with backoff. A `create` without a
`path` is never retried once it may have reached Nolmu, so it can't make two links.

## Options

```ts
new Nolmu({
  apiKey: "nolmu_sk_…", // default: process.env.NOLMU_API_KEY
  timeout: 30_000,      // ms
  maxRetries: 2,
  fetch,                // a custom fetch
});
```

Runs on Node 18 or later, Deno, Bun and Cloudflare Workers, with no dependencies. To open links inside a
mobile app, use [`@nolmu/react-native`](https://www.npmjs.com/package/@nolmu/react-native) or the
[Flutter SDK](https://pub.dev/packages/nolmu) instead.

## Support and security

Questions and bugs: [GitHub issues](https://github.com/nolmu/nolmu-js/issues) or support@nolmu.com.
Report security problems privately to support@nolmu.com (see https://nolmu.com/security).

## License

Released under the [MIT License](https://github.com/nolmu/nolmu-js/blob/main/packages/api/LICENSE).
Copyright (c) 2026 Tahir Alvi (Nolmu).

You can use, change and ship this package in free and commercial software. If you share the source or a
modified copy, keep the copyright notice and the license text with it. The software comes with no
warranty.

The license covers this code only. It gives no rights to the Nolmu name or logo, and the Nolmu service it
connects to is covered by the [Terms of Service](https://nolmu.com/terms).
