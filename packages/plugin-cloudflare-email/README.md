# Lucid CMS - Cloudflare Email Plugin

> The official Cloudflare Email Service plugin for Lucid

> **Experimental:** this package is new and may have breaking changes in any release, including minor ones. Check the changelog before you upgrade.

Sends Lucid's emails through [Cloudflare Email Service](https://developers.cloudflare.com/email-service/) with a Workers binding, so there's no API key to store. It needs the Cloudflare runtime, and Cloudflare Email Sending is in beta.

## Installation

```bash
npm install @lucidcms/cloudflare-email
```

## Setup

Add your sending domain to Email Sending in the Cloudflare dashboard. The domain must use Cloudflare DNS, and sending to addresses you haven't verified needs the Workers Paid plan. Then add the plugin and set `email.from` to an address on that domain.

```typescript
import { cloudflare } from "@lucidcms/cloudflare";
import { cloudflareEmail } from "@lucidcms/cloudflare-email";
import { defineConfig } from "@lucidcms/core";
import { libsql } from "@lucidcms/libsql";

export default defineConfig({
  runtime: cloudflare,
  db: libsql,
  config: () => ({
    url: "https://cms.example.com",
    email: {
      from: {
        email: "hello@example.com",
        name: "Example",
      },
    },
    plugins: [cloudflareEmail()],
  }),
});
```

The plugin adds a Send Email binding named `LUCID_EMAIL` to the Worker.

## Configuration

| Property                 | Type             | Description                                                            |
| ------------------------ | ---------------- | ---------------------------------------------------------------------- |
| `binding`                | `string`         | The Send Email binding name. Defaults to `LUCID_EMAIL`                 |
| `allowedSenderAddresses` | `string[]`       | Restricts the binding to these sender addresses, such as `email.from`  |
| `events`                 | `true \| object` | Records delivery events. Pass `{ queueName }` to name the events queue |

## Local development

`lucidcms dev` doesn't send real email. The local binding saves each email's HTML and text to temporary files, with attachments saved as base64 text, and logs where they are. Pass `--remote` to send through Cloudflare instead.

## Reply addresses

The binding takes one reply address, so a send with more than one `replyTo` address fails.

## Attachments

The binding takes file contents rather than URLs, so the plugin downloads each attachment before sending. A send fails if an attachment can't be downloaded within 15 seconds. Cloudflare limits a whole message to 25 MiB, so the plugin stops downloading once attachments pass that size.

## Delivery status

Emails show as sent once Cloudflare accepts them. Set `events: true` to also record when they're delivered, delayed, bounced, failed or marked as spam. Cloudflare publishes these events to a queue, which the plugin adds to the Worker as `<worker name>-lucid-email-events`. After deploying, subscribe the queue to your sending domain's events once:

```bash
npx wrangler queues subscription create <worker name>-lucid-email-events \
  --source email.sending \
  --events message.delivered,message.deferred,message.bounced,message.failed,message.rejected,message.complained \
  --zone-id <zone id> \
  --domain <sending domain>
```

This uses Wrangler, as the `cf` CLI can't subscribe to Email Sending events yet.

Each recipient gets their own status, with bounce and failure reasons, and the email shows the most pressing status among its `to` recipients. Events that still match no send after Cloudflare's retries are dropped, and local development has no events.
