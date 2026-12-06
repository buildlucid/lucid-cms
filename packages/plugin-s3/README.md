# Lucid CMS - S3 Plugin

> The official S3 plugin for Lucid

The Lucid CMS S3 plugin registers a media storage adapter for streaming, uploading, updating, and deleting media in any S3-compatible storage service. This plugin supports AWS S3, Cloudflare R2, and other S3-compatible providers.

## Installation

```bash
npm install @lucidcms/s3
```

## Setup

To use the S3 plugin, you need to add it to your Lucid CMS config file. You'll need to provide your S3 endpoint, bucket name, and access keys.

```typescript
import { defineConfig } from "@lucidcms/core";
import { node } from "@lucidcms/node";
import { s3 } from "@lucidcms/s3";
import { sqlite } from "@lucidcms/sqlite";

export default defineConfig({
  runtime: node,
  db: sqlite,
  config: (env) => ({
    url: "https://cms.example.com",
    plugins: [
      s3({
        endpoint: env.S3_ENDPOINT,
        bucket: env.S3_BUCKET,
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      }),
    ],
  }),
});
```

## Configuration

This plugin offers the following configuration options to control S3 storage behavior.

| Property          | Type     | Description                                                 |
| ----------------- | -------- | ----------------------------------------------------------- |
| `endpoint`        | `string` | The S3 endpoint URL                                         |
| `bucket`          | `string` | The name of your S3 bucket                                  |
| `accessKeyId`     | `string` | Your S3 access key ID                                       |
| `secretAccessKey` | `string` | Your S3 secret access key                                   |
| `sessionToken`    | `string` | Optional session token for temporary credentials            |
| `region`          | `string` | Optional signing region. Detected for AWS and Cloudflare R2 |

### endpoint

The S3 endpoint URL for your storage provider. This will vary depending on your provider, please refer to their documentation for the correct endpoint.

### bucket

The name of your S3 bucket where media files will be stored.

### region

The region requests are signed for. AWS endpoints use the region in their hostname and Cloudflare R2 uses `auto`. Other providers default to `us-east-1`, so set it when your provider expects another region.

## Bucket Configuration

Lucid CMS uploads media from the client using upload sessions. Single-upload sessions and resumable multipart upload parts are signed by the S3 adapter, so your bucket CORS policy must allow `PUT` requests, along with the `Content-Type`, `Origin`, and `x-amz-meta-*` headers.
Expose the `ETag` response header if possible so the admin UI can complete multipart uploads without an extra server-side reconciliation request.

### Example Cloudflare R2 CORS Policy

```json
[
  {
    "AllowedOrigins": ["YOUR_CMS_ORIGIN_URL"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Origin", "Content-Type", "x-amz-meta-*"],
    "ExposeHeaders": ["ETag"]
  }
]
```
