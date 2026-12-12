# Lucid CMS - Cloudflare Runtime

> The official Cloudflare runtime for Lucid CMS

The Lucid CMS Cloudflare Workers runtime allows you to deploy your CMS to Cloudflare's edge computing platform. This is ideal for globally distributed applications that need low latency and high performance.

Using this runtime is by far the simplest way to deploy Lucid CMS.

## One-click Deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/buildlucid/lucid-cms/tree/master/templates/cloudflare-deploy)

Use the Cloudflare deploy template to deploy a Lucid CMS Worker with Postgres through Hyperdrive, KV, R2, and the Pages plugin.

## Installation

```bash
npm install @lucidcms/cloudflare
```

## Setup

Use the Cloudflare runtime in your `lucid.config.ts` file.

```typescript
import { cloudflare } from "@lucidcms/cloudflare";
import { defineConfig } from "@lucidcms/core";
import { libsql } from "@lucidcms/libsql";

export default defineConfig({
  runtime: cloudflare,
  db: libsql,
  config: () => ({
    url: "https://cms.example.com",
    // ...other config
  }),
});
```

### Configuration

The `cloudflare` function accepts a single parameter, `options`, which is either an optional object or a callback that receives Lucid's resolved env object.

| Property   | Type                                                                           | Description                                                                                                                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server`   | `{ port?: number; hostname?: string }`                                         | Listen options for `lucidcms dev` and `lucidcms preview`. A deployed Worker ignores them                                                                                                                                              |
| `bindings` | `object`                                                                       | Explicit Cloudflare bindings to generate or override. Passing `true` for a binding uses Lucid's default binding name                                                                                                                  |
| `cache`    | `boolean`                                                                      | Serves public media from [Workers Cache](https://developers.cloudflare.com/workers/cache/). See [Media Caching](#media-caching)                                                                                                       |
| `worker`   | `{ name?: string; compatibilityDate?: string; compatibilityFlags?: string[] }` | The Worker's name, compatibility date and flags. The name defaults to the package name and the compatibility date to Lucid's tested `2026-12-08`. With a `cloudflare.config.ts`, its own name and compatibility date are used instead |

```typescript
export default defineConfig({
  runtime: cloudflare((env) => ({
    server: {
      port: Number(env.PORT ?? 6543),
    },
  })),
  db: libsql,
  config: () => ({
    url: "https://cms.example.com",
    // ...other config
  }),
});
```

## Development, Builds and Deploys

Lucid runs on Vite. The runtime's Vite integration uses the [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/), so `lucidcms dev` runs Lucid's Worker in workerd with local bindings. Local state, such as KV and R2 data, lives in `.cloudflare/state`, and the dev server links to Cloudflare's Local Explorer for browsing it.

To open the dev server on another device, such as a phone, run `lucidcms dev --tunnel`. Anyone with its public Quick Tunnel URL can reach it for an hour, or longer if you press `a` and Enter. Links built from your config's `url`, such as media URLs, still point at `url`, and agent chats don't stream, as Quick Tunnels don't support server-sent events.

`lucidcms build` writes the Worker and the admin to `.cloudflare/output`. Deploy that output with Cloudflare's [`cf` CLI](https://developers.cloudflare.com/cf/):

```bash
lucidcms build && cf deploy --prebuilt
```

With `observability` enabled in `cloudflare.config.ts`, the build emits the Worker's source maps and `cf deploy` uploads them, so deployed errors point at your source.

Use `lucidcms dev` and `lucidcms build` rather than `cf dev` and `cf build`. `cf` doesn't recognize Lucid projects, so it would run Vite without Lucid.

Lucid passes its Worker, bindings, [agent run Durable Object](#agent-runs), cron trigger and the variables from your `env` schema to the plugin. Add a `cloudflare.config.ts` only for settings Lucid doesn't manage, such as a Hyperdrive binding.

## Database

Lucid needs a database with transactions. On Workers, use Postgres through [Hyperdrive](https://developers.cloudflare.com/hyperdrive/), declared in `cloudflare.config.ts`:

```typescript
// cloudflare.config.ts
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "my-lucid-site",
    env: {
      LUCID_DB: bindings.hyperdrive({
        id: "HYPERDRIVE_ID",
        dev: {
          connectionString: "postgres://postgres:postgres@localhost:5432/lucid",
        },
      }),
    },
  },
});
```

```typescript
import { cloudflare } from "@lucidcms/cloudflare";
// lucid.config.ts
import { defineConfig } from "@lucidcms/core";
import { postgres } from "@lucidcms/postgres";
import z from "zod";

