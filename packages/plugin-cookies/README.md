# Lucid CMS - Cookies Plugin

> The official cookie consent plugin for Lucid

> **Experimental:** this package is new and may have breaking changes in any release, including minor ones. Check the changelog before you upgrade.

Manage your website's cookie banner, preferences and declared cookies in Lucid, and keep a record of each visitor's decision.

## Installation

```bash
npm install @lucidcms/cookies
```

## Setup

Add the plugin to your Lucid config.

```typescript
import { cookies } from "@lucidcms/cookies";
import { defineConfig } from "@lucidcms/core";
import { node } from "@lucidcms/node";
import { sqlite } from "@lucidcms/sqlite";

export default defineConfig({
  runtime: node,
  db: sqlite,
  config: () => ({
    url: "https://cms.example.com",
    plugins: [cookies()],
  }),
});
```

Run `lucidcms migrate`, then fill in **Cookie Consent** in the admin. Its preview shows the banner and preferences as you edit them.

## Configuration

| Property                  | Type                                           | Description                                                               |
| ------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------- |
| `localized`               | `CollectionLocalizationConfig`                 | Translate the banner's text and the cookie list. Defaults to `false`.     |
| `publishing`              | `CollectionPublishingOptions`                  | Environments, review and workflow for the settings, as on any collection. |
| `group`                   | `CollectionGroupOptions`                       | Navigation group. Defaults to a Privacy group.                            |
| `recording`               | `boolean \| object`                            | Records visitors' decisions. Off by default.                              |
| `recording.enabled`       | `boolean`                                      | `false` stops new records while existing ones still expire and export.    |
| `recording.retentionDays` | `number`                                       | Days to keep records. Defaults to 180.                                    |
| `recording.rateLimit`     | `false \| { limit: number; windowMs: number }` | Records per IP address. Defaults to 30 a minute. Needs a KV adapter.      |

## Cookies and consent

Editors list the cookies your site sets under categories. Your site's code reads each category's key, such as `analytics`, and the key `essential` marks cookies that are always active. Raise **Consent version** when the cookies or their purposes change, and returning visitors are asked to choose again.

## Showing the banner

The settings are data, and your website writes the banner's markup. Read them with `toolkit.cookies.getSettings({ locale })` on your server, or `GET /api/v1/content/e/cookies/settings?locale=<locale>` from anywhere. `policy` holds the banner's text and each category with its cookies, and `recording` holds what a decision is recorded with.

[`@lucidclient/cookie-controller`](https://www.npmjs.com/package/@lucidclient/cookie-controller) shows a banner and preferences from your own markup, and holds back scripts until visitors consent. Hand your browser script the settings the page was drawn with, such as in a JSON script tag, then start the controller and post each decision to `recording.endpoint`:

```typescript
import cookieController from "@lucidclient/cookie-controller";

const { policy, recording } = settings;

cookieController.init({
  policyVersion: policy.consentVersion,
  cookies: Object.fromEntries(
    policy.categories.map(({ key, cookies }) => [
      key,
      cookies.map(({ name }) => name),
    ]),
  ),
  onConsentChange: (decision) => {
    if (!recording || decision.type === "load") return;
    fetch(recording.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: crypto.randomUUID(),
        consentId: decision.uuid,
        action: decision.type,
        categories: Object.fromEntries(
          decision.categories.map(({ category, consented }) => [
            category,
            consented,
          ]),
        ),
        token: recording.token,
      }),
    }).catch(console.error);
  },
});
```

## Recording decisions

Set `recording: true` to keep a record of each decision, with the policy the visitor saw. Records hold no IP addresses or user agents, and are deleted after `retentionDays`. Export them as CSV from the Cookie Consent sidebar.

The settings' `recording` then holds an `endpoint` and a `token`. Post each decision there as JSON, and a stored one returns 204:

| Field        | Value                                                                                     |
| ------------ | ----------------------------------------------------------------------------------------- |
| `eventId`    | A new UUID for each decision. A decision sent twice with the same ID is stored once.      |
| `consentId`  | A UUID kept for the visitor, shared by all their decisions.                               |
| `action`     | `accept`, `reject`, `save` or `update`.                                                   |
| `categories` | Every category's key, plus `essential` (always true), with whether the visitor consented. |
| `token`      | `recording.token` as given. It holds the signed policy the page showed.                   |
