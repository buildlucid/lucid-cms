# Lucid CMS - Bunny Stream Plugin

> The official Bunny Stream plugin for Lucid

> **Experimental:** this package is new and may have breaking changes in any release, including minor ones. Check the changelog before you upgrade.

Stores your videos in a [Bunny Stream](https://bunny.net/stream/) library, which encodes them and streams them as HLS. Other media keeps going to your other storage adapter, such as S3 or R2, so add this plugin alongside one.

## Installation

```bash
npm install @lucidcms/bunny-stream
```

## Setup

Create a video library in the Bunny dashboard. From its API page, manage its pull zone and turn on token authentication under Security. Then add the plugin with the library's ID, API key and CDN hostname from its API page, and the pull zone's URL token authentication key. The token authentication key on the library's own Security page is for Bunny's embed player, so it won't work. Leave "Block direct URL file access" off on that page, as it refuses requests without a referrer, such as opened links, downloads, Lucid's own requests and Apple devices. Lucid signs every URL instead.

```typescript
import { bunnyStream } from "@lucidcms/bunny-stream";
import { defineConfig } from "@lucidcms/core";
import { node } from "@lucidcms/node";
import { s3 } from "@lucidcms/s3";
import { sqlite } from "@lucidcms/sqlite";

export default defineConfig({
  runtime: node,
  db: sqlite,
  config: (env) => ({
    url: "https://cms.example.com",
    media: {
      limits: { uploadBytesByType: { video: 5 * 1024 * 1024 * 1024 } },
    },
    plugins: [
      s3({/* ... */}),
      bunnyStream({
        libraryId: env.BUNNY_STREAM_LIBRARY_ID,
        apiKey: env.BUNNY_STREAM_API_KEY,
        cdnHostname: env.BUNNY_STREAM_CDN_HOSTNAME,
        readOnlyApiKey: env.BUNNY_STREAM_READ_ONLY_API_KEY,
        tokenAuthKey: env.BUNNY_STREAM_TOKEN_AUTH_KEY,
      }),
    ],
  }),
});
```

Videos upload straight from the browser to Bunny, so `media.limits.uploadBytesByType.video` can be much larger than your other limits.

## Configuration

| Property         | Type      | Description                                                                |
| ---------------- | --------- | -------------------------------------------------------------------------- |
| `libraryId`      | `string`  | The video library's ID                                                     |
| `apiKey`         | `string`  | The video library's API key                                                |
| `cdnHostname`    | `string`  | The library's CDN hostname, such as `vz-abc123-456.b-cdn.net`              |
| `readOnlyApiKey` | `string`  | Optional. The library's read-only API key, which checks its webhooks       |
| `tokenAuthKey`   | `string`  | The pull zone's URL token authentication key                               |
| `originals`      | `boolean` | Set when the library keeps and exposes original files. Defaults to `false` |

## Encoding

A new video shows as processing until Bunny finishes encoding it. Set `readOnlyApiKey` and point the library's webhook at `https://cms.example.com/api/v1/bunny-stream/webhook` to hear straight away. Without the webhook, Lucid checks processing videos every 5 minutes. A video that fails to encode is marked as failed and its uploader is notified.

## Playback

Each video's `sources` lists its HLS playlist first, then its MP4 fallbacks when the library makes them, all as Lucid URLs. HLS plays natively in Safari and recent Chrome; use a player such as [hls.js](https://github.com/video-dev/hls.js) for other browsers. A video's poster is set in Lucid, as Bunny's own thumbnail isn't used.

## Private videos

Every video plays through Lucid's `/cdn` route, which checks the video can be seen and redirects to a signed URL that works for a few hours. Making a video private or moving it to the bin stops new links straight away.

## Downloads

A video's own URL, downloads and exports use its original with `originals: true`, or else its largest MP4 fallback. Without either they answer 404, and the video plays only from its `sources`. Share links need `originals: true`. Downloads open the video, as Bunny serves files to play.
