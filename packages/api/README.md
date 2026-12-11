# @nolmu/api

The [Nolmu](https://nolmu.com) REST API from your server, typed. Create a link for every invite, product or
campaign the moment it exists, and read click analytics.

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

Make a key in the [dashboard](https://app.nolmu.com) on your app's **API keys** page. Keys belong to one app
and have a role: Viewer, Editor or Admin. Keep keys on your server: the SDK refuses to run in a web page.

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

Field names match the API exactly. Full reference: https://docs.nolmu.com/docs/api

## Errors

Failed calls throw `NolmuError` with `status`, `code` (such as `conflict` or `invalid_request`), `field`
when one field is at fault, and a plain-English `message`.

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

Rate limits (`429`), network errors and server errors are retried twice with backoff. A `create` without
a `path` is never retried after it may have reached Nolmu, so it can't make two links.

## Options

```ts
new Nolmu({
  apiKey: "nolmu_sk_…", // default: process.env.NOLMU_API_KEY
  timeout: 30_000,      // ms
  maxRetries: 2,
  fetch,                // a custom fetch
});
```

Runs on Node 18 or later, Deno, Bun and Cloudflare Workers. No dependencies.

## License

MIT
