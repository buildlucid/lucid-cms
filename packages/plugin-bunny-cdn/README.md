# Lucid CMS - Bunny CDN Plugin

> The official Bunny CDN plugin for Lucid

> **Experimental:** this package is new and may have breaking changes in any release, including minor ones. Check the changelog before you upgrade.

Serves your public media through a [Bunny](https://bunny.net/cdn/) pull zone in front of Lucid. Public media URLs use the pull zone's hostname, and Lucid purges the pull zone whenever media changes, such as when a file is replaced, made private or binned.

## Installation

```bash
npm install @lucidcms/bunny-cdn
```

## Setup

Create a pull zone whose origin is your CMS URL, such as `https://cms.example.com`, and optionally give it a custom hostname. Then add the plugin with the pull zone's hostname and ID, and your account API key.

```typescript
import { bunnyCdn } from "@lucidcms/bunny-cdn";
import { defineConfig } from "@lucidcms/core";
import { node } from "@lucidcms/node";
import { sqlite } from "@lucidcms/sqlite";

export default defineConfig({
  runtime: node,
  db: sqlite,
  config: (env) => ({
    url: "https://cms.example.com",
    plugins: [
      bunnyCdn({
        hostname: "media.example.com",
        pullZoneId: env.BUNNY_PULL_ZONE_ID,
        apiKey: env.BUNNY_API_KEY,
      }),
    ],
  }),
});
```

## Configuration

| Property     | Type               | Description                                            |
| ------------ | ------------------ | ------------------------------------------------------ |
| `hostname`   | `string`           | The pull zone's hostname, such as `media.example.com`  |
| `pullZoneId` | `string \| number` | The pull zone's ID                                     |
| `apiKey`     | `string`           | Your Bunny account API key, which purges the pull zone |

## Pull zone settings

- Keep query strings in the cache key, as image presets use them.
- Add an edge rule that blocks every path except `/cdn/*`, so the pull zone only serves media.
- Don't turn on Perma-Cache, which tag purges can't reach.

Private media stays on your CMS URL, behind Lucid's access checks.
