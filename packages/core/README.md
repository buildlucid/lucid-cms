![Lucid CMS](https://github.com/buildlucid/lucid-cms/blob/master/banner.png?raw=true)

[![Tests](https://github.com/buildlucid/lucid-cms/actions/workflows/tests.yml/badge.svg)](https://github.com/buildlucid/lucid-cms/actions/workflows/tests.yml)
[![NPM Version](https://img.shields.io/npm/v/@lucidcms/core/latest.svg)](https://www.npmjs.com/package/@lucidcms/core)
![NPM Downloads](https://img.shields.io/npm/dw/@lucidcms/core)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

---

> [!CAUTION]
> Lucid CMS is currently in alpha. AI access will launch alongside the beta release. Until then, expect breaking changes while APIs and product surfaces are finalized.

---

Lucid CMS is a TypeScript-first headless CMS for teams that need flexible content modeling, polished editorial workflows, and control over where their content platform runs.

Developers get a code-first collection system, typed APIs for consuming content, runtime and database adapters, and plugin support for shaping Lucid around real project needs. For content teams, Lucid provides a modern editing experience with media management, release review, scheduled publishing, localization, and AI content tools.

## ✨ Features

- **Model content your way:** code-defined collections, reusable bricks, custom fields and localization.
- **Manage publishing with confidence:** environments, revisions, workflow stages, release review, approvals, and scheduled publishing.
- **Organize teams:** roles, granular permissions, and integrations.
- **Handle media and email properly:** folders, private media, shareable links, image processing, cropping, email logs, previews, and redaction policies.
- **Extend it for your project:** plugins, service hooks, toolkit, and custom routes let you add content behavior, integrations, and side effects.
- **Choose your infrastructure:** Node.js or Cloudflare Workers, PostgreSQL, LibSQL, SQLite, queues, KV, email, storage.
- **Use AI where it helps:** generate and edit images, generate alt text, and track AI usage.

AI features require a subscription with Lucid. This is planned to become publicly available with the beta release.

## ⚙️ Runtime Adapters

- [Node.js](https://github.com/buildlucid/lucid-cms/tree/master/packages/runtime-node) for traditional servers, VPS deployments, local development, and full Node runtime access.
- [Cloudflare Workers](https://github.com/buildlucid/lucid-cms/tree/master/packages/runtime-cloudflare) for edge deployments through Cloudflare's Vite plugin and `cf` CLI, with generated bindings, scheduled handlers, and queue handlers.

## 💾 Database Adapters

- [PostgreSQL](https://github.com/buildlucid/lucid-cms/tree/master/packages/db-postgres)
- [LibSQL](https://github.com/buildlucid/lucid-cms/tree/master/packages/db-libsql)
- [SQLite](https://github.com/buildlucid/lucid-cms/tree/master/packages/db-sqlite)

## 🔌 First-Party Plugins

- [Pages](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-pages): adds hierarchical documents, slugs, parent pages, computed paths and redirects for website page collections.
- [Filesystem](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-filesystem): stores uploaded media on the local filesystem.
- [S3](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-s3): stores media in AWS S3, Cloudflare R2, or another S3-compatible provider.
- [Cloudflare R2](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-r2): uses a Cloudflare R2 binding with optional S3-compatible HTTP fallback.
- [Sharp](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-sharp): uses Sharp for Lucid's on-demand image processing.
- [Cloudflare Images](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-images): uses the Cloudflare Images binding for on-demand image processing in Workers.
- [Nodemailer](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-nodemailer): sends email through a custom Nodemailer transport.
- [Resend](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-resend): sends email through Resend and supports Resend webhooks for delivery tracking.
- [GitHub Auth](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-github-auth): adds GitHub as an authentication provider.
- [Google Auth](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-google-auth): adds Google as an authentication provider.
- [Microsoft Auth](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-microsoft-auth): adds Microsoft as an authentication provider.
- [Worker Queues](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-worker-queues): registers a Node worker-thread queue adapter for background jobs and scheduled work.
- [Cloudflare Queues](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-queues): registers a Cloudflare Queues adapter.
- [SQLite KV](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-sqlite-kv): registers a local SQLite-backed KV adapter.
- [Redis](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-redis): registers a Redis-backed KV adapter.
- [Cloudflare KV](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-kv): registers a Cloudflare KV adapter.
- [Typesense](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-typesense): indexes collection content with durable jobs, projections and resumable rebuilds.
- [SEO](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-seo): adds SEO fields to your collections, with previews of search results and social media cards.
- [Cloudflare Turnstile](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-turnstile): protects login and other public forms with Cloudflare Turnstile.
- [Google reCAPTCHA](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-google-recaptcha): protects login and other public forms with Google reCAPTCHA.
- [Bunny Stream](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-bunny-stream): stores videos in Bunny Stream, which encodes them for streaming.
- [Bunny CDN](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-bunny-cdn): serves public media through a Bunny pull zone.
- [Cloudflare Email](https://github.com/buildlucid/lucid-cms/tree/master/packages/plugin-cloudflare-email): sends email through a Cloudflare Email Service binding in Workers.

## 🧩 Framework And Client Packages

- [Astro](https://github.com/buildlucid/lucid-cms/tree/master/packages/astro): the official integration for running Lucid alongside Astro.
- [Client](https://github.com/buildlucid/lucid-cms/tree/master/packages/client): typed client for public document, media, and locale endpoints.
- [Rich Text](https://github.com/buildlucid/lucid-cms/tree/master/packages/rich-text): shared Tiptap extensions and rich text conversion utilities.

## 🏁 Getting Started

Follow the [installation guide](https://lucidcms.io/en/cms/docs/getting-started/installation/) for the full setup flow.

For a local Node.js project, the smallest useful setup is typically:

```bash
npm install @lucidcms/core @lucidcms/node @lucidcms/sqlite @lucidcms/filesystem
```

Then create a `lucid.config.ts` file with a runtime, database adapter, the public `url`, secrets, media settings, and collections. SQLite plus the filesystem plugin is the fastest way to explore Lucid locally without external infrastructure.

Or deploy our Cloudflare template by clicking the button below.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/buildlucid/lucid-cms/tree/master/templates/cloudflare-deploy)

## 🌐 Public API

These endpoints are public and follow semantic versioning: the content API under `/api/v1/content`, including plugin routes under `/api/v1/content/e`, media files under `/cdn`, OAuth under `/api/oauth`, and MCP at `/mcp`. Every other `/api/v1` endpoint is the admin's internal API and can change in any release. Turn on `http.docs` to serve the OpenAPI document at `/api/openapi`.

## 📊 Anonymous Telemetry

Telemetry is **enabled by default** and sends anonymized technical data about the Lucid version, setup, enabled features, coarse project size, and whether `dev`, `preview`, or `build` succeeds. Events use a random project identifier and never include content, names, paths, environment values, user data, secrets, error messages, or stack traces.

Disable it with `telemetry: false` in your Lucid config, or set `LUCID_TELEMETRY_DISABLED=1` or `DO_NOT_TRACK=1`.

## 📄 Licensing

Lucid CMS is licensed under the [MIT License](./LICENSE).