export const env = z.object({
  LUCID_DB: z.object({ connectionString: z.string() }),
});

export default defineConfig({
  runtime: cloudflare,
  db: postgres((env) => ({ url: env.LUCID_DB.connectionString })),
  config: () => ({
    url: "https://cms.example.com",
    // ...other config
  }),
});
```

Commands connect through the binding's local connection string. To migrate another database, such as production, set `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_LUCID_DB` for that command:

```bash
CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_LUCID_DB="postgres://..." lucidcms migrate --yes
```

`--yes` accepts warning-level work such as core or plugin migrations. Destructive collection changes still fail unless you deliberately rerun with `--allow-destructive`, which also implies `--yes`.

## Commands

Commands such as `migrate`, `migrate:status`, `sync`, `seed`, `jobs:run` and plugin commands such as `site:build` run inside the Worker, through a short-lived dev server. They use the same bindings and local state as `lucidcms dev`, and can run while it does.

To use the deployed resources behind Lucid's bindings, such as KV and R2, pass `--remote` to `lucidcms dev` or a command:

```bash
lucidcms seed --all --remote
```

The database isn't one of Lucid's bindings, so `--remote` doesn't change which database a command uses. See [Database](#database) for running migrations against production.

In Astro projects, commands run through Astro's Vite config instead, so they use Astro's Cloudflare adapter, its options, such as `persistState`, and the bindings in `cloudflare.config.ts`, the same as `astro dev`. `--remote` isn't supported there. Set `dev: { remote: true }` on bindings in `cloudflare.config.ts` instead.

## Astro

Astro's Cloudflare adapter reads its Worker from `cloudflare.config.ts` alone. Wrap the Worker in `withLucid`, which adds Lucid's Worker entry around Astro's, its cron and queue triggers, the [agent run Durable Object](#agent-runs), and the bindings and secrets Lucid's adapters and plugins declare:

```typescript
// cloudflare.config.ts
import { withLucid } from "@lucidcms/cloudflare/config";
import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: withLucid({
    name: "my-site",
    compatibilityDate: "2026-12-08",
    env: {
      LUCID_DB: bindings.hyperdrive({ id: "HYPERDRIVE_ID" }),
    },
  }),
});
```

Lucid's Worker entry runs Astro's Worker alongside Lucid's job scheduler and plugins' event handlers, such as the queue consumer, and exports the agent run Durable Object. The Worker's own settings and bindings come first. If you use a custom Worker, such as one adding its own `queue` handler, name its module in `entrypoint` and Lucid wraps that instead. Deploy with `cf deploy`, which builds the project with `astro build`.

## Bindings

Cloudflare-aware Lucid packages can ask the runtime to generate their bindings. For example, `cloudflareKv()`, `cloudflareR2()`, `cloudflareQueues()`, `cloudflareImages()`, and `cloudflareEmail()` generate the matching KV, R2, Queue, Images, and Send Email bindings with Lucid's convention names. Plugins can also declare queues the Worker only consumes, such as Cloudflare Email's delivery events, and each queue's batches go to its plugin's handler. Pass binding/resource details to the plugin or adapter that owns the feature:

```typescript
import { cloudflare } from "@lucidcms/cloudflare";
import { cloudflareR2 } from "@lucidcms/cloudflare-r2";
import { defineConfig } from "@lucidcms/core";
import { libsql } from "@lucidcms/libsql";

