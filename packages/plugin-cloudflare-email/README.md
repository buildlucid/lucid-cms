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

| Property                 | Type       | Description                                                           |
| ------------------------ | ---------- | --------------------------------------------------------------------- |
| `binding`                | `string`   | The Send Email binding name. Defaults to `LUCID_EMAIL`                |
| `allowedSenderAddresses` | `string[]` | Restricts the binding to these sender addresses, such as `email.from` |

## Local development

`lucidcms dev` doesn't send real email. The local binding saves each email's HTML and text to temporary files, with attachments saved as base64 text, and logs where they are. Pass `--remote` to send through Cloudflare instead.

## Attachments

The binding takes file contents rather than URLs, so the plugin downloads each attachment before sending. A send fails if an attachment can't be downloaded within 15 seconds. Cloudflare limits a whole message to 25 MiB, so the plugin stops downloading once attachments pass that size.

## Delivery status

Emails show as sent once Cloudflare accepts them. The plugin doesn't track later delivery, bounces or complaints yet.
