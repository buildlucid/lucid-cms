# Lucid CMS - Cloudflare R2 Plugin

> The official Cloudflare R2 plugin for Lucid

This plugin registers a Lucid media storage adapter using a Cloudflare R2 binding. It can optionally fall back to S3-compatible HTTP signing when you want direct browser uploads instead of proxying uploads through the Worker.

## Installation

```bash
npm install @lucidcms/cloudflare-r2 zod
```

## Setup

```ts
import { cloudflare } from "@lucidcms/cloudflare";
import { cloudflareR2 } from "@lucidcms/cloudflare-r2";
import { defineConfig } from "@lucidcms/core";
import { libsql } from "@lucidcms/libsql";
import z from "zod";

export const env = z.object({
  LIBSQL_URL: z.string(),
  LIBSQL_AUTH_TOKEN: z.string().optional(),
});

export default defineConfig({
  runtime: cloudflare,
  db: libsql,
  config: (env) => ({
    url: "https://cms.example.com",
    plugins: [
      cloudflareR2({
        bucketName: "lucid-media",
      }),
    ],
  }),
});
```

## Configuration

| Property     | Type     | Description                                                                  |
| ------------ | -------- | ---------------------------------------------------------------------------- |
| `binding`    | `string` | Cloudflare R2 binding name. Defaults to `LUCID_MEDIA_BUCKET`                 |
| `bucketName` | `string` | R2 bucket name. Defaults to a generated name based on the Worker and binding |
| `http`       | `object` | Optional S3-compatible HTTP fallback for direct browser uploads/downloads    |
| `upload`     | `object` | Optional default R2 HTTP metadata, custom metadata, and storage class        |

### http

Signs S3 API requests with an R2 API token so browsers upload and download directly. Set `bucketName` too, so the binding and the signed requests use the same bucket.

```ts
cloudflareR2({
  bucketName: "lucid-media",
  http: {
    endpoint: `https://${env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    bucket: "lucid-media",
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  },
});
```

| Property          | Type     | Description                                      |
| ----------------- | -------- | ------------------------------------------------ |
| `endpoint`        | `string` | R2's S3 API endpoint for your account            |
| `bucket`          | `string` | The R2 bucket name, the same as `bucketName`     |
| `accessKeyId`     | `string` | R2 API token access key ID                       |
| `secretAccessKey` | `string` | R2 API token secret access key                   |
| `sessionToken`    | `string` | Optional session token for temporary credentials |

## Bucket Configuration

When using the optional HTTP fallback, direct browser uploads need an R2 CORS policy that allows `PUT` requests and the upload metadata headers. Expose the `ETag` response header if possible so the admin UI can complete multipart uploads without an extra server-side reconciliation request.