export default defineConfig({
  runtime: cloudflare,
  db: libsql,
  config: () => ({
    url: "https://cms.example.com",
    plugins: [
      cloudflareR2({
        bucketName: "lucid-media",
      }),
    ],
  }),
});
```

Use `bindings` when you want the runtime to force or override generated binding details:

```typescript
export default defineConfig({
  runtime: cloudflare({
    bindings: {
      images: true,
      kv: true,
      r2: {
        binding: "MEDIA",
        bucketName: "lucid-media",
      },
    },
  }),
  db: libsql,
  config: () => ({
    url: "https://cms.example.com",
    // ...other config
  }),
});
```

## Agent Runs

Agent runs execute in a Durable Object, one per run, rather than in the request or job that starts them. A run keeps going when the person who started it closes the chat, and everyone watching it streams its live events from the object. An alarm runs each part of a long run, and Cloudflare retries it if it fails.

Lucid exports the object from its Worker entry as `LucidAgentRuns`, with SQLite storage, and binds it as `LUCID_AGENT_RUNS`. It's declared even when you have no agents, so removing them later never needs a `deleted` export. If `cloudflare.config.ts` declares the binding or the export itself, Lucid leaves that one as it is.

## Media Storage

Due to the nature of Cloudflare Workers, they don't support file system operations. Because of this, you'll want to avoid the [LocalStorage](https://lucidjs.build/en/cms/docs/plugins/localstorage) plugin. For Cloudflare R2 bindings, we recommend the [Cloudflare R2](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-r2) plugin. For other object stores, the [S3](https://lucidjs.build/en/cms/docs/plugins/s3) plugin remains the generic option.

```typescript
import { cloudflare } from "@lucidcms/cloudflare";
import { cloudflareR2 } from "@lucidcms/cloudflare-r2";
import { defineConfig } from "@lucidcms/core";
import { libsql } from "@lucidcms/libsql";

export default defineConfig({
  runtime: cloudflare,
  db: libsql,
  config: () => ({
    url: "https://cms.example.com",
    plugins: [
      cloudflareR2({
        bucketName: "lucid-media",
      }),
    ],
  }),
});
```

## Media Streaming

Media is streamed through Lucid's `cdn` endpoint, including preset-driven image processing and fallback images. Sharp cannot run inside a deployed Worker, so use the first-party [Cloudflare Images plugin](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-images) for on-demand processing:

```typescript
import { cloudflareImages } from "@lucidcms/cloudflare-images";

export default defineConfig({
  runtime: cloudflare,
  db: libsql,
  config: () => ({
    url: "https://cms.example.com",
    plugins: [cloudflareImages()],
  }),
});
```

### Media Caching

Set `cache: true` to serve public media from Cloudflare's [Workers Cache](https://developers.cloudflare.com/workers/cache/) without running the Worker. Lucid turns it on for the Worker and caches public files, originals and processed images, for five minutes. Any media change purges them, and each deploy starts with an empty cache unless `cloudflare.config.ts` sets `cache.crossVersionCache`. Every other Lucid response, including private and binned media, stays out of the cache. Turn caching on with this option rather than in `cloudflare.config.ts`, which wouldn't keep Lucid's other responses out.

```typescript
export default defineConfig({
  runtime: cloudflare({ cache: true }),
  // ...
});
```

Caching only runs once deployed. It isn't supported on content Workers or with a framework host such as Astro yet. A purge Cloudflare refuses twice, such as when rate limited, or one from an agent run's Durable Object, which can't reach the Worker's cache, leaves files cached until they expire.

## Sending Emails

For sending emails in Cloudflare Workers, the best first-party solution we have currently is to use our [Resend](https://lucidjs.build/en/cms/docs/plugins/resend) plugin. If you'd like to use a different email service, you'll need to implement your own email sending logic. You can find out more information on how to do this on the [Configuring Lucid CMS](https://lucidjs.build/en/cms/docs/configuration/configuring-lucid-cms) page.
