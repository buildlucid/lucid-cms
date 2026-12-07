# @lucidcms/core

## v0.20.0 (unreleased)

### Features:

- Added an AI agent that edits content, manages media and runs routines on a schedule or when content changes, with its changes sent as requests for review. ([912ce16](https://github.com/buildlucid/lucid-cms/commit/912ce1634b7fac8233bf6985ce9e761e591ef9b4))
- Added an MCP server at `/mcp`, with `defineTool` and `defineSkill` for registering scoped tools and skills through `mcp`. ([5ee7adf](https://github.com/buildlucid/lucid-cms/commit/5ee7adf847a90b6ca1f944ad3212a7d9b09a9da8))
- Lucid now runs on Vite. ([224ed66](https://github.com/buildlucid/lucid-cms/commit/224ed6681d22ac954eab19cccef074e920773f60))
- Added AI audio generation to the media library, for turning text into speech. ([3cc200e](https://github.com/buildlucid/lucid-cms/commit/3cc200ea3b694c068f9708ac7d140be2d5a07391))
- Added AI translation, which translates documents into a request per language for review and tracks which translations are out of date. ([d8b9fbc](https://github.com/buildlucid/lucid-cms/commit/d8b9fbc0662f71ce62aff262ce68a8ecbb21d5cc))
- Fields and bricks can now have their own read and update permissions, so you can control who sees or edits them, with `update: "system"` for values only code changes. ([f28e928](https://github.com/buildlucid/lucid-cms/commit/f28e9283e8f165c0329bea0eccd1964cd65094a5))
- Added `actions: { create: false }` to collections, for documents only code adds, such as a plugin's own records. ([b875d3b](https://github.com/buildlucid/lucid-cms/commit/b875d3b83f99ffcfdfcf2b276e4f4b29d74ab602))
- Added `details.labels.addBrick` to collections, to reword the builder's add button. ([b875d3b](https://github.com/buildlucid/lucid-cms/commit/b875d3b83f99ffcfdfcf2b276e4f4b29d74ab602))
- Added `preview.mode: "illustration"` to collections, for previews that show a document's content without the website's design, such as a plugin's own. ([0929e0f](https://github.com/buildlucid/lucid-cms/commit/0929e0f0d9ee762c216ba298a249dd3d04d115d0))
- Added notifications in the admin and by email. ([8b02c5e](https://github.com/buildlucid/lucid-cms/commit/8b02c5ec47d9b621ef10b0b3efe25acedec9c2e0))
- Added document import and export, with their media, to move content between Lucid sites, plus `toolkit.transfer` and `defineTransfer` for scripts and plugins. ([0308676](https://github.com/buildlucid/lucid-cms/commit/03086762f322458d13f57f25d5cc30921119de31))
- Added `toolkit.redirects.resolve()` and a content API route for finding where a missing page moved, with `redirects` in config for plugins to answer from. ([7bf2931](https://github.com/buildlucid/lucid-cms/commit/7bf2931ba82ab48a3e6dd0dd41d5c69b1de084de))
- Added admin keyboard shortcuts for saving, previewing, creating and switching locales, with a shortcuts list on `?` and in the account menu. ([74530d5](https://github.com/buildlucid/lucid-cms/commit/74530d5fa153948e0a8a237d0e622f4f9eecf1ec))
- Media share links now come with a QR code you can copy or download, and media can be sent through your device's share menu from the media library and share pages. ([43ebd69](https://github.com/buildlucid/lucid-cms/commit/43ebd69191c4ef4498fbe46eff098e1a31622b69))
- Added captcha adapters to protect login and other public forms, with `toolkit.captcha` for your own endpoints and new Cloudflare Turnstile and Google reCAPTCHA plugins. ([fda7d14](https://github.com/buildlucid/lucid-cms/commit/fda7d14ffc4abecde1eba4af3217b74f3ca98060))
- Added magic link login with `auth.magicLink`, which emails users a login link and code. ([ad94add](https://github.com/buildlucid/lucid-cms/commit/ad94add3576c2969d3cbe44969f9ec4cb4244ffa))
- Added two-factor authentication with `auth.twoFactor`, which can be required for everyone, super admins or specific roles. ([45b31ec](https://github.com/buildlucid/lucid-cms/commit/45b31eca158ec9e6c43be544ca98eb4c84087bc5))
- Added passkey login with `auth.passkeys`, which also works as two-factor authentication. ([bb4680e](https://github.com/buildlucid/lucid-cms/commit/bb4680e13343adfef59444897d404142520cbad1))
- Added `lucidcms users:` commands for getting back into the admin when you're locked out. ([45b31ec](https://github.com/buildlucid/lucid-cms/commit/45b31eca158ec9e6c43be544ca98eb4c84087bc5))
- Added `locale`, `fallbackLocale` and `depth` options to content API and toolkit reads, for choosing a locale, filling empty translations from another locale and filling in related documents. ([7abb351](https://github.com/buildlucid/lucid-cms/commit/7abb3516b22e7909a8cb548c27a4e99fecbe39cd))
- Added toolkit helpers for reading sent emails, finding and creating media folders, and publishing or unpublishing documents. ([405334f](https://github.com/buildlucid/lucid-cms/commit/405334f6d72cfba1a6610c919847d8152d5e6b8d))
- Added `build.clientTypes`, which writes your collection types to front ends that use `@lucidcms/client`. ([cb401aa](https://github.com/buildlucid/lucid-cms/commit/cb401aa805e935eb5fd0356dcba2b422d71bc74e))
- Added `role: "content"` for public deployments that only serve content and media. ([2501a1a](https://github.com/buildlucid/lucid-cms/commit/2501a1a2480792fe137cef0fee7f275d6f842b3a))
- Added deploys, for running and tracking site builds from the admin, plus a GitHub Actions provider. ([36ef96f](https://github.com/buildlucid/lucid-cms/commit/36ef96f233a6d204c6fc649c74315601ffef17fc))
- The system overview is now a Diagnostics page, with health checks for the database, KV, media storage and email, and a report you can copy or download for support. ([ec1932c](https://github.com/buildlucid/lucid-cms/commit/ec1932ccd146a4aa2ed5d820f28454db266cea34))
- Diagnostics now shows when your Lucid packages are out of date, which `updateChecks: false` turns off. ([bcd8ef5](https://github.com/buildlucid/lucid-cms/commit/bcd8ef51922212679d25cce355ebe2910d47e45f))
- Lucid now sends security alerts and announcements for your version as notifications, which `announcements: false` turns off. ([f869e63](https://github.com/buildlucid/lucid-cms/commit/f869e638ef8319fbb56df0bfce8724c251f93ce5))
- Added a bug report button to the admin, for sending bugs to the Lucid team. ([8f7514b](https://github.com/buildlucid/lucid-cms/commit/8f7514b0af067f7bf167c5e1b305a8dfa0945eae))
- Added `lucidcms kv:clear`, `email:test` and `storage:test` commands for clearing KV and testing your email and media storage adapters. ([b8b650f](https://github.com/buildlucid/lucid-cms/commit/b8b650f536ddc0a52a3369ca85aef3eb5a824d7a))
- Plugins can now add their own hook events with `defineHookEvents`, for project hooks and deploy triggers to subscribe to. ([8996a28](https://github.com/buildlucid/lucid-cms/commit/8996a28fe2007c08a906357e96bcce6754af926a))
- Plugins can now add their own `lucidcms` commands, which `lucidcms --help` lists when run inside a project. ([bf8f9bd](https://github.com/buildlucid/lucid-cms/commit/bf8f9bd4a85d5279e3baf2794a521e88d248a5ae))
- Admin slots shown to signed-in users can now take a `permission`, and `adminHref` links to admin routes, which take their page title from their navigation label. ([74a262a](https://github.com/buildlucid/lucid-cms/commit/74a262a342ae1cbd278b438e0eee39091250ec74))
- Added `http.serverTiming`, which reports how many database queries each request ran, and how long they took, in a `Server-Timing` header. ([9a13932](https://github.com/buildlucid/lucid-cms/commit/9a13932b428edc9160987cd6de8c58efbbee9826))
- Job schedules can take a `when` check that skips a run with nothing to do, so quiet minutes store no jobs. ([aa2114d](https://github.com/buildlucid/lucid-cms/commit/aa2114d59ea05f7707a8ec1812c37ef763212133))
- Seeds can now upload media and import content with media, and a seed that fails deletes the files it stored. ([ab34f92](https://github.com/buildlucid/lucid-cms/commit/ab34f92bc5212f32454b83b2cf8d944d1b507914))
- Hooks can now set `optional: true` to subscribe to another plugin's events, and are left out when that plugin isn't installed. ([efdc030](https://github.com/buildlucid/lucid-cms/commit/efdc030c9cd67bf46ef5e7492d18fbec07c09032))
- Added `deploys.afterRunStart` and `deploys.afterRunFinish` hooks, for running code when a deploy run starts on the host and when it finishes. ([5ed49e3](https://github.com/buildlucid/lucid-cms/commit/5ed49e3396341bac0f385048ccf580cd1ac9090f))
- Media can now use several storage adapters, with each file going to the one that stores its type, such as videos to the new Bunny Stream plugin, which the admin plays as HLS. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Media now shows as processing while its storage provider prepares it, such as a video being encoded. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Added `cdn.adapter` for putting a CDN in front of Lucid, which serves public media and is purged after changes, with a new Bunny CDN plugin. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Added `media.limits.uploadBytesByType`, for larger uploads of some media types, such as videos. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- The admin and its extensions now run on Solid 2, with `@solidjs/web` beside `solid-js`. ([3339db4](https://github.com/buildlucid/lucid-cms/commit/3339db46615e02ff7bcdfbd50f59684f4f2e40d7))
- Emails now include a plain-text version, made from their HTML, for mail apps that don't show HTML. ([a905bab](https://github.com/buildlucid/lucid-cms/commit/a905babebfb0fc86f75ba3087e38f15668d719bb))
- Media now records whether images are HDR, as `meta.hdr`. ([87e3161](https://github.com/buildlucid/lucid-cms/commit/87e3161c005e7ac0a4c847965f63e7409e99face))
- Photos and videos uploaded in the admin now have their location, camera serial numbers and tagged people removed before they leave the browser, with `media.metadata` to choose what's kept or also remove the date taken. ([f673a29](https://github.com/buildlucid/lucid-cms/commit/f673a2934569f7013c67b3c3a743cf96a6befbb4))
- Added `toolkit.ai` for plugins and your own code to generate text and typed data with Lucid AI, which `ai.customGeneration: false` turns off, and `toolkit.media` helpers that generate images, audio and alt text. ([620949a](https://github.com/buildlucid/lucid-cms/commit/620949a7672e7eff346bc0504162218edc76098a))
- Routes, field validation, tools, jobs, `env`, notifications, query results and the other places you pass a schema now take any Standard Schema library, such as Valibot or ArkType, as well as Zod. Plugins can validate with the schemas they're given through `validateSchema`.

### Breaking Changes:

- Removed the `/lucid` URL prefix. The admin is at `/admin`, including login, share links and the OAuth consent page. The API is at `/api/v1`, with `/api/oauth`, `/api/openapi`, `/api/documentation` and `/api/health` beside it. Media is at `/cdn`, and plugin public files are under `/_plugins/<plugin key>`. The OAuth issuer is now the site origin, so its metadata is at `/.well-known/oauth-authorization-server`. `admin`, `api`, `mcp` and `cdn` are reserved public folders. ([a5f1118](https://github.com/buildlucid/lucid-cms/commit/a5f1118bd3f6c4e8cbb175fd6fdae6811880eb0b))
- Replaced the `./lucid/<resource>` folder defaults with `./database/migrations`, `./database/seeds`, `./translations` and `./emails`. The `templates` resource is now `emails` in `directories` and `sources`. ([5adc56a](https://github.com/buildlucid/lucid-cms/commit/5adc56a7e4956123586a815035f50d445ee1bd75))
- Renamed `host` to `url`, which is now required. Lucid no longer falls back to the request's address. ([3c99c8f](https://github.com/buildlucid/lucid-cms/commit/3c99c8fb45befa8ac2e9b51692e735e988521cfc))
- Replaced `http.security.trustProxyHeaders` with `http.security.proxy`, which says how to find visitors' addresses behind a proxy. Secure cookies now follow `url`. ([dfa3e3d](https://github.com/buildlucid/lucid-cms/commit/dfa3e3df8000fc0bb9aa2c070a4965ee4f067da8))
- `migrations`, `seeds` and `jobs` in the config are now plain arrays. Plugins add theirs with `draft.jobs.push(...)`. ([0475f3c](https://github.com/buildlucid/lucid-cms/commit/0475f3c06e25151d216ab594b864879f682c26af))
- Renamed the `i18n` config option to `translations`, and `media.storage` and `media.delivery` to `media.storageAdapters`, which takes a list, and `media.deliveryAdapter`. ([0475f3c](https://github.com/buildlucid/lucid-cms/commit/0475f3c06e25151d216ab594b864879f682c26af))
- Pass your `env` schema to `defineConfig({ env })` as well as exporting it, which types the `config(env)` callback without generated types. ([0475f3c](https://github.com/buildlucid/lucid-cms/commit/0475f3c06e25151d216ab594b864879f682c26af))
- Every `@lucidcms` package now shares one version, and the database, runtime and plugin packages dropped their `db-`, `runtime-` and `plugin-` prefixes, so `@lucidcms/db-sqlite` is now `@lucidcms/sqlite`. `@lucidcms/rich-text` is now `@lucidcms/richtext`. ([1b306d9](https://github.com/buildlucid/lucid-cms/commit/1b306d966b47249986ddc8cd20b5fe33408225d0))
- Removed the `lucid` version range from `definePlugin` and runtime adapters. Packages declare the Lucid version they need as a peer dependency. ([1b306d9](https://github.com/buildlucid/lucid-cms/commit/1b306d966b47249986ddc8cd20b5fe33408225d0))
- Plugins dropped the `Plugin` suffix from their exports, so `resendPlugin()` is now `resend()`. Plugins and database adapters no longer have default exports. ([1b306d9](https://github.com/buildlucid/lucid-cms/commit/1b306d966b47249986ddc8cd20b5fe33408225d0))
- Removed system alerts in favor of the new notification system. ([8b02c5e](https://github.com/buildlucid/lucid-cms/commit/8b02c5ec47d9b621ef10b0b3efe25acedec9c2e0))
- Publishing requests are now called requests. Their API moved from `/api/v1/publishing` to `/api/v1/requests`, and the `publish-operations:read` permission is now `requests:read`. ([3ee99f1](https://github.com/buildlucid/lucid-cms/commit/3ee99f1a1a61293fc936cae5cdd439d7ea600da1))
- Removed AI generation for individual custom fields, including the field `ai` option, the `ai.features.customFieldGeneration` flag and the `ai:custom-field-value` permission. ([8b26feb](https://github.com/buildlucid/lucid-cms/commit/8b26feb6fb99ed1650c29a87e331e1373799ce9d))
- Content API document responses now fill in their references instead of returning `refs`, with bricks split into `bricks` and `fixed`. ([7abb351](https://github.com/buildlucid/lucid-cms/commit/7abb3516b22e7909a8cb548c27a4e99fecbe39cd))
- `toolkit.documents` reads now match the content API. ([7abb351](https://github.com/buildlucid/lucid-cms/commit/7abb3516b22e7909a8cb548c27a4e99fecbe39cd))
- Toolkit list reads (`documents`, `media`, `requests` and `users`) now return `items` with their `pagination` instead of `data` and `count`. ([7abb351](https://github.com/buildlucid/lucid-cms/commit/7abb3516b22e7909a8cb548c27a4e99fecbe39cd))
- Toolkit reads now take `filter`, `sort`, `page` and `perPage` directly instead of under `query`, and accept plain filter values. `toolkit.documents` reads also take `include` beside `collectionKey`, and `getSingle` returns `null` when nothing matches. ([cb401aa](https://github.com/buildlucid/lucid-cms/commit/cb401aa805e935eb5fd0356dcba2b422d71bc74e))
- Document filters and sorts now use `fields.<field>` and `bricks.<brick>.<field>` keys in the content API, toolkit and tools, replacing the `_` prefix and repeater segments. ([cb401aa](https://github.com/buildlucid/lucid-cms/commit/cb401aa805e935eb5fd0356dcba2b422d71bc74e))
- Filter query parameters without an operator are no longer split on commas. `in` and `not-in` repeat the parameter for each value. ([cb401aa](https://github.com/buildlucid/lucid-cms/commit/cb401aa805e935eb5fd0356dcba2b422d71bc74e))
- Filter keys a list doesn't support are now refused with a 400 instead of being ignored. ([cb401aa](https://github.com/buildlucid/lucid-cms/commit/cb401aa805e935eb5fd0356dcba2b422d71bc74e))
- API responses now return `pagination` on lists instead of `meta` and `links`. ([cb401aa](https://github.com/buildlucid/lucid-cms/commit/cb401aa805e935eb5fd0356dcba2b422d71bc74e))
- Content API lists now return at most 100 items per page, and no longer accept `perPage=-1`. ([0475f3c](https://github.com/buildlucid/lucid-cms/commit/0475f3c06e25151d216ab594b864879f682c26af))
- Routes made with `defineContentApiRoute` now live under `/api/v1/content/e`, so they can never clash with Lucid's own content endpoints. ([0475f3c](https://github.com/buildlucid/lucid-cms/commit/0475f3c06e25151d216ab594b864879f682c26af))
- Custom route schemas now take one `query` schema in place of `query: { string, formatted }`. ([0475f3c](https://github.com/buildlucid/lucid-cms/commit/0475f3c06e25151d216ab594b864879f682c26af))
- Generated collection types now merge into one `Collections` registry, and document write types into `CollectionWrites`. ([cb401aa](https://github.com/buildlucid/lucid-cms/commit/cb401aa805e935eb5fd0356dcba2b422d71bc74e))
- Hooks, jobs and plugin `init` and `runtime` hooks now return their value and throw `LucidError` to fail, instead of returning `{ error, data }`. The toolkit still returns `{ error, data }`. ([25ef1aa](https://github.com/buildlucid/lucid-cms/commit/25ef1aa8b94c315dd4a415d43bf2b93b831a8e81))
- Replaced `LucidAPIError` with `LucidError`, which now takes a status, code and field errors and accepts plain text for its message. ([25ef1aa](https://github.com/buildlucid/lucid-cms/commit/25ef1aa8b94c315dd4a415d43bf2b93b831a8e81))
- Hook events now all start with `before` or `after`, such as `afterVersionPromote`. ([25ef1aa](https://github.com/buildlucid/lucid-cms/commit/25ef1aa8b94c315dd4a415d43bf2b93b831a8e81))
- `defineJob` and its schedules now use `key` instead of `name`. The jobs API returns and filters on `jobKey` instead of `jobName`, and schedules return `shortKey` instead of `name`. ([25ef1aa](https://github.com/buildlucid/lucid-cms/commit/25ef1aa8b94c315dd4a415d43bf2b93b831a8e81))
- `defineSeed` now takes `{ run }` instead of a function. ([25ef1aa](https://github.com/buildlucid/lucid-cms/commit/25ef1aa8b94c315dd4a415d43bf2b93b831a8e81))
- Collections and bricks are now defined with `defineCollection`, `defineBrick` and nested `field` helpers, replacing `CollectionBuilder`, `BrickBuilder` and their chained `add` methods. Plugins add fields with `collection.insertFields`, and the types are now `CollectionDefinition` and `BrickDefinition`. ([74a262a](https://github.com/buildlucid/lucid-cms/commit/74a262a342ae1cbd278b438e0eee39091250ec74))
- Admin slot and route components are now typed from their definition with `SlotComponent<typeof slot>` and `RouteComponent<typeof route>`, replacing the per-slot component types. ([74a262a](https://github.com/buildlucid/lucid-cms/commit/74a262a342ae1cbd278b438e0eee39091250ec74))
- `@lucidcms/admin/services` now only exports the `queryKeys` its `queries` read, and `useTranslation` only accepts your own keys and Lucid's `common.*` keys. ([74a262a](https://github.com/buildlucid/lucid-cms/commit/74a262a342ae1cbd278b438e0eee39091250ec74))
- Exclusive admin slots with the same `order` now go to the more specific `match`. ([74a262a](https://github.com/buildlucid/lucid-cms/commit/74a262a342ae1cbd278b438e0eee39091250ec74))
- Replaced Lucid's own bundler, development server and runtime adapters' CLI handlers with Vite, so projects have no `vite.config.ts`. Plugin CLI `dev` and `build` hooks are replaced by `vite`. ([224ed66](https://github.com/buildlucid/lucid-cms/commit/224ed6681d22ac954eab19cccef074e920773f60))
- Removed the D1 database adapter. Database adapters must now support transactions. ([224ed66](https://github.com/buildlucid/lucid-cms/commit/224ed6681d22ac954eab19cccef074e920773f60))
- Renamed the runtime context's `configEntryPoint` to `buildModule`, the path of an emitted `lucid:build` module. ([3d70045](https://github.com/buildlucid/lucid-cms/commit/3d70045394d133d17481d72ceaab2baf5a8161e5))
- Email templates now use [Kiln](https://kilnlang.com) `.kiln` files instead of Mustache, with types generated from their `props` for `toolkit.email.send` and notification emails. ([cd96ff7](https://github.com/buildlucid/lucid-cms/commit/cd96ff79eb4c910eb011ce8938f821d4ead238ab))
- CLI commands that ask for confirmation now take `--yes` in place of `--force` and fail when there's no terminal to ask in, and `jobs:schedule` is now `jobs:run`. ([0475f3c](https://github.com/buildlucid/lucid-cms/commit/0475f3c06e25151d216ab594b864879f682c26af))
- Media URLs are now `/cdn/<uid>/<file name>` instead of the storage key, so links keep working when a file is replaced or made private. A replacement that fails to save leaves the old file as it was. Uploads no longer take a `temporary` option. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Replaced `drainJobs` in `@lucidcms/core/extension` with `createJobPool`, for queues that poll the database, which starts ready jobs in free slots without waiting for earlier ones to finish. ([aa2114d](https://github.com/buildlucid/lucid-cms/commit/aa2114d59ea05f7707a8ec1812c37ef763212133))
- Media visibility is now only a setting on the media, so storage keys no longer start with `public/` or `private/`, and making media private no longer moves its file. Storage adapters no longer have `rename` or return `adapterReference`. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Delivery adapters' `resolveVideo` now also runs for private videos. Those keep only sources named with `{ source }`, which `/cdn` serves through the new `redirect`. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Responses that don't set their own `Cache-Control`, including custom routes and site pages, now send `private, no-store`, so a CDN or proxy never shares them. Set `Cache-Control` on those you want cached. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Videos no longer have a `thumbnail`, in media responses or from delivery adapters. Use the poster instead. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Email adapters get reply addresses as a `replyTo` list, no longer also as a `Reply-To` header, and `replyTo` takes the same forms as `to`. ([aaa5b57](https://github.com/buildlucid/lucid-cms/commit/aaa5b5743171dd0c92fd830a4bc1d22c9dfa8906))
- Email `to`, `cc` and `bcc` take an address, `{ email, name }` or a list of them, and each recipient is stored with its own delivery status. Adapters get them as `{ email, name }` lists, and the emails list filters by `recipient` instead of `toAddress`. ([75fe274](https://github.com/buildlucid/lucid-cms/commit/75fe274ffaae47b3fd678956f70db14c71989f32))
- `secrets` is now required. A server without it refuses to start, instead of using a placeholder secret anyone could know. ([04322b2](https://github.com/buildlucid/lucid-cms/commit/04322b2122725163848aedf3b359a86b0256bc6d))
- Renamed `secrets.cookie` to `secrets.signing`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Renamed `http.security.cors.origin` to `http.security.cors.origins`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Renamed `http.openAPI` to `http.docs`, the route `openAPI` option to `docs`, and the `openAPI` and `formatAPIResponse` exports to `openApi` and `formatApiResponse`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Removed `build.watch.ignore`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Renamed `lucidcms serve` to `lucidcms preview`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Access groups, their permissions and scopes, and auth providers now take `label` instead of `name`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Migration and seed entries and `http.extensions` now take `key` instead of `name`, such as `{ key, migration }`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Collection, brick, environment, workflow stage, preview breakpoint, group, access group and seed keys must now be lowercase kebab-case, such as `product-categories`, and permission and scope keys kebab-case parts joined by colons, such as `reports:export`. Field keys must use letters, numbers and single underscores, such as `heroImage`, and be unique ignoring case. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Locale codes must now be language tags, such as `en` or `pt-BR`, and locales from the content API and `toolkit.locales.getAll()` have `label` instead of `name`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Renamed the `email:read`, `email:send` and `email:delete` permissions to `emails:read`, `emails:send` and `emails:delete`, `ai:image-generate` to `ai:generate-images` and `ai:alt-generate` to `ai:generate-alt-text`. The collection `restore` permission and scope is now `restore-revisions`, such as `documents:page:restore-revisions`, and `ExternalScopes.DocumentRestore` is now `DocumentRestoreRevisions`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Project and plugin permissions, scopes and job keys can no longer start with an area Lucid owns, such as `users:`, `media:` or `core:`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Admin slots and `defineTable` patterns take `order` instead of `priority`, and lower values now come first. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Hooks get who acted as `meta.actor`, `{ type: "user", userId }` or `{ type: "system" }`, which replaces `meta.userId` on document hooks and `data.userId` on media and `documentWorkflows.afterUpdate` hooks. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- `execution.action` in document upsert hooks is now `create` only when a save creates a document, and `update` for every save of an existing one. `DocumentBeforeUpsertHookOrigin` is now `DocumentUpsertHookOrigin`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Renamed `toolkit.auth.status()` to `toolkit.auth.getStatus()`, `toolkit.previews.state()` to `toolkit.previews.getState()`, and `toolkit.jobs.enqueueJob()`, `enqueueJobs()`, `cancelJob()` and `cancelJobs()` to `enqueueSingle()`, `enqueueMultiple()`, `cancelSingle()` and `cancelMultiple()`, with their input types renamed to match. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Toolkit writes now require an `actor`, `{ type: "system" }` or `{ type: "user", userId }`, including `toolkit.email.send()`, `toolkit.jobs` and both `notifyChange()` helpers. It replaces `userId` on media uploads and replacements, `options.createdByUserId` on jobs and `kind` on document writes. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Moved `/api/v1/content/document/:collectionKey` to `/api/v1/content/documents/:collectionKey/single`, and `/api/v1/content/preview` to `/api/v1/content/previews/resolve`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Replaced `POST /api/v1/content/media/resolve/:key` with `GET /api/v1/content/media/:id/url`, which takes `preset` and `format` in the query string, and `toolkit.media.resolveUrl()` now takes the media `id` instead of its `key`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Content API media no longer includes `folderId`, `isDeleted`, `isDeletedAt` or `deletedBy`, and no media includes `delivery.adapter`. Toolkit media has `deletedAt` instead of `isDeletedAt`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- The `authorisation` error type and code are now `authorization`. Every API error now has a `code`, including the new `invalid_credentials` and `conflict`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- The CSRF header is now `Lucid-CSRF-Token` instead of `X-CSRF-Token`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Workflow stages' `grey` color is now `gray`, and job statuses and `toolkit.jobs` cancel results use `canceled` instead of `cancelled`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Email transactions have `adapterData` instead of `strategyData`, and `EmailStrategyResponse` is now `EmailAdapterResponse`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Storage adapters, `createSignedMediaUrl` and `validateSignedMediaUrl` take `url` and `signingKey` instead of `host` and `secretKey`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Delivery adapters get `url` instead of `host`, `resolveFile`, `resolveVideo` and `resolveResponseData` take `(context, params)`, and `processImage` gets a web `ReadableStream` and returns a `Uint8Array` instead of a Node `Readable` and `Buffer`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Queue adapters' `publish` now returns nothing and throws `LucidError` to fail, instead of returning `{ error, data }`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- KV adapter options take `prefix` instead of `namespace`, and `DEFAULT_KV_NAMESPACE`, `getKVNamespacePrefix` and `resolveKVKey` are now `DEFAULT_KV_PREFIX`, `getKvPrefix` and `resolveKvKey`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Adapter keys must now be lowercase kebab-case, such as `my-storage`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Type names now write acronyms as words, so `KyselyDB`, `LucidDB`, `OIDCAdapter`, `OIDCAuthConfig`, `FieldUIConfig`, `CollectionPreviewURLResolver` and its props, and the global `LucidCMS` namespace are now `KyselyDb`, `LucidDb`, `OidcAdapter`, `OidcAuthConfig`, `FieldUiConfig`, `CollectionPreviewUrlResolver` and `LucidCms`. `SelectReValue` is now `SelectResValue`. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Middleware exports such as `authenticateMiddleware` and `validateCSRFMiddleware` are now on `middleware`, such as `middleware.authenticate()` and `middleware.validateCsrf()`. `logRouteMiddleware` and `authorizePrivateMediaMiddleware` were removed. ([ade48d1](https://github.com/buildlucid/lucid-cms/commit/ade48d1a60e822c4382acf9a24342bbd2b7055e1))
- Arrays in plugin `defaults` now combine across plugins, instead of a later plugin's array replacing an earlier one's. ([a80ca26](https://github.com/buildlucid/lucid-cms/commit/a80ca26d96e0b20411050713947310a859d59c7c))
- Field `validation.zod` is now `validation.schema`.
- `@lucidcms/core` no longer exports `z`. Add `zod` to your dependencies and import it from there.
- `LucidError` and service errors take `issues`, such as `issues: result.error.issues`, instead of `zod`.
- `defineTable` columns no longer take a `schema`, and the `results` option was removed. To validate rows, pass a schema to `many()` or `first()` on a query.

### Bug Fixes:

- Fixed API dates being read in the server or browser's local timezone. Dates are now always returned as UTC ISO strings, and Postgres timestamps use `timestamptz`. ([3aa60ed](https://github.com/buildlucid/lucid-cms/commit/3aa60ed42c9ef377de512e4688250d1e807cda46))
- Fixed JSON columns being stored as JSON strings on Postgres, which stopped SQL from reading inside them. JSON values now go through the adapter's `formatInsertValue`, so each adapter encodes them once. ([190b3d4](https://github.com/buildlucid/lucid-cms/commit/190b3d483f107adb29d192514d8b5969f5ecd37d))
- Fixed the content API returning deleted documents and media. Content reads now always leave them out, and no longer accept an `isDeleted` filter. ([eaf605d](https://github.com/buildlucid/lucid-cms/commit/eaf605db85f9b80bc3bbc31f2a2c8f9d962ad46f))
- Fixed checkbox fields ignoring their `default` when a value is missing. ([7abb351](https://github.com/buildlucid/lucid-cms/commit/7abb3516b22e7909a8cb548c27a4e99fecbe39cd))
- Fixed embedded bricks in localized rich text requiring values in every locale. ([677dd6f](https://github.com/buildlucid/lucid-cms/commit/677dd6f378b5d1ee6e598257c3e94e16aa686607))
- Fixed wrapped service errors dropping their `key`. ([036ba67](https://github.com/buildlucid/lucid-cms/commit/036ba677dcff65dd68c96f747c5145e5c9223c81))
- Fixed migrations failing after removing a plugin that had its own migrations. They are now skipped with a warning, and their tables are left in place. ([33a66b8](https://github.com/buildlucid/lucid-cms/commit/33a66b87904d44c0a2c3120185e2e6e1fa04f71c))
- Fixed `lucidcms migrate` and `preview` exiting successfully when migrations needed review and there was no terminal to ask in. ([eaf605d](https://github.com/buildlucid/lucid-cms/commit/eaf605db85f9b80bc3bbc31f2a2c8f9d962ad46f))
- Fixed password hashing blocking the server. Hashing now runs off the main thread, two at a time so a flood of logins can't slow other requests, and existing hashes still verify. ([e031c52](https://github.com/buildlucid/lucid-cms/commit/e031c52bca645661f71988cd89bad8540cd2348d))
- Fixed every API key and OAuth client secret check running a slow password hash. ([6f33fab](https://github.com/buildlucid/lucid-cms/commit/6f33fab4fe85577fd6fe24f050f607b07a1e44eb))
- Fixed other sessions staying logged in after a password change or account recovery. ([3c99c8f](https://github.com/buildlucid/lucid-cms/commit/3c99c8fb45befa8ac2e9b51692e735e988521cfc))
- Fixed reusing an OAuth refresh token not revoking the tokens issued after it. Reuse now revokes the whole connection, including its access tokens and a refresh being issued at the same moment. ([3c99c8f](https://github.com/buildlucid/lucid-cms/commit/3c99c8fb45befa8ac2e9b51692e735e988521cfc))
- Fixed two refreshes of the same session at once both getting a new session. ([8a80d7f](https://github.com/buildlucid/lucid-cms/commit/8a80d7f18a1cd9842c40cd4ecac436a3f396a619))
- Fixed login showing whether an account exists, is locked or is suspended to someone without its password. ([8a80d7f](https://github.com/buildlucid/lucid-cms/commit/8a80d7f18a1cd9842c40cd4ecac436a3f396a619))
- Fixed wrong passwords having no limit per account or address. Each account now allows 10 every 15 minutes, and each address 30 across logins and share link passwords. ([dfa3e3d](https://github.com/buildlucid/lucid-cms/commit/dfa3e3df8000fc0bb9aa2c070a4965ee4f067da8))
- Fixed rate limits trusting addresses that visitors can write into `X-Forwarded-For`. ([dfa3e3d](https://github.com/buildlucid/lucid-cms/commit/dfa3e3df8000fc0bb9aa2c070a4965ee4f067da8))
- Fixed password reset links still working after the password is reset or the email changes. ([8a80d7f](https://github.com/buildlucid/lucid-cms/commit/8a80d7f18a1cd9842c40cd4ecac436a3f396a619))
- Fixed password reset emails having no limit per account. Each account now gets at most one a minute and 5 an hour. ([1fe8f3b](https://github.com/buildlucid/lucid-cms/commit/1fe8f3b394362628207d0df2fd1a63362ed43aff))
- Fixed password reset, invitation and email change links being kept in email history. ([ad94add](https://github.com/buildlucid/lucid-cms/commit/ad94add3576c2969d3cbe44969f9ec4cb4244ffa))
- Fixed tokens from emailed links being written to request logs. ([8a80d7f](https://github.com/buildlucid/lucid-cms/commit/8a80d7f18a1cd9842c40cd4ecac436a3f396a619))
- Fixed a second email change canceling the undo link sent to the old address. ([8a80d7f](https://github.com/buildlucid/lucid-cms/commit/8a80d7f18a1cd9842c40cd4ecac436a3f396a619))
- Fixed provider invitation logins storing the invitation token unencrypted. ([8a80d7f](https://github.com/buildlucid/lucid-cms/commit/8a80d7f18a1cd9842c40cd4ecac436a3f396a619))
- Fixed a username set to someone else's email stopping them logging in with it. Usernames can no longer contain `@`. ([1fe8f3b](https://github.com/buildlucid/lucid-cms/commit/1fe8f3b394362628207d0df2fd1a63362ed43aff))
- Fixed people who manage users or roles being able to give access they don't have. ([f7d7ee0](https://github.com/buildlucid/lucid-cms/commit/f7d7ee0dcc9df9f860af6a0f92bf7d1abc239eed))
- Fixed role, permission and user status changes sometimes taking a minute to apply. ([8a80d7f](https://github.com/buildlucid/lucid-cms/commit/8a80d7f18a1cd9842c40cd4ecac436a3f396a619))
- Fixed people who manage users renaming or revoking super admins' OAuth connections. ([1fe8f3b](https://github.com/buildlucid/lucid-cms/commit/1fe8f3b394362628207d0df2fd1a63362ed43aff))
- Fixed OAuth connections being allowed without a recent login, which creating an API key needs. ([1fe8f3b](https://github.com/buildlucid/lucid-cms/commit/1fe8f3b394362628207d0df2fd1a63362ed43aff))
- Fixed the OAuth consent page naming the publisher a client claims, rather than the site its client ID comes from. ([1fe8f3b](https://github.com/buildlucid/lucid-cms/commit/1fe8f3b394362628207d0df2fd1a63362ed43aff))
- Fixed OAuth client metadata requests reaching private network addresses through hostnames that point to them. ([3ea9b66](https://github.com/buildlucid/lucid-cms/commit/3ea9b666020b8838fb13438ca761c3b2373c80ef))
- Fixed deleting an email not checking the CSRF token. ([1fe8f3b](https://github.com/buildlucid/lucid-cms/commit/1fe8f3b394362628207d0df2fd1a63362ed43aff))
- Fixed `/cdn` resizing images again to check whether a browser's copy is current, when the resized image isn't stored. ([3f4c243](https://github.com/buildlucid/lucid-cms/commit/3f4c243c1267ef868124bd1a58c0ba5cc2276723))
- Fixed `/cdn` image responses missing `Vary: Accept` when `media.images.allowFormatQuery` picks the format from the browser. ([3f4c243](https://github.com/buildlucid/lucid-cms/commit/3f4c243c1267ef868124bd1a58c0ba5cc2276723))
- Fixed CDNs being allowed to keep copies of private `/cdn` media and share link media. Share link media could also be cached for a year, past its expiry or revocation. ([3f4c243](https://github.com/buildlucid/lucid-cms/commit/3f4c243c1267ef868124bd1a58c0ba5cc2276723))
- Fixed job schedules that are empty or can never run, such as 31 February, passing config checks. ([e031c52](https://github.com/buildlucid/lucid-cms/commit/e031c52bca645661f71988cd89bad8540cd2348d))
- Fixed failed jobs on the built-in inline queue retrying straight away instead of waiting for their backoff. ([2edd5ec](https://github.com/buildlucid/lucid-cms/commit/2edd5ec3485a67e172ceaf859d20fbcf16475269))
- Fixed admin route navigation rejecting the `notifications` and `translations` icons. ([eaf605d](https://github.com/buildlucid/lucid-cms/commit/eaf605db85f9b80bc3bbc31f2a2c8f9d962ad46f))
- Fixed new fields being saved empty when a migration ran while the CMS was already running. They now save without a restart. ([c98f551](https://github.com/buildlucid/lucid-cms/commit/c98f5513a848d408e6ad15b85f0bcfb2dd2a9edf))
- Fixed Diagnostics showing no pending migrations when project or plugin migrations had not run. ([c98f551](https://github.com/buildlucid/lucid-cms/commit/c98f5513a848d408e6ad15b85f0bcfb2dd2a9edf))
- Fixed a failed project or plugin migration leaving its changes behind on SQLite and libSQL. Failed migrations are now rolled back on every database. ([c98f551](https://github.com/buildlucid/lucid-cms/commit/c98f5513a848d408e6ad15b85f0bcfb2dd2a9edf))
- Fixed single-document collections ending up with several documents on Postgres when they were created at the same moment. ([9a13932](https://github.com/buildlucid/lucid-cms/commit/9a13932b428edc9160987cd6de8c58efbbee9826))
- Fixed datetime fields reading back in a different format on Postgres. They are now UTC ISO strings on every database. ([9a13932](https://github.com/buildlucid/lucid-cms/commit/9a13932b428edc9160987cd6de8c58efbbee9826))
- Fixed Cloudflare Workers keeping about 1 MB per request in memory, which crashed the local server after about 1,200 requests. ([9a13932](https://github.com/buildlucid/lucid-cms/commit/9a13932b428edc9160987cd6de8c58efbbee9826))
- Fixed content API reads failing when a document relates to a collection the API key can't read. Those related documents are now left out. ([9a13932](https://github.com/buildlucid/lucid-cms/commit/9a13932b428edc9160987cd6de8c58efbbee9826))
- Fixed errors that asked for a 400 or 403 status being sent as 401, such as missing integration scopes and invalid OAuth token requests. ([9a13932](https://github.com/buildlucid/lucid-cms/commit/9a13932b428edc9160987cd6de8c58efbbee9826))
- Fixed document lists ignoring sorts by fields that don't exist or can't be sorted. They are now refused, as unknown filters are. ([9a13932](https://github.com/buildlucid/lucid-cms/commit/9a13932b428edc9160987cd6de8c58efbbee9826))
- Fixed locking or deleting a user not ending their sessions, so unlocking or restoring them brought those sessions back. ([8334ab5](https://github.com/buildlucid/lucid-cms/commit/8334ab5ef48057ccfe140e76126eedb5e823c264))
- Fixed ended sessions working for up to five minutes, such as after signing out everywhere or resetting a password. ([8334ab5](https://github.com/buildlucid/lucid-cms/commit/8334ab5ef48057ccfe140e76126eedb5e823c264))
- Fixed session refreshes counting towards the sign-in limit, which could sign out a team sharing one address. ([8334ab5](https://github.com/buildlucid/lucid-cms/commit/8334ab5ef48057ccfe140e76126eedb5e823c264))
- Fixed the password reset and email change pages always saying the link was invalid. ([8334ab5](https://github.com/buildlucid/lucid-cms/commit/8334ab5ef48057ccfe140e76126eedb5e823c264))
- Fixed Cloudflare Workers failing every request to Lucid, so connecting to Lucid and its AI features didn't work there. ([8334ab5](https://github.com/buildlucid/lucid-cms/commit/8334ab5ef48057ccfe140e76126eedb5e823c264))
- Fixed `/cdn` serving uploaded HTML pages and other files that can run scripts without a sandbox, so anyone who could upload could run code on the CMS's address. Only SVGs were sandboxed before. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Fixed reaching `media.limits.storageBytes` resetting the storage count to zero, so the limit never held. Full storage now answers 413 instead of 500. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Media in the bin is no longer served from `/cdn` or given a URL by the content API, though people who can browse the library still see its previews. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Fixed the media folder list failing on Postgres. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Fixed media losing its file on Postgres when two requests made it from the same upload, or deleted it while its file was replaced. Deleted files are now removed once the change is saved. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Fixed a visibility change that failed to save leaving its media pointing at a file that had moved. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Fixed image presets losing their format when `media.images.allowFormatQuery` is on and the browser asks for none Lucid makes. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Fixed media URLs renaming files after their type, so `song.mp3` became `song.mpga`. ([1d8200d](https://github.com/buildlucid/lucid-cms/commit/1d8200d2b0177d54112c0c2337261c5239bd19db))
- Fixed `GET /api/v1/jobs/{id}` failing for the job IDs that receipts return. It now takes a job ID or a row ID. ([aa2114d](https://github.com/buildlucid/lucid-cms/commit/aa2114d59ea05f7707a8ec1812c37ef763212133))
- Fixed jobs never running when their queue lost the message, such as once Cloudflare Queues ran out of retries. The scheduler now sends a job again when it is still waiting 10 minutes after it was due. ([aa2114d](https://github.com/buildlucid/lucid-cms/commit/aa2114d59ea05f7707a8ec1812c37ef763212133))
- Fixed a reused OAuth authorization code leaving the tokens from its first use working. The connection is now revoked, as the code may have been stolen. ([5f2e9bd](https://github.com/buildlucid/lucid-cms/commit/5f2e9bd553b2278eaa10929305b37e4ba8b94217))
- Fixed `/api/oauth/revoke` leaving the connection and its access tokens active, and refusing access tokens. Revoking either token now ends the connection. ([5f2e9bd](https://github.com/buildlucid/lucid-cms/commit/5f2e9bd553b2278eaa10929305b37e4ba8b94217))
- Fixed every API key and OAuth request writing when it was last used. It is now recorded at most once a minute. ([5f2e9bd](https://github.com/buildlucid/lucid-cms/commit/5f2e9bd553b2278eaa10929305b37e4ba8b94217))
- Fixed `lucidcms seed` and `jobs:run` waiting forever to be picked from a list when there's no terminal. They now ask for a name. ([ab34f92](https://github.com/buildlucid/lucid-cms/commit/ab34f92bc5212f32454b83b2cf8d944d1b507914))
- Fixed deleting several documents at once not running `documents.afterChange` hooks. ([5ed49e3](https://github.com/buildlucid/lucid-cms/commit/5ed49e3396341bac0f385048ccf580cd1ac9090f))
- Fixed `replyTo` on emails sent with `toolkit.email.send` being dropped before the email was sent. ([b875d3b](https://github.com/buildlucid/lucid-cms/commit/b875d3b83f99ffcfdfcf2b276e4f4b29d74ab602))
- Fixed Node servers keeping memory for every request whose visitor left before it was answered, which grew for as long as the server ran. ([98d89db](https://github.com/buildlucid/lucid-cms/commit/98d89dbbdc076a382c8efdb28767e08cd80c06fe))
- Fixed `/cdn` keeping media files open after `HEAD` requests, and reading the rest of a file after its visitor left. ([44e2e2d](https://github.com/buildlucid/lucid-cms/commit/44e2e2d83a44a63d8551a3a33f2bba650617c0b3))
- Fixed many requests for new image variants at once using a lot of memory. Each variant is now made once, and at most four at a time. ([44e2e2d](https://github.com/buildlucid/lucid-cms/commit/44e2e2d83a44a63d8551a3a33f2bba650617c0b3))
- Fixed media files and the storage total being limited to 2 GiB on Postgres. ([257df92](https://github.com/buildlucid/lucid-cms/commit/257df92cc6212588b7fb8bd4781aa647a4f266ea))
- Fixed media, documents and users restored from the bin, or binned again, shortly before their retention ran out still being deleted for good. ([74ed8da](https://github.com/buildlucid/lucid-cms/commit/74ed8da2d02a5612854471e5adddf7d08e7af9ee))
- Fixed websites on other origins being blocked from showing public media when `http.security.headers.crossOriginResourcePolicy` is set. ([dd305ef](https://github.com/buildlucid/lucid-cms/commit/dd305ef3d037c8b46b74bcb1cb18feaad6017f07))
- Fixed plugin errors showing their translation key instead of their message, such as in logs. ([a6b4a6b](https://github.com/buildlucid/lucid-cms/commit/a6b4a6b8cd8e391e8baf59441ad120d1ad13814b))
- Fixed a resent email's status being overwritten when an earlier send finished later. ([b6f0a5e](https://github.com/buildlucid/lucid-cms/commit/b6f0a5e4f2bc3d94e11206730347b9b3865b81ac))
- Fixed the logo in built-in emails disappearing when mail apps such as Gmail recolor them for dark mode. The emails are now light, with a dark version for apps that support one, and the admin's email preview can show either. ([a905bab](https://github.com/buildlucid/lucid-cms/commit/a905babebfb0fc86f75ba3087e38f15668d719bb))
- Fixed a content API read made during a save caching the content from before it. ([04322b2](https://github.com/buildlucid/lucid-cms/commit/04322b2122725163848aedf3b359a86b0256bc6d))
- Fixed Reset Password locking out users who sign in without a password, such as through a login provider. ([04322b2](https://github.com/buildlucid/lucid-cms/commit/04322b2122725163848aedf3b359a86b0256bc6d))
- Fixed collections and locales removed from the config having their content deleted without warning once `retention.removedCollections` or `retention.removedLocales` ran out. Every sync now warns with the date it goes. ([04322b2](https://github.com/buildlucid/lucid-cms/commit/04322b2122725163848aedf3b359a86b0256bc6d))
- Fixed the media API accepting an image used elsewhere as a video's poster, which took it out of the library and deleted it with the video. ([04322b2](https://github.com/buildlucid/lucid-cms/commit/04322b2122725163848aedf3b359a86b0256bc6d))
- Fixed rich text saving links to script URLs, such as `javascript:`. ([04322b2](https://github.com/buildlucid/lucid-cms/commit/04322b2122725163848aedf3b359a86b0256bc6d))

## v0.19.0-alpha.0

### Features:

- Added environment release status filters and indicators to document lists and the page builder. ([8143341](https://github.com/buildlucid/lucid-cms/commit/81433415091ee5998a2c48872525ed598133f099))
- Added rich text tools for embedding bricks and documents, inserting document variables and uploading images directly in the editor. ([2b4a857](https://github.com/buildlucid/lucid-cms/commit/2b4a85755594bc0b1de0f4117d3772e24a7c1861))
- Added separate media storage and delivery adapters with processing states and public adapter data. ([17542d8](https://github.com/buildlucid/lucid-cms/commit/17542d849f4b71d753574ef3799b5ddec20f67a1))
- Added video playback sources and media metadata for dimensions and duration. ([6c2619a](https://github.com/buildlucid/lucid-cms/commit/6c2619a319b069dd2c263cd09a6de7c3a1678534))
- Added direct upload sessions with HTTP, multipart and TUS support. ([17542d8](https://github.com/buildlucid/lucid-cms/commit/17542d849f4b71d753574ef3799b5ddec20f67a1))
- Added direct media downloads to the admin media card actions with a confirmation prompt. ([89ecd0c](https://github.com/buildlucid/lucid-cms/commit/89ecd0c4b666fe8f5a45acc47ec2db7a259776e0))
- Added a publishing overview for tracking release status across collections and environments. ([f8c96ef](https://github.com/buildlucid/lucid-cms/commit/f8c96eff815a444307f47c6cb0648fe55d97a162))
- Added `preview: true` and same-origin default preview URLs for routed collections. ([1fd1b89](https://github.com/buildlucid/lucid-cms/commit/1fd1b8931459e16f3f95b60c20e4faf828079c9f))
- Preview tokens can now be resolved without integration credentials. ([1fd1b89](https://github.com/buildlucid/lucid-cms/commit/1fd1b8931459e16f3f95b60c20e4faf828079c9f))
- Added support for relation fields targeting single collections, including singleton document selection in the admin. ([bda5e4c](https://github.com/buildlucid/lucid-cms/commit/bda5e4ce4496da22f04adb4799d54bd75ca27255))
- Added collection-level content locale subsets and default locale overrides, with matching admin controls, API responses, validation, persistence and generated types. ([35dd4c3](https://github.com/buildlucid/lucid-cms/commit/35dd4c3b4053c0c259b519795df0e5761a35be36))
- Added durable jobs and recurring schedules, with retries, cancellation, queue adapters and admin monitoring. ([58f5653](https://github.com/buildlucid/lucid-cms/commit/58f565372a1aa64efdc9c95d1827e09d08a44a71))
- Added `defineToolkit` so plugins can register type-safe toolkit services. ([0782e55](https://github.com/buildlucid/lucid-cms/commit/0782e55f91a3c6754797dc754032666f99d09893))
- Added `defineContentApiRoute` for custom content endpoints with authentication and scope options. ([0782e55](https://github.com/buildlucid/lucid-cms/commit/0782e55f91a3c6754797dc754032666f99d09893))
- Added custom permissions and integration scopes through `lucid.config.access`, with labels, groups, user permission checks and generated type hints for middleware and routes. ([6edc70f](https://github.com/buildlucid/lucid-cms/commit/6edc70f520b7bffead784fd05fe81cb32536313b))
- Added toolkit services for uploading and managing media files. ([86668ff](https://github.com/buildlucid/lucid-cms/commit/86668ff5207d336442713db0cda01929b68a85d0))
- Added toolkit input validation, on-demand service loading and a dedicated toolkit entry point. ([5846dea](https://github.com/buildlucid/lucid-cms/commit/5846dea088bc80121fae7752814bc3d84342df44))
- Added typed document toolkit services for creating, updating, patching and deleting documents, with editable reads, conflict checks and collection schema access. ([c1e8dd9](https://github.com/buildlucid/lucid-cms/commit/c1e8dd9ac319cf31821d703b6d34b4da5d3d56ed))
- The admin SPA is now built programmatically from `@lucidcms/admin`, with live updates during development, cached builds and clearer server restart logs. ([9ee7347](https://github.com/buildlucid/lucid-cms/commit/9ee7347cb875e9c5b9cac99887d54eb62a218cd2))
- Added admin extensions for custom routes, slots, scripts and stylesheets through `config.admin`, with `defineAdminRoute`, `defineAdminSlot` and public components, hooks and services from `@lucidcms/admin`. ([b98295c](https://github.com/buildlucid/lucid-cms/commit/b98295c93be9a5336d77605d8b0c40694fb263e0))

### Breaking Changes:

- Replaced the legacy media and image processor config with `media.storage` and `media.delivery`. Image cache settings now live under `media.images.cache`. ([17542d8](https://github.com/buildlucid/lucid-cms/commit/17542d849f4b71d753574ef3799b5ddec20f67a1))
- Moved media file properties to the top level of media responses and added status, delivery and media metadata fields. ([6c2619a](https://github.com/buildlucid/lucid-cms/commit/6c2619a319b069dd2c263cd09a6de7c3a1678534))
- Renamed the media URL processing APIs to `resolveUrl`. Image transformations now use configured presets and supported formats. ([6c2619a](https://github.com/buildlucid/lucid-cms/commit/6c2619a319b069dd2c263cd09a6de7c3a1678534))
- Collection preview objects now require an explicit `enabled` flag, so URL and breakpoint settings can remain configured while previews are disabled. ([1fd1b89](https://github.com/buildlucid/lucid-cms/commit/1fd1b8931459e16f3f95b60c20e4faf828079c9f))
- The content preview endpoint now accepts tokens in a POST request body and returns only their mode and expiry. ([1fd1b89](https://github.com/buildlucid/lucid-cms/commit/1fd1b8931459e16f3f95b60c20e4faf828079c9f))
- Document responses now return referenced documents, media and users in a top-level `refs` object. ([ba14393](https://github.com/buildlucid/lucid-cms/commit/ba14393b39cc5834fdf14ed762cc818eaf7629b1))
- Reorganised the public `@lucidcms/core` exports around the package root and the `/extension` and `/types` entry points. ([a131c25](https://github.com/buildlucid/lucid-cms/commit/a131c25d4681ce2ca58e4b26f2e0795a690d97c6))
- Removed the `@lucidcms/core/toolkit` entry point. Import `createToolkit` from `@lucidcms/core` and toolkit types from `@lucidcms/core/types`. ([5908439](https://github.com/buildlucid/lucid-cms/commit/5908439f3df7132e842c711e74bf2f561b7dc9d3))
- Media text values now return a string when unassigned, or a locale record when translated. ([beef1ba](https://github.com/buildlucid/lucid-cms/commit/beef1ba6d86b1a2721e7650a3dd27e6dddbb3309))
- Role names and descriptions are now plain strings. ([beef1ba](https://github.com/buildlucid/lucid-cms/commit/beef1ba6d86b1a2721e7650a3dd27e6dddbb3309))
- Hook handlers now receive one object containing context, toolkit, data and metadata. ([a6b3c59](https://github.com/buildlucid/lucid-cms/commit/a6b3c59a224e96dc746e1e961a88f31ced9f8239))
- Job handlers now receive `{ context, input, execution, toolkit }`. Job descriptions receive `{ input }`, and permanent failure handlers receive `{ context, failure, toolkit }`. ([a70078f](https://github.com/buildlucid/lucid-cms/commit/a70078f24a08907a33396030283a2fc9f6272431))
- Migration `up`/`down` callbacks and seed handlers now receive `{ context, toolkit }`, with the toolkit bound to the active database context. ([a70078f](https://github.com/buildlucid/lucid-cms/commit/a70078f24a08907a33396030283a2fc9f6272431))
- Database adapters must define `limits.maxQueryParameters`. ([a70078f](https://github.com/buildlucid/lucid-cms/commit/a70078f24a08907a33396030283a2fc9f6272431))

### Bug Fixes:

- Fixed custom field reference validation accepting soft-deleted entries. ([83425cd](https://github.com/buildlucid/lucid-cms/commit/83425cd414f37171c529734f10ccf525675e73e3))
- Fixed content document endpoints not running document `afterFetch` hooks. ([155d3b9](https://github.com/buildlucid/lucid-cms/commit/155d3b923728d27d495c93e9ed053eccff8868d7))
- Fixed configured queue, email, KV and media storage adapters silently falling back to built-in adapters when setup failed. ([a31dc73](https://github.com/buildlucid/lucid-cms/commit/a31dc73de9346ae05343fdcd0f1338ce02fe1508))
- Content now stays unassigned when no locales are configured and uses the current default locale when one is added. ([beef1ba](https://github.com/buildlucid/lucid-cms/commit/beef1ba6d86b1a2721e7650a3dd27e6dddbb3309))

## v0.18.0-alpha.0

### Features:

- Added expiry options and user scoping to integrations, allowing API keys to use the owning user's permissions. ([4c25d6a](https://github.com/buildlucid/lucid-cms/commit/4c25d6a5681cb1e7bea7cfe03e52904f493095b8))
- Added OAuth 2.0 support for external integrations, with user and system scoped connections, registered applications, consent, token refresh and revocation. ([98f560f](https://github.com/buildlucid/lucid-cms/commit/98f560f96b53740face220dbf3894a604737c417), [f1b41cf](https://github.com/buildlucid/lucid-cms/commit/f1b41cf9e331c7350dbd8bad68e893583acf37ca))
- Improved SSO auth provider support with dedicated OAuth 2.0 and OpenID Connect adapters, PKCE and stricter callback validation. ([98f560f](https://github.com/buildlucid/lucid-cms/commit/98f560f96b53740face220dbf3894a604737c417))
- Added a user-scoped content account endpoint with explicit integration consent. ([6a28947](https://github.com/buildlucid/lucid-cms/commit/6a28947e5c0a9bcfff4c508b0686ef19e182b389))
- Added project and plugin data seeds with `defineSeed`, configurable sources and new seed CLI commands. ([0eab83f](https://github.com/buildlucid/lucid-cms/commit/0eab83f36266e3cf09488de30fe2dd7c3a6fd9c5))
- Added anonymous telemetry for setup and initial `dev`, `serve` and `build` outcomes, with config and environment opt-outs. ([35ccfbb](https://github.com/buildlucid/lucid-cms/commit/35ccfbbb4dea6751c66be3a06eed8e082e34a48c))
- Added quarter-turn rotation support to image presets. ([9277119](https://github.com/buildlucid/lucid-cms/commit/92771192886ccd8d4a896eb3a5e5a7fdd8de0614))
- Added a `tables` config option, plus plugin exports for `defineTable` and column codecs, so projects and plugins can describe custom tables and JSON columns consistently across database adapters. ([6079ade](https://github.com/buildlucid/lucid-cms/commit/6079adea633eb538d731af6191dcdc346ac9a024))
- Added document duplication support to the API and admin UI. ([51ff128](https://github.com/buildlucid/lucid-cms/commit/51ff128c39f53784398dba77749ba7fd6e379c39))
- Added light mode support to the admin SPA, with automatic system preference detection and per-device controls for choosing System, Light or Dark appearance. ([e108c14](https://github.com/buildlucid/lucid-cms/commit/e108c141c1058e8eb3aa2ff0545f920f36490045))

### Breaking Changes:

- Renamed client endpoints to content endpoints, moving routes from `/client` to `/content` and updating related APIs, types and internal terminology. ([4c25d6a](https://github.com/buildlucid/lucid-cms/commit/4c25d6a5681cb1e7bea7cfe03e52904f493095b8))
- Renamed client integrations to integrations across the APIs, types, services and admin UI. ([4c25d6a](https://github.com/buildlucid/lucid-cms/commit/4c25d6a5681cb1e7bea7cfe03e52904f493095b8))
- Dropped support for the multiple tenants experiment. ([9994698](https://github.com/buildlucid/lucid-cms/commit/999469889a146868fb50acab45d318fc7815ccfb))
- Changed media translations in API responses from arrays to locale-keyed records. ([6a28947](https://github.com/buildlucid/lucid-cms/commit/6a28947e5c0a9bcfff4c508b0686ef19e182b389))
- Custom migrations now receive a full service context and run after core migrations, collection migrations and sync. ([0eab83f](https://github.com/buildlucid/lucid-cms/commit/0eab83f36266e3cf09488de30fe2dd7c3a6fd9c5))
- Reworked database queries around the managed `context.db.query(...)` Kysely API. Custom queries must now use this API for Lucid's logging, validation and consistent value handling across database adapters. ([6079ade](https://github.com/buildlucid/lucid-cms/commit/6079adea633eb538d731af6191dcdc346ac9a024))

### Bug Fixes:

- Fixed cleared number custom fields being coerced to zero, which allowed required fields to save empty. ([bf66941](https://github.com/buildlucid/lucid-cms/commit/bf669413ff2e734363ec2e7a80786ae2af79d60e))
- Fixed optional datetime custom fields failing to save with PostgreSQL when left empty. ([c95302b](https://github.com/buildlucid/lucid-cms/commit/c95302b988ffe7944ee9f71ae1d49bbb7e9f39b8))
- Fixed saved image crops reapplying rotation and skew to the cropped derivative when reopened instead of restoring the crop against the original image. ([27e42a0](https://github.com/buildlucid/lucid-cms/commit/27e42a01fe59c1a755d41968d7cd05d1f9dc7247))
- Fixed JSON code fields being returned as objects or arrays instead of strings, which could cause the admin editor to hang. ([6079ade](https://github.com/buildlucid/lucid-cms/commit/6079adea633eb538d731af6191dcdc346ac9a024))

## v0.17.0-alpha.0

### Features:

- Added support for filtering documents by custom fields on related documents, with generated types for implicit and collection scoped relation filters. ([5bfea68](https://github.com/buildlucid/lucid-cms/commit/5bfea68d80e1436ac2ac481d4be1cc057d3480f3))
- Added shared host bootstrapping, runtime-defined host entrypoints and config dependency tracking for framework integrations such as Astro. ([32c13e9](https://github.com/buildlucid/lucid-cms/commit/32c13e966c6bcd4c019951c213c22fefe0d9deef))
- Added risk-aware automatic collection migrations, with safe schema changes applied automatically, approval gates for warning and destructive operations, grouped migration status reporting, and runtime schema checks for changed column definitions. The `migrate` command now uses `--yes` and `--allow-destructive` for non-interactive approval. ([e822ff5](https://github.com/buildlucid/lucid-cms/commit/e822ff507c1759ec2230415b4dbd182a2c6f633e))
- Added collection-specific document permissions and client integration read scopes, generated automatically for every registered collection. ([ff60146](https://github.com/buildlucid/lucid-cms/commit/ff60146a2c6f6505162f28cdf560b9716f005048))
- Added checkbox custom field support to document sorting, including admin sort options and generated client sort types. ([00d8788](https://github.com/buildlucid/lucid-cms/commit/00d87888e50ab5815b5769f38ca09c05ea25fbf8))
- Added per-request IDs to API responses and structured log entries, with incoming `X-Request-Id` propagation. ([e4aa467](https://github.com/buildlucid/lucid-cms/commit/e4aa46752153955fc1853aec6eeb16a79bcb5a3d))

### Breaking Changes:

- Simplified access configuration by removing `access` from `lucid.config` and custom permission overrides from collections, environments and workflows. Lucid now uses internal permissions and collection-generated document permissions. ([ff60146](https://github.com/buildlucid/lucid-cms/commit/ff60146a2c6f6505162f28cdf560b9716f005048))
- Reworked logging around one process-level logger and managed transport objects. Custom logger transports must now implement `write(entry)` instead of accepting `(level, log)`, may implement `flush` and `destroy`, and no longer expose public CLI buffering controls. ([e4aa467](https://github.com/buildlucid/lucid-cms/commit/e4aa46752153955fc1853aec6eeb16a79bcb5a3d))
- CLI errors now render inline on stderr, and the CLI logger no longer exposes `formatZodError`. ([d066c74](https://github.com/buildlucid/lucid-cms/commit/d066c74268a55f193d11f75e3acbb37b72484aa2))
- Reworked database and runtime lifecycles around explicit connections and invocations. Database adapters now use `connect()`, `createApp` is internal, and runtimes use `createLucidHost` and `createInvocation()` to manage connections, startup and shutdown. ([6cc8443](https://github.com/buildlucid/lucid-cms/commit/6cc844309b8403c756d0f213ce39ebe68a2865cf))

### Bug Fixes:

- Fixed datetime fields without defaults repeatedly requiring collection migrations. ([2b8faf6](https://github.com/buildlucid/lucid-cms/commit/2b8faf64517b17880ddc80a7f5726e11c738e5cc))
- Fixed translation and custom migration package sources failing to resolve in monorepo apps. ([872609c](https://github.com/buildlucid/lucid-cms/commit/872609c16645d7611919df54db1452cd7f9543e4))
- Fixed required rich text custom fields accepting empty editor content. ([2a27252](https://github.com/buildlucid/lucid-cms/commit/2a272527692ccc7922c8624d89ffe5750ad2365c))
- Fixed extra space appearing below the document builder after switching tabs. ([385c551](https://github.com/buildlucid/lucid-cms/commit/385c5515dcd36af1b2d59547cb153d35f5074a69))
- Fixed failed document creates and updates leaving orphaned or empty documents when using database adapters without transaction support. ([8e9c911](https://github.com/buildlucid/lucid-cms/commit/8e9c911f4ced55856b9d5bbdca1e1c00f2c8e3e6))
- Fixed unclosed collection and brick repeaters not being reported during config validation. ([9e47890](https://github.com/buildlucid/lucid-cms/commit/9e47890a15984c99cc4952ca2493856f559cccdb))
- Fixed collection preview URL callbacks including fields from every registered collection. ([9e47890](https://github.com/buildlucid/lucid-cms/commit/9e47890a15984c99cc4952ca2493856f559cccdb))
- Fixed Vite dynamic import analysis warnings for intentionally runtime-resolved migration and Astro bridge modules during development startup. ([971e993](https://github.com/buildlucid/lucid-cms/commit/971e993aa2d0a86f86e8a593d47cf11e2c284a3f))
- Fixed the document revision history pinning the latest version above newer entries and ignoring auto-save updates when ordering the timeline. ([43975e2](https://github.com/buildlucid/lucid-cms/commit/43975e2b31c01f6d77b4a752c4c2baabb57e4565))
- Fixed non-HTTP services always using English instead of the configured interface locale. ([6cc8443](https://github.com/buildlucid/lucid-cms/commit/6cc844309b8403c756d0f213ce39ebe68a2865cf))

## v0.16.0-alpha.0

### Features:

- Added live document previews to the page builder, with configurable preview URLs and controls for resizing and zooming the embedded page. The client preview runtime restores scroll position and lets clicks in the preview reveal and highlight the matching builder field. ([fa5be68](https://github.com/buildlucid/lucid-cms/commit/fa5be68ded3d83e91f180ae698553df26ab6e016))
- Improved document builder performance for large pages with many bricks and nested repeaters by indexing field lookups and reducing unnecessary reactive work during editing, reordering and auto-save. ([8870de6](https://github.com/buildlucid/lucid-cms/commit/8870de6536ef26bd50fd7172f48deeec6629a585))
- Added the ability to remove crops from images and video posters, restoring the original presentation while retaining the previous crop object for stable stale URLs.([f686896](https://github.com/buildlucid/lucid-cms/commit/f686896265ef6f155e27f8af34059f4f2ad172e6))
- Added field-level `useAsLabel` support for configuring document labels. ([2f0e8e9](https://github.com/buildlucid/lucid-cms/commit/2f0e8e99287ae54d9b08041edaa499d749a30f87))
- Added relation custom field support in document listing columns. ([2f0e8e9](https://github.com/buildlucid/lucid-cms/commit/2f0e8e99287ae54d9b08041edaa499d749a30f87))
- Added color custom field support in document listing columns. ([2f0e8e9](https://github.com/buildlucid/lucid-cms/commit/2f0e8e99287ae54d9b08041edaa499d749a30f87))
- Improved document builder performance for tabbed layouts by reducing repeated work and loading inactive tabs and collapsible content only when needed. ([4c73b6d](https://github.com/buildlucid/lucid-cms/commit/4c73b6d474937fb6c4425fe8b45fc3029720963c))
- Added grouped OR filter support with `filter[or][groupIndex][key:operator]` query params, shared backend query-builder handling, document custom-field filtering, admin query-state support, and toolkit filter array shorthand. ([536a957](https://github.com/buildlucid/lucid-cms/commit/536a9571ae7c8bf32d546059afa00a0a03798315))
- Added new filter builder UI for documents with OR support and full collection/brick custom field filtering. ([bc9bccc](https://github.com/buildlucid/lucid-cms/commit/bc9bccc40d360b6861b231836d5151312669f15f))
- Migrated all filters to use the new filter builder UI instead and widened what fields are supported across all resources. ([1062d8f](https://github.com/buildlucid/lucid-cms/commit/1062d8f585f15be9fdac3f1834f6f72127d5e5a8))
- Added a new range custom field with single or dual-thumb sliders, decimal step support, validation, filtering, document listing support and typed output. ([79896d4](https://github.com/buildlucid/lucid-cms/commit/79896d45a8260a678592d4bd96d485b582012f52))
- Added focal-point-aware image processing with configurable `fit` modes on image presets. The Sharp adapter now positions cover crops using the media's normalized focal point. ([f686896](https://github.com/buildlucid/lucid-cms/commit/f686896265ef6f155e27f8af34059f4f2ad172e6))

### Breaking Changes:

- Renamed the collection field listing option from `listing` to `showInList` for clarity. ([2f0e8e9](https://github.com/buildlucid/lucid-cms/commit/2f0e8e99287ae54d9b08041edaa499d749a30f87))
- Replaced raw SQL-like filter operators with semantic text operators (`contains`, `not-contains`, `starts-with`, `not-starts-with`, `ends-with`, and `not-ends-with`) and standardised multi-word operators as hyphenated tokens (`not-in` and `is-not`). Existing filter query strings and toolkit calls using `like`, `not like`, `not in`, or `is not` must be updated; `%` and `_` in filter values are now treated as literal text. ([2c1a6b4](https://github.com/buildlucid/lucid-cms/commit/2c1a6b4422fbb7366af152c12e826b96fc41985c))
- Environment schemas are no longer accepted through the `env` property of `configureLucid`. To enable environment validation and generated typing, optionally export a named `env` schema from `lucid.config.ts`, for example `export const env = z.object({ ... })`; omit the export when no schema is needed. ([8d51eba](https://github.com/buildlucid/lucid-cms/commit/8d51ebafedc77b2450786f5d6827e870e532d2de))
- Reworked media crops as owned derivatives and simplified media responses with type-specific fields and file data under `file`. ([de1c61e](https://github.com/buildlucid/lucid-cms/commit/de1c61e801d1812310c467f291650ef6f8deb5f5))
- Image processor results now require a `processed` discriminator to distinguish passthrough and transformed output.
- Release request comments now use structured rich text values instead of plain text strings. ([2df1281](https://github.com/buildlucid/lucid-cms/commit/2df1281babe458d8c50586d630c4a619f21a9cd5))

### Bug Fixes:

- Fixed checkbox custom field filters for true and false values. ([5710346](https://github.com/buildlucid/lucid-cms/commit/571034652c041bbdcb7d3b64795b7ed523117213))
- Fixed relation custom field filters with non-numeric values crashing generated relation table queries. ([5948ba5](https://github.com/buildlucid/lucid-cms/commit/5948ba5b6643e940ebfa043787cad2dea3e4bc63))
- Fixed profile pictures stretching across admin preview cards. ([ff1586c](https://github.com/buildlucid/lucid-cms/commit/ff1586cd35df7cd09e73690e853df99e2274bbba))
- Fixed passthrough images being served with transformed MIME types, restoring SVG streaming and previews. ([ee630e6](https://github.com/buildlucid/lucid-cms/commit/ee630e6a9d7a05e924d6a19aead5b03518faffc0))
- Fixed release request notification emails linking to the outdated publish operation route. ([2df1281](https://github.com/buildlucid/lucid-cms/commit/2df1281babe458d8c50586d630c4a619f21a9cd5))

## v0.15.0-alpha.0

### Features:

- Added orderable collections via the new `orderable` config flag, with internal fractional order keys, `order` sort support, and an admin order mode for drag-and-drop document reordering. ([f1d4e1b](https://github.com/buildlucid/lucid-cms/commit/f1d4e1b61699d57af9eb723b69b04671369aeed5))
- Added document sorting by top-level collection custom fields using underscore-prefixed sort keys such as `sort=_title,-_publishedAt`. Supported for scalar fields including `text`, `textarea`, `number`, `datetime` and `select`. ([e2ead58](https://github.com/buildlucid/lucid-cms/commit/e2ead5837b1a5535ad5e98f6fd5c89c8ca2c1370))

### Breaking Changes:

- Email templates are now loaded from `.mustache` or `.html` files, and core no longer ships or compiles MJML. The bundled MJML sources now live in the private `@lucidcms/email-templates` workspace package, which generates the default templates before core builds. ([d68e8f1](https://github.com/buildlucid/lucid-cms/commit/d68e8f16dd1b6f83dcb1552062ed694a44559598))
- Renamed the `document` custom field to `relation`: use `.addRelation()` instead of `.addDocument()`, and `type: "relation"` instead of `type: "document"`. ([f477cf2](https://github.com/buildlucid/lucid-cms/commit/f477cf2c3ac8eb62c73b30592c6aacdb1bf428be))
- Structured sort descriptors now use `direction` instead of `value`, for example `{ key: "updatedAt", direction: "desc" }`. Query string sort syntax is unchanged. ([e2ead58](https://github.com/buildlucid/lucid-cms/commit/e2ead5837b1a5535ad5e98f6fd5c89c8ca2c1370))

### Bug Fixes:

- Fixed select fields in document listing rows to display option labels. ([aac60a9](https://github.com/buildlucid/lucid-cms/commit/aac60a9179d8334e1e1fa850b5712fa4d521ffb7))

## v0.14.0-alpha.0

### Features:

- Added custom migration support for plugins and projects via a new `migrations.sources` config key, with a project root `migrations` directory picked up automatically. ([d270b41](https://github.com/buildlucid/lucid-cms/commit/d270b418c21af1bd01d0d53318e21bcc84355a87))
- Added a `migrate:new` CLI command that scaffolds a timestamped migration file. ([d270b41](https://github.com/buildlucid/lucid-cms/commit/d270b418c21af1bd01d0d53318e21bcc84355a87))
- Added a read-only `migrate:status` CLI command that reports applied, pending and missing migrations along with pending collection migrations. Pass `--check` to exit non-zero when work is pending or history is unhealthy, for use in CI and deploy pipelines. ([d270b41](https://github.com/buildlucid/lucid-cms/commit/d270b418c21af1bd01d0d53318e21bcc84355a87))
- Added conditional custom field rendering with local field-scope rules, translation-aware resolution and validation that skips hidden fields and containers. ([e8e3ff9](https://github.com/buildlucid/lucid-cms/commit/e8e3ff9194839d493dece25850a533d8f017ec7c))
- Added layout-focused custom fields: `addSection`/`endSection` and `addCollapsible`/`endCollapsible` builder support for grouping fields in the document editor, with an `output: "nested" | "inline"` option controlling whether children nest under the field key in client document responses. ([62d98f2](https://github.com/buildlucid/lucid-cms/commit/62d98f2e70941057b3bfabfb5662f72e60ab206d))
- Added tab support to collection fields, matching the existing brick tab behaviour. ([62d98f2](https://github.com/buildlucid/lucid-cms/commit/62d98f2e70941057b3bfabfb5662f72e60ab206d))
- Added a `ui.width` option (`12 | 8 | 6 | 4 | 3`) to custom fields, rendering field lists on a responsive 12-column grid in the admin with a full-width fallback on mobile. ([62d98f2](https://github.com/buildlucid/lucid-cms/commit/62d98f2e70941057b3bfabfb5662f72e60ab206d))
- Added a `code` custom field with an admin CodeMirror editor, language selection, syntax highlighting, validation, AI generation, configurable languages, and typed client output. ([8c44a57](https://github.com/buildlucid/lucid-cms/commit/8c44a5702f9a49346e7bd021ce889f30804cebb3))

### Breaking Changes:

- Moved the image processor to the adapter pattern that media, KV, emails and queues use for consistency and lifecycle support. The Sharp plugin has been updated to reflect this. ([0022b2c](https://github.com/buildlucid/lucid-cms/commit/0022b2c1956dcf8853b0c8034dfdd8962b47a0cc))

### Bug Fixes:

- Fixed `migrate:reset` and `migrate:fresh` failing on SQLite based adapters when dropping tables. Core tables contain circular foreign key references (eg. users and media) that no drop order can satisfy, so foreign key enforcement is now disabled (or deferred on D1) while tables are dropped. ([d270b41](https://github.com/buildlucid/lucid-cms/commit/d270b418c21af1bd01d0d53318e21bcc84355a87))
- Improved config validation for when Lucid is being built. Env vars aren't validated on build and certain required config that is never needed on build has dummy values inserted. This fixes Cloudflare Worker build runner where we cant pass it a config.secrets via an environment variable. ([cb0877b](https://github.com/buildlucid/lucid-cms/commit/cb0877bfd20dbb7372174367b724c9a61ccc691d))
- Fixed client integration authentication so cached integration metadata can no longer bypass verification of the presented API secret. ([652d14b](https://github.com/buildlucid/lucid-cms/commit/652d14b5234ee3d062d782bbfd38391f47421e43))
- Fixed the document custom field selector sending an invalid `include=fields` document query, which caused validation errors after the typed ref include changes. ([421000a](https://github.com/buildlucid/lucid-cms/commit/421000a4bcfe18bf9192137d5630b9aea8a84cd8))
- Fixed localized required custom fields so every configured locale must provide a value. ([354f224](https://github.com/buildlucid/lucid-cms/commit/354f224fc3527f472e912d91902f82f338d9c588))
- Fixed document auto-save tracking for document, media and user custom fields so selecting and clearing relation values both retrigger auto-save and keep the save state in sync. ([5ce6782](https://github.com/buildlucid/lucid-cms/commit/5ce6782dff3dbda8047d6647fe759f467b2f1962))
- Fixed document, media and user custom fields so removing a selected item clears matching validation errors. ([5ce6782](https://github.com/buildlucid/lucid-cms/commit/5ce6782dff3dbda8047d6647fe759f467b2f1962))
- Fixed JSON custom fields so they default to an empty value, allow blank input, store empty values as `null`. ([5bf6edb](https://github.com/buildlucid/lucid-cms/commit/5bf6edbad9dc95168e84b16e4bd6d06147211260))
- Updated client integration scopes so translations are used and options are selected by default. ([39e4c80](https://github.com/buildlucid/lucid-cms/commit/39e4c806c8f6440c745f21e7bb9124567079f527))

## v0.13.0-alpha.0

### Features:

- Complete UI refresh across the SPA. The design is much simpler, tighter and better organised with a number of UX improvements all over.
- Added optional multi-tenant support across the config, admin SPA, APIs and storage adapters.
- Added document environments for releasing content to targets such as staging and production.
- Added document release request support with reviewers, comments, approvals, rejections and snapshot views.
- Added document release scheduling support through the queue system.
- Added document workflows with configurable stages, assignees, transition permissions and publish targets.
- Added custom permission support and config-managed roles that are synced from code and locked in the SPA.
- Added configurable SSO support via OAuth 2.0/OpenID Connect, allowing users to authenticate with their existing accounts from major identity providers.
- Created and published 3 official auth provider plugins (GitHub, Google, and Microsoft) for seamless third-party authentication.
- Password based authentication is now opt out, giving you the flexibility to disable local authentication and enforce SSO only access if required.
- Added AI image generation support for the media library, including guidance presets, source images and usage tracking.
- Added AI alt text generation support for media, with locale-aware output and optional editor instructions.
- Added AI custom field value generation, allowing supported fields to generate structured values from field config, guidance and document context.
- Implemented the license endpoints and settings page so you can license Lucid CMS for production use.
- Integrated licensing in a new settings page.
- Added a new server-side toolkit for reading documents, media and locales, as well as sending emails from application code.
- The admin SPA is now pre-built and served, making CLI build and serve commands considerably faster.
- Added an env schema to lucid.config, giving validated and typed environment variables inside the config callback.
- Reworked lucid.config around clearer top-level runtime, database, environment and CMS config concerns.
- Moved Sharp, filesystem media, worker queues and SQLite KV into first-party packages to keep core lighter.
- Implemented a new adapter-based queue system for background jobs, cron tasks and email sending.
- Published new Cloudflare Queue and Cloudflare KV plugins.
- Added folder support to the media library so you can organise your media better and run batch operations on them.
- Media items can now be marked as private, restricting access to authenticated users only. Private media is stored separately from public media and requires authentication to stream.
- Create shareable links for any media item with optional password protection and expiry dates. Perfect for sharing confidential files with clients or external collaborators without requiring them to have an account.
- Media can now be soft deleted and restored.
- Implemented the UI and functionality so that deleted users and documents can be restored and viewed.
- Soft-delete retention days is now configurable for locales, collections, documents, users and media.
- Added resumable media upload support, including awaiting-sync tracking and cleanup.
- Support for "unlimited" media storage by setting the media.limits.storage to false in your config. This is on by default.
- Added support on the document page builder to upload media directly, meaning you don't have to save and exit to accomplish this anymore.
- Document revisions now get have retention config and a CRON job to handle cleanup of expired revisions.
- Added email attachment and priority support.
- A new simulate option has been added to the email config, allowing plugins and developers to simulate a successful submission without actually having to send an email. Useful for development.
- The Resend plugin now supports Resend’s webhook feature. Along with changes to the email strategy and sending service, this means deliverability can now be tracked.
- User logins are now tracked and visible on the view user panel within the SPA. To support getting the user's IP, the runtime adapters now expose a runtimeContext to the app which includes a getConnectionInfo fn.
- Added support for hooks and a checkCompatibility callback for plugins. The hooks include initwhich is called when the plugin initialized on processing the config along with a build hook that allows plugins to return artifacts that runtime adapters can copy, compile or run custom actions against.
- Files within the current working directories public directory and any paths added to a new compiler option copyPublic config will now get copied to the out directory on build.
- A new compiler option to add ignored files and directories for the dev watcher has been added to the config.
- Added support for a new migration:rollbackcommand so that migrations can be reverted one-by-one or use the --steps flag to run multiple at a time.
- Added support for a new migration:reset command to reset your database.
- Added support for a new migration:fresh command that resets and re-runs all of the migrations.
- Added a new CLI command to trigger specific CRONs to run.
- New CLI command to run sync tasks.
- Updated the CDN fallback to no longer stream and instead just redirect to help server load, and added support for setting a fallback for images and video now based on the given Sec-Fetch-Dest header instead of only supporting a fallback for images.

### Breaking Changes:

- Sweeping adjustments across the config shape for better DX and extensibility in the future.
- Config changes across the collection brick and field builders.
- Americanised the config and any other APIs. Translations within core and the admin SPA have also been updated.
- Renamed the `disableSwagger` config to `http.openAPI.enabled' to better reflect what it does. Swagger also hasn't been used for this for a while.
- Reworked the email migration file so that we store transactions separately as well as added and removed some existing columns.
- Reworked media translations so they are stored in their own table instead of a generic translation table.
- Plugins no longer expect you to return a mutated config and instead use immer and require a recipe callback.

### Bug Fixes:

- Fixed a bug with the dev CLI command and the SQLite DB adapter where the DB files weren't being ignored by the watcher. ([4492d0b](https://github.com/buildlucid/lucid-cms/commit/4492d0bf3edac7b53809287b8c4b868f2be0b72c))
- Fixed a bug with the cron implementation where it didnt have the full ServiceContext being passed to it. This meant it couldn't connect to the database or push to the queue. Fixed for both runtime adapters. ([a8f2057](https://github.com/buildlucid/lucid-cms/commit/a8f20571c76a9b3dd23e10daaf94cdef35136a84))
- Fixed SPA request response handler bug where we expected a response body from 201 responses. ([cf73786](https://github.com/buildlucid/lucid-cms/commit/cf7378636d564df3759fbc2f66311a5b0649af6d))
- Fixed CSRF endpoint issue where the the status was incorrect. ([b2dda99](https://github.com/buildlucid/lucid-cms/commit/b2dda9999aff8c4e533e01b51bd69c647eb6a9c4))
- Fixed configuration caching issue in dev mode. The dev command now runs in a single process instead of spawning child processes, resulting in faster and more reliable hot-reloading. ([f68756e](https://github.com/buildlucid/lucid-cms/commit/f68756e7d605e896306f723dd35964ce2941fc51))
- Fixed an issue with processed images where you could process already processed images. Now if you attempt to process an already processed image, we will just serve the processed image directly.

## v0.12.0-alpha.1

### Features:

- Dropped handlebars and replaced it with a basic fn to replace variables instead. This allows the email rendering to work in Cloudflare workers. ([64b3eef](https://github.com/buildlucid/lucid-cms/commit/64b3eefee342b84c0acfac0b6e6accf757c6b037))
- Added a new `preRenderedEmailTemplates` config option which take priority over the `email-templates.json` dynamic import. ([64b3eef](https://github.com/buildlucid/lucid-cms/commit/64b3eefee342b84c0acfac0b6e6accf757c6b037))

## v0.12.0-alpha.0

### Features:

- Migrated from Fastify to Hono to facilitate multi-runtime support.
- A new NodeJS adapter package has been created and deployed to NPM. This allows Lucid to be deployed to any NodeJS environment.
- A new Cloudflare adapter package has been created and deployed to NPM. This allows Lucid to be deployed to Cloudflare workers.
- Core now ships a CLI for running the dev server, building for deployment, migrating and running seeds.
- Implemented a new auto save feature for collections. ([5448b30](https://github.com/buildlucid/lucid-cms/commit/5448b30dae8d1ba5878ef856d6bb3ec0b0e9d287))
- A new initial admin user flow has been added so you can set the admin user up how you like instead of being prompted after logging in. ([189ab48](https://github.com/buildlucid/lucid-cms/commit/189ab4898f2d6581dc7504d7cb0298390c06a09c))
- A new first-party Resend plugin has been published, along with some new email table columns for storing metadata on the strategy and the any response data. ([54bb98f](https://github.com/buildlucid/lucid-cms/commit/54bb98f3e2cd4937d5e06bc9045d323dfe79a2ac))
- New client only endpoint for getting the media src which supports converting and resizing images. ([045c6d0](https://github.com/buildlucid/lucid-cms/commit/045c6d0e8e199a81c6b4d19a64b3100a0f2edb02))
- Implemented image presets in the media config. This allows you to define custom image sizes and formats. You can then pass the key to the CDN endpoint to process an image based on that preset. ([690fbfc](https://github.com/buildlucid/lucid-cms/commit/690fbfc800c9ca3451aed41a765c269069117403))
- The media config now supports a new urlStrategy callback so if you don't want to stream media via our CDN route you can set a strategy that used to generate media URLs within the CMS. ([185b118](https://github.com/buildlucid/lucid-cms/commit/185b118f36937ab7fbd3c15ea40f19ebe7264300))
- Removed the fast-average-color-node and blurhash dependencies from core. Instead image metadata is worked out and supplied via the SPA. ([a1fcec9](https://github.com/buildlucid/lucid-cms/commit/a1fcec9))
- Implemented a new media config option for supplying your own image processor along with making the Sharp dependency optional. This is in preparation for supporting other runtimes where Sharp may not be supported. In this case you can pass an exported passthroughImageProcessor fn or supply your own custom one. ([04b7f20](https://github.com/buildlucid/lucid-cms/commit/04b7f20))
- Email MJML templates are now prerendered on dev/build CLI commands meaning we don't have to bundle MJML. ([04b42b5](https://github.com/buildlucid/lucid-cms/commit/04b42b50ca7e4acdda884c8fd7c4801e137592e6))
- Collections columns are no longer removed from the DB via the collection migration. ()
- The page builder and revisions pages now include an alert when a migration is needed, fields also display an icon indicating that they haven't been migrated yet. ([febbdf5](https://github.com/buildlucid/lucid-cms/commit/febbdf5258a1e79c27102627e463683757a6a74d))
- Added config options to configure CORS origins and headers. ([9ecec69](https://github.com/buildlucid/lucid-cms/commit/9ecec69bb1657db61a6d7ef27ec2adb5b87e93d8))
- Selected brick tabs are now persisted in local storage. ([a21d947](https://github.com/buildlucid/lucid-cms/commit/a21d9479caa0435f994046ee674d3805fe05c462))

### Breaking Changes:

- The CDN endpoint no longer supports width, height or quality params for image resizing/processing. The format query param is now locked behind a disabled by default `media.images.allowFormatQuery` option. ([690fbfc](https://github.com/buildlucid/lucid-cms/commit/690fbfc800c9ca3451aed41a765c269069117403))
- Media config limits now use byte-based names: `limits.storageBytes`, `limits.uploadBytes`, `limits.processedImagesPerFile`, and `images.storeProcessed`. ([690fbfc](https://github.com/buildlucid/lucid-cms/commit/690fbfc800c9ca3451aed41a765c269069117403))
- Fallback image config no longer accepts a boolean to denote it should stream the local 404 image. Instead we just support remote URLs now or the standard 404 response. ([0893f27](https://github.com/buildlucid/lucid-cms/commit/0893f27d79c8535bde5397edc4aa7bb53c4762a5))
- The argon2 package has been replaced with @‌noble/hashes scrypt due to not being supported in some serverless environments. ([8191b1b](https://github.com/buildlucid/lucid-cms/commit/8191b1be7735cca97fed37b91290fec4483af720))
- Dropped the need for the lucid-client-key for authenticating with the client integrations. This is now encoded in the API key you receive on creating/regenerating a client integration. ([0528f28](https://github.com/buildlucid/lucid-cms/commit/0528f28e8cf79a44b08cee6edbef4b2b39c199c7))

### Bug Fixes:

- Video streaming is now correctly setup with range headers so you can scrub the timeline on video playback correctly. ([dfe1b64](https://github.com/buildlucid/lucid-cms/commit/dfe1b64e49e647639a8582d1c03e353264e3c6bb))
- @lucidcms/plugin-local-storage now correctly infers the mimetype based on the file, instead of doing a lookup based on the extension. This means video/mp4 is now correctly inferred instead of it being returned as application/mp4 which subsequently sets the wrong media type. ([dfe1b64](https://github.com/buildlucid/lucid-cms/commit/dfe1b64e49e647639a8582d1c03e353264e3c6bb))
- Fixed bug where onError callback wasn't being fired when uploading a piece of media that exceeds the allowed file size. This meant it wasn't being removed from storage. ([d467abc](https://github.com/buildlucid/lucid-cms/commit/d467abcf6d2f24b5a8992c96a7d7fc69a6b15466))
- Fixed issue with nested repeater priority not being dropped. This meant for the PostreSQL adapter collection migrations partially failed. ([3058bf9](https://github.com/buildlucid/lucid-cms/commit/3058bf9fbd252e27dad940f4d799e08f0a2e7320))
- Fixed bug where on document create the redirect didn't take into account the version type. Creating a draft would take you to a published version that didn't exist. ([bab1523](https://github.com/buildlucid/lucid-cms/commit/bab152305c691358e563c6b1b4b33906671754bb))
- Fixed bug with UI not refreshing correctly when swapping between collections when on both are on create mode. ([a12f4db](https://github.com/buildlucid/lucid-cms/commit/a12f4dbfcde959a0dc64e058cd5862a228f30577))
- Fixed bug where the created and updated by user details where expected to never be null. When the user who created a document was deleted, any subsequent query to that document would fail validation. ([ee7e63c](https://github.com/buildlucid/lucid-cms/commit/ee7e63c4df55e52101a611dedbb99666500dee28))

## v0.11.0-alpha.0

### Features:

- Repeaters have a new minGroups validation option along with actual validation on min/max groups on the create/update document endpoint. ([4d27e99](https://github.com/buildlucid/lucid-cms/commit/4d27e9937738b112607da4ca07a94cdf48841ba1%5D))
- Jiti is now used for loading the lucid.config.ts/js file. ([2683e8c](https://github.com/buildlucid/lucid-cms/commit/2683e8c4ab25175a95a4e7b55be3ea4e8f0542fa))
- UUID dependency removed from core. ([b88aaa2](https://github.com/buildlucid/lucid-cms/commit/b88aaa2d1345dd9c6e2ddf11257ce909bcbad2d8))
- FS Extra dependency removed from core. ([fed3864](https://github.com/buildlucid/lucid-cms/commit/fed38648b3ca87bbee6383066ae2e88ce3be5c4a))
- The short-uuid dependency has been replaced with nanoid in @‌lucidcms/admin. ([089fd9a](https://github.com/buildlucid/lucid-cms/commit/089fd9a8cf61619e88c1d42289f520ee6b4df140))
- New config option added to set the log level. ([2f3b348](https://github.com/buildlucid/lucid-cms/commit/2f3b348acbc2447a595a50497e2c57a0a2398671#diff-5bd1a6f5633cbd42061a55abf33c3eecc411d3943405af4892038fc02fe14d69R19))
- Updated to Fastify V5 and Zod V4 for improved validation on query params, params, body, response, headers etc.
- Replaced @‌fastify/swagger-ui with @‌scalar/fastify-api-reference and improved documentation a lot.
- Improved @‌lucidcms/admin UI and UX by simplifying and adding keyboard shortcuts for common actions along with a number of bug fixes.

### Breaking Changes:

- Supported Node version has been increased to the latest LTS 22 and package engines have been defined to be stricter on this. ([71333db](https://github.com/buildlucid/lucid-cms/commit/71333dbcb37075d07a7b479b8ff8677372f1d3fb))
- SQLite, LibSQL and PostgreSQL DB adapters have been moved out of core and are now independently publish packages. ([ff2daf2](https://github.com/buildlucid/lucid-cms/commit/ff2daf2bec04fbaa5b6c3c291fa91d3ef6575aed))
- Complete rework on how collections store their documents, versions, fields and bricks.
- Removed the collection.column option on collection custom fields in favour of a displayInListing prop since it is the only remaining option. ([703f39e](https://github.com/buildlucid/lucid-cms/commit/703f39e0b9038bb630146105f41a3fb7a5c42f48))

### Bug Fixes:

- Fixed issue with locale sync where deleted locales had their deleted at timestamp refreshed on start. ([0bafcd1](https://github.com/buildlucid/lucid-cms/commit/0bafcd1fbe6ed833f4ef2d5a2d370f30494d0c01))
- Fixed bug on SPA brick store where fields had their translation values overridden on creation on each locale iteration. ([59ecab2](https://github.com/buildlucid/lucid-cms/commit/59ecab2d35b302611345933ab732d40a5a98e3c5))
- WYSIWYG field bug where values weren't reactive both ways. ([6d25490](https://github.com/buildlucid/lucid-cms/commit/6d254901c6672c9e59466ed65cf4a21c31990b7b))

## v0.10.2-alpha.0

### Bug Fixes:

- Fixed cookie functionality broken when explicitly awaiting frontend plugin registration in Fastify. ([21b530f](https://github.com/buildlucid/lucid-cms/commit/21b530f2689ecbc962fda56042033e091e829df7))

## v0.10.1-alpha.0

### Features:

- Admin SPA is now built programatically on start instead of serving the pre-built SPA as we did before. This means down the line we can support plugins registering custom components and routes and have them built into the client bundle.

## v0.10.0-alpha.0

### Features:

- Support for revisions, drafts and published document versions. Document data is now never lost, and past revisions can be restored.
- New publish content permission added to control who can publish documents. There is now fine grained control for creating, updating drafts, publishing documents and restoring revisions. ([26956a6](https://github.com/buildlucid/lucid-cms/commit/26956a6c4478457b13cc9b5f9f05c89037363fcf))
- Pages plugin has been updated to support new document versioning system. ([2943e91](https://github.com/buildlucid/lucid-cms/commit/2943e91574f7596fbb2a17cc12e540a806fe09a5?w=1&diff=unified))
- New version promote hook added thats fires when a version has been restored. Down the line when publishing clones the draft version this will also fire then. ([c3aadc5](https://github.com/buildlucid/lucid-cms/commit/c3aadc51995cd82214b45a92e55cdf4a7fbe99a8))
- WebP prioritised over AVIF on stream media service. ([b7ee0ff](https://github.com/buildlucid/lucid-cms/commit/b7ee0fff18e189210376e9cc3daefc8ae5d3bcba))
- Collection details config now supports translations allowing you to create a better experience to content editors. ([795ffdc](https://github.com/buildlucid/lucid-cms/commit/795ffdc9aae8f6344e826918b960a4d8bc59ed6b))
- WebP is now prioritised over AVIF for the on-request image optimisation when the Accept header is being used. ([b7ee0ff](https://github.com/buildlucid/lucid-cms/commit/b7ee0fff18e189210376e9cc3daefc8ae5d3bcba))

### Breaking Changes:

- Collections migration edits to support new versions and revisions tables. You’ll need to delete any existing DB. ([a107840](https://github.com/buildlucid/lucid-cms/commit/a107840507285bd3d7ca051ad40f0b98e67bb346))
- The route to upsert documents has now been split up for creating a document, updating a draft and updating the published version. ([26956a6](https://github.com/buildlucid/lucid-cms/commit/26956a6c4478457b13cc9b5f9f05c89037363fcf))
- The translations and locked config keys on the collection builder have been renamed for clarity and consistency. ([1642943](https://github.com/buildlucid/lucid-cms/commit/1642943c649db476cc8a3e5296782fd0fae6a97f))
- Collection builder field list and filterable flags moved directly into field config instead of being a separate param in the aims to simplify field config. ([fd16c67](https://github.com/buildlucid/lucid-cms/commit/fd16c675246d494322ad234de028505507cb829d))
- Collection builder config updated to be more consistent and descriptive. ([96fdc62](https://github.com/buildlucid/lucid-cms/commit/96fdc62f32b9822e9cd963d435b8026ecd8f3a25))
- Brick builder config updated to be more consistent and descriptive. ([c4743b1](https://github.com/buildlucid/lucid-cms/commit/c4743b14076b072ecacf47007dec7aff9b7d3a69))
- Field config updated to be more consistent and descriptive. ([529ee7c](https://github.com/buildlucid/lucid-cms/commit/529ee7c24094acc86caff1aba503f6c5bf07b366))

### Bug Fixes:

- Removed redundant Buffer creation in image stream processing. ([09796bf](https://github.com/buildlucid/lucid-cms/commit/09796bfa4ed116cab19abbed26722da8e25ea90f#diff-9c90be207b7363dffe5a3e438304460af906725b8add431d9eb89db36e182b1cR67))

## v0.9.0-alpha.0

### Features:

- CMS UI rework. Looks better, no longer requires JS to work out content height in main layout and panels, better loading, error, no data state handling and color changes.
- Lucid start function now has optional config for the port and host. ([b1bf97e](https://github.com/buildlucid/lucid-cms/commit/b1bf97e86121d3e11070440bcc8edbde45ef0fce#diff-0b810c38f3c138a3d5e44854edefd5eb966617ca84e62f06511f60acc40546c7L94))
- @‌lucidcms/core/api import now has export for serviceWrapper and route helper, giving more options to plugin developers and extending your instance. ([16c0c58](https://github.com/buildlucid/lucid-cms/commit/16c0c58e44b93abcb617a17915b659cd7de04683))
- Fastify plugins can now be registered via the lucid.config.ts/js giving plugins the ability to register endpoints etc. ([0a1d542](https://github.com/buildlucid/lucid-cms/commit/0a1d5427fe588079289733ff8fe3d109af32da33))
- Repeater groups and bricks in the document page builder now have a nice animation when being drag and dropped to change their order. ([d4764e0](https://github.com/buildlucid/lucid-cms/commit/d4764e03ca38c39d27280e0b7e842eed1e84ed2b))

### Breaking Changes:

- dotenv package is no longer imported and called within core and so if you want to use environment variables within your project that is on you to configure. ([b1bf97e](https://github.com/buildlucid/lucid-cms/commit/b1bf97e86121d3e11070440bcc8edbde45ef0fce#diff-0b810c38f3c138a3d5e44854edefd5eb966617ca84e62f06511f60acc40546c7L94))
- Media strategies now require a service to create a signed URL for the client to upload to. ([58c846c](https://github.com/buildlucid/lucid-cms/commit/58c846c59bfc6db5ed4cfc07696eae80583d0011))
- Media strategies now require a service to fetch metadata on given key. ([2e869a8](https://github.com/buildlucid/lucid-cms/commit/2e869a887076f05bf2781a4acf17d7bc163f9b7b))
- Media strategy no longer requires the updateSingle service. ([67cc279](https://github.com/buildlucid/lucid-cms/commit/67cc2795ea8db05583551f5432a94f5b4e1bd3ae))

### Bug Fixes:

- Fixed link custom field issue to do with the default value being a string instead of link object. This meant in the CMS when a new link field was added, the value was set wrong causing it to error on save. ([e775ab9](https://github.com/buildlucid/lucid-cms/commit/e775ab9978d4133bfc098fe5fb088b6c275cad1d))

## v0.8.0-alpha.0

### Features:

- Implemented a new document custom field type so you can define relationships between documents. ([a9da47d](https://github.com/buildlucid/lucid-cms/commit/a9da47d05236a56a268fe4ea4fe80e1b790c201c))
- New pages plugin added, that enables support for slugs and parent pages on given collections. Computes a fullSlug based on ancestor documents that makes fetching the document based on browser location possible. ([bd495f8](https://github.com/buildlucid/lucid-cms/commit/bd495f811b940e7b5e779263cc9ebc28ffa92dbc))
- Document custom field queries updated to return target documents collection fields in its meta - works for internal and client document endpoints. ([622dfeb](https://github.com/buildlucid/lucid-cms/commit/622dfebbb1731ac618c940c9a50eb31bd0f60c87))
- Title and alt translations format update for the media custom field meta so that it matches the format of the translations and meta. ([5d3127f](https://github.com/buildlucid/lucid-cms/commit/5d3127f2ce40796aa69382bc9b5b84b1cecbc7be))

### Breaking Changes:

- Hook and email strategy response format updated to match that of services and media strategies. ([2db7995](https://github.com/buildlucid/lucid-cms/commit/2db799591d1bb32ed2c28ea4f13ca81c394bb45c))
- Hook functions now use same type as services do internally to keep consistent and give the ability for hooks to use services, db and config from Lucid. ([5cebd3c](https://github.com/buildlucid/lucid-cms/commit/5cebd3c12111e7c2e49cadb92a966d14886e199d))
- Migration file edit for the document custom field. ([88db286](https://github.com/buildlucid/lucid-cms/commit/88db2860f0725b0605709e0e8d2a6531df25ef0d))
- Builders, adapters and some utilities have had their exports moved from the root of core to a more appropriate path. ([24f0c11](https://github.com/buildlucid/lucid-cms/commit/24f0c114e428f47b82018e5558983936f79ad445))

### Bug Fixes:

- Fixed user, media and doc validation by having null/undefined check happen before data exists check which is now also moved into the respective custom field. ([867015f](https://github.com/buildlucid/lucid-cms/commit/867015fdd70adbbf33efbd24b875007aea6d77b0))
- Fixed delete document bug where field document_id wasn't being set null on cascade as expected because we don't actually delete documents - only soft delete them. ([8881ea3](https://github.com/buildlucid/lucid-cms/commit/8881ea3db04efa7fb20f2adec224935f37d55011))
- Fixed create document bug causing state to reset when collection endpoint was called when opening the select document modal. ([2335583](https://github.com/buildlucid/lucid-cms/commit/2335583e903309b9dae9b976fe06767d7e6c7c91))
- Successfully creating a single collection document now invalidates collection.getAll key so that the collection navigation knows not to take you back to the create page for that collection. ([34240c7](https://github.com/buildlucid/lucid-cms/commit/34240c7824f9386ad6ad85252283c49fb4fec890))
- Fetch single collection now uses collection key param in query - before it was possible to fetch documents from other collections despite being seemingly scoped to a collection via the endpoint. ([ee2b336](https://github.com/buildlucid/lucid-cms/commit/ee2b336b29065cfbf75bb5a844e72ab3cb18d826))
- Fixed issue causing brick store to get reset when the document select modal fetched collection config, as well as a document fetch issues when changing documents. ([c93937c](https://github.com/buildlucid/lucid-cms/commit/c93937ca4e7a0fc486177798dcaefabd914db286))
- Moved away from local version of Kysely’s ParseJSONResultsPlugin now that the LibSQL adapter is no longer using @‌libsql/hrana-client which was returning an immutable response. ([7b97c53](https://github.com/buildlucid/lucid-cms/commit/7b97c535d967aa88a6a285da8b96d6a98fbef45b))

## v0.7.0-alpha.0

### Features:

- Document builder visual overhaul along with QOL changes to UI across the SPA.
- Error message revamp for SPA document page builder with support for tabs highlighting if an error resides within it. ([c283824](https://github.com/buildlucid/lucid-cms/commit/c283824cf80d185666cd53d7641fbd92005d52ec))
- Added support for returning nested repeater fields on client/toolkit document single and multiple fetches. ([befb65a](https://github.com/buildlucid/lucid-cms/commit/befb65af1c1ef3a032a0b247a2b08235f12e8138))
- Image media now includes a blur hash that is generated on upload. ([7ee6461](https://github.com/buildlucid/lucid-cms/commit/7ee6461736f838bc858824d259770f7b6cc2351e))
- Image media no includes average color RGBA value and is light/dark information. ([be2a254](https://github.com/buildlucid/lucid-cms/commit/be2a2546a67f0901a33644bc9919f5cc88cda9c4))
- Holding page styled and content added. ([b8ab6d0](https://github.com/buildlucid/lucid-cms/commit/b8ab6d08b0429b9352657187173b2019f234eea8))

### Breaking Changes:

- Response format of client document endpoints is updated to return a field object instead of array to make consuming data easier. ([11aa7ce](https://github.com/buildlucid/lucid-cms/commit/11aa7ceee37c25bd71cbe0b741b594f6b849f684))
- Existing migration file edit for media blur hash, average color columns meaning db will need to be re-created. ([be2a254](https://github.com/buildlucid/lucid-cms/commit/be2a2546a67f0901a33644bc9919f5cc88cda9c4))
- Response type of media strategies update to use ServiceResponse type to fall inline with how internal services work. ([af95561](https://github.com/buildlucid/lucid-cms/commit/af955617357e26ae6476a3a4873e8d68dbe29e3e))
- Clear single processed image route fix to use media ID instead of key due to key containing slashes now. ([f340b2f](https://github.com/buildlucid/lucid-cms/commit/f340b2f033cee073b6a394b76d9b8880ca16772f))

### Bug Fixes:

- Fixed upsert document not updating the updated_at field. ([764f078](https://github.com/buildlucid/lucid-cms/commit/764f0783704bcefe8da0cd878fa819bf21a18f63))
- Fixed issue with updated media panel trying to refetch deleted media when panel was closed. ([0b042db](https://github.com/buildlucid/lucid-cms/commit/0b042dbad3d6761d28e3521a657d62b7ea1d410b))
- Flatten fields helper now adds field for every locale regardless if the locale has been given in the payload which fixes issues with required validation. ([65bd6ae](https://github.com/buildlucid/lucid-cms/commit/65bd6aea94b6e3fba1010190c05a134f6c9a1ffc))

## v0.6.0-alpha.0

### Features:

- Client integration endpoints and authentication middleware added along with settings area for it within the SPA. ([4ef95c2](https://github.com/buildlucid/lucid-cms/commit/4ef95c28aed5508c1e17e83831e090be54943bb9))
- Rate limiting added to the API and messaging within SPA. ([3d73bf2](https://github.com/buildlucid/lucid-cms/commit/3d73bf24510ca435d4d8b89f84e62801df732363))
- Users now have their own secret generated and stored against them for hashing their password with argon2. It’s also setup to regenerate whenever a password is updated. ([6a10b44](https://github.com/buildlucid/lucid-cms/commit/6a10b442555f0bd14ddd3b53903f7c1092873b29))
- Fetch documents client endpoint added along with toolkit support. ([fbcf50f](https://github.com/buildlucid/lucid-cms/commit/fbcf50fc90f5f9fa911fcba27881834eea91182d))
- Fetch all locales client endpoint added along with toolkit support . ([5e54359](https://github.com/buildlucid/lucid-cms/commit/5e5435937c9421b4fa4b4a9c002ee9b1ee907bd9))

### Breaking Changes:

- Lucid config keys have new validation schema - they are now required to be 64 characters long. ([e45701d](https://github.com/buildlucid/lucid-cms/commit/e45701d4dfbd2571414fd954db40b946299ed514))

### Bug Fixes:

- Fixed bug on processed image where we didn't wait for the upload to finish. ([cbc7a84](https://github.com/buildlucid/lucid-cms/commit/cbc7a848b01b8d9765b71d0e6bc3e00fe5ffc3b0))
- Fixed issue where serviceWrapper didn't return result of fn if it wasn't within a transaction - caused 30ms delay on requests in some places. ([b2e92fe](https://github.com/buildlucid/lucid-cms/commit/b2e92fe99ecca787dd293260cf6ec98afd93ea51))
- Fixed serviceWrapper bug that meant default error wasn't being merged into the fn error result. ([51412f8](https://github.com/buildlucid/lucid-cms/commit/51412f8907166cfd981aa8bc0051a745dc3d0ed4))
- Fixed bug with render template service where template data wasn't being passed down correctly. ([ef30d80](https://github.com/buildlucid/lucid-cms/commit/ef30d80162fca0dfa5996df40493103bb1522993))
- Fixed issue with get multiple filtered collection docs where it required collection fields to be included for them to be filterable. ([9c672dc](https://github.com/buildlucid/lucid-cms/commit/9c672dcabe63458b050317cf27e683512153be34))

## v0.5.0-alpha.4

### Features:

- Multiple tests added for custom fields and builders along with new validation rules.
- Reworked service wrapper to support transactions, schema validation, default errors and errors as values. ([9f12aa4](https://github.com/buildlucid/lucid-cms/commit/9f12aa4e3a5ddb9fc93d4a906f6384ca1d574e92))
- Improved error handling for database migrations and Lucid server. ([131edc0](https://github.com/buildlucid/lucid-cms/commit/131edc0885a5986482f5725f37867c930c75f1ec))
- New cronjob added to clear locales that have been deleted for 30 days. ([3c1b7ea](https://github.com/buildlucid/lucid-cms/commit/3c1b7ea45d321b405c219fb12f25b54cd7af8ed8))

### Bug Fixes:

- Fixed issue with media and user validation where if no value was selected it would error regardless of validation rules due to validate method not being called and default valid state being false. ([b3b3e27](https://github.com/buildlucid/lucid-cms/commit/b3b3e2792b023b3c130a3627dd6a1256d49e699e))

## v0.5.0-alpha.3

### Bug Fixes:

- Fixed format insert field not using brick instance to find custom field class. ([1a8fad5](https://github.com/buildlucid/lucid-cms/commit/1a8fad55f63f36d2fab3767b0323328b8459b233))
- Fixed issue with field validation expecting a brick to have an id else continuing a loop and not validating the field. ([3aacf8d](https://github.com/buildlucid/lucid-cms/commit/3aacf8d6725a4cd94e327a9bae712eb443c68fa5))
- Updated add brick modal component to support brick title and description locale variations. ([0c71513](https://github.com/buildlucid/lucid-cms/commit/0c71513abc53bd49b0a0ba13f619f98ea2a8a4f4))
- Fixed Postgres issue with title_translations.value and alt_translations.value not being in groupBy function. ([38c13e3](https://github.com/buildlucid/lucid-cms/commit/38c13e34c9c96269a88c9f001a4583d674d3f33a))
- Fixed issue with validation and error handling where brick id wasn’t being used to identify field error. Meant fields with same key would share errors. ([6bc477e](https://github.com/buildlucid/lucid-cms/commit/6bc477ee08ebc0adb5f578fd27648db6eff712a8))

## v0.5.0-alpha.2

### Features:

- Bricks and Custom Fields now support locales on labels in config, so optionally users can provide translations for the users selected locale. ([f9d5e5a](https://github.com/buildlucid/lucid-cms/commit/f9d5e5aadfaf76fcadb909299dc4dac91351fe4b))

### Breaking Changes:

- Custom fields config changed for FieldBuilder and subsequently BrickBuilder and CollectionBuilder. ([786e74a](https://github.com/buildlucid/lucid-cms/commit/786e74a0f0224d43c77f6caf61e35f4e1835afaf))

## v0.5.0-alpha.1

### Bug Fixes:

- Fixed bug where field translation values where still being set on front and backend despite collections having translation set to false. ([16f1ada](https://github.com/buildlucid/lucid-cms/commit/16f1ada06799eb0c8e906bb1983af01c8f650c61))
- Fixed bug in flatten fields function on backend that was dropping fields that do not have translations enabled and where the value is empty. ([449ab1d](https://github.com/buildlucid/lucid-cms/commit/449ab1d7915b43447c6e2821ef2063f56de5f56e))
- Fixed issue with link select modal not clearing previously opened link on close. ([6b190a8](https://github.com/buildlucid/lucid-cms/commit/6b190a882dd315c31426745aa558772408247ef0))
- Fixed document row and get field/meta helpers to use param collection translation value or brick store collection translation value. ([dfea7a0c](https://github.com/buildlucid/lucid-cms/commit/dfea7a0c960b7159640768a9a5152308b1978af9))
- Fixed issue with document builder when in create mode where collection refetch on tab switch would reset field data. ([3787ce3](https://github.com/buildlucid/lucid-cms/commit/3787ce324a39b89fcd2be485978b0acfbe0d2140))

## v0.5.0-alpha.0

### Features:

- Finished the MVP of the document builder page so documents can be created, deleted and updated. Bricks and fields can be edited, removed and re-ordered etc.
- Supported locales are now listed on the settings page ([092140e](https://github.com/buildlucid/lucid-cms/commit/092140ec929200e35dae9bc6b13af615dd135c7b))
- Translations are now controllable on a per field basis for better granularity in setting up bricks and collections. ([43c4f90](https://github.com/buildlucid/lucid-cms/commit/43c4f90b8f32e69bcf43a40e70e9f520ce493aa8))
- Bricks can now have a description set against them in config ([848e9cc](https://github.com/buildlucid/lucid-cms/commit/848e9cc0fa8ebe711b9f7712c6b6f39526b2a342))
- Document builder now has a image preview icon that opens a modal on bricks that have preview images set. ([d2a4fc3](https://github.com/buildlucid/lucid-cms/commit/d2a4fc357425eb2369d91d88db8c7ce3986899c1))
- Added internationalisation support to the CMS frontend though we currently only have en translations ([ebe94e3](https://github.com/buildlucid/lucid-cms/commit/ebe94e3a6f577d3b1a5b12991316eb72eb8897da))
- Collections, documents, media, roles and users now all have a no data state that prompts users to create an entry. ([76bed15](https://github.com/buildlucid/lucid-cms/commit/76bed15881017cb9fb968021f809233a74fce06d))
- New account page added for users to control their locale preference and update their details. ([c3e4e8f](https://github.com/buildlucid/lucid-cms/commit/c3e4e8ff008c05d30703d03aed4c51387abcecc8))
- Creating a user no longer requires a password to be set against them, instead we utilise the password reset flow so new users can set their own password. ([b262176](https://github.com/buildlucid/lucid-cms/commit/b262176fb130da2a01c0ca569f1155fdc88a45b1))
- Users can now update their own password on the account route and added support to force accounts to update their password before being able to use the CMS. ([d10572f](https://github.com/buildlucid/lucid-cms/commit/d10572f12ae8c4e36e6c49344600df62999c9cd2))
- Users with permission can now mark other users to update their password on next login/use of their account. ([032418f](https://github.com/buildlucid/lucid-cms/commit/032418fb03f9631bb4b27827e3583212c1e69896))

### Breaking Changes:

- Languages have been renamed to locales across the frontend/backend and are now controlled via config ([32f41b9](https://github.com/buildlucid/lucid-cms/commit/32f41b955c0e0536f60464f99c84796aa9af9ecb))
- Fields req and res objects now either return all locale translations or none depending on if the translation support flag is true on a field. ([e7d83c4](https://github.com/buildlucid/lucid-cms/commit/e7d83c48609132da8d70e5fedf6de3c8dc1fdfe2))

### Bug Fixes:

- Fixed issue with collection document multiple formatter not passing down the default locale config value. ([44c53e9](https://github.com/buildlucid/lucid-cms/commit/44c53e97ca69e4a567ee2167d86c0bca2b467997))
- Fixed issue with media panel not invalidating media in time when reopening the panel after updating it. ([4c2e806](https://github.com/buildlucid/lucid-cms/commit/4c2e80689fc9e03c2b77fa72c578aca0674b2432))
- Fixed issue where you could update the currently authenticate user with the update user endpoint. ([d640912](https://github.com/buildlucid/lucid-cms/commit/d640912ad18fb00dd9443f693be815fbf45e4e5a))
- Fixed issue where you could delete yourself and along with that all users. ([5e90524](https://github.com/buildlucid/lucid-cms/commit/5e9052440fea53eaee5423a8891cab161cdc14ba))
- Fixed issue with brick store group functions where required props weren't passed down that were required to target second level and deeper groups. ([469dce4](https://github.com/buildlucid/lucid-cms/commit/469dce4663f73a626739c51c594849bf8fc8a7ae))
- Fixed CSRF token refetching in fetch wrapper. ([70cb5b0](https://github.com/buildlucid/lucid-cms/commit/70cb5b0d9b23572c44857f867f9e67f52aff4289))
- Processed images now records size and gets set against the storage limit defined by config. ([fa83851](https://github.com/buildlucid/lucid-cms/commit/fa83851de37590473fdf89888774d091f8ca3751))

## v0.4.0-alpha.0

### Features:

- CMS frontend collection document rework.
- New supported features section on frontend settings page. ([2956ad6](https://github.com/buildlucid/lucid-cms/commit/2956ad6a6d3ad3adf5f2538cbf5855dc67b0e95f))

### Breaking Changes:

- Group format on collection document request and response requires a group object which includes an id instead of being Fields[][]. Required for frontend to target group in a safer way. ([6ee503e](https://github.com/buildlucid/lucid-cms/commit/6ee503ed4642adaaabf33a35cd5fbafd72952059))

### Bug Fixes:

- Fixed type and casing errors across the frontend.
- Fixed issue where get multiple users endpoint would return duplicate user entries. ([52c6f1c](https://github.com/buildlucid/lucid-cms/commit/52c6f1c91851ee0a1e171a6784d34c43954330f8))
- Fixed count issue on selectMultipleFiltered in users repo. ([7a87468](https://github.com/buildlucid/lucid-cms/commit/7a874688e17fce5e8dda2fba5d8416afbf816a9a))
- Fixed count issue on selectMultipleFiltered in media repo. ([ef138f5](https://github.com/buildlucid/lucid-cms/commits/master/?before=ef4d6cf01ee0e8bcb92ddabc8138a38658273f04+35))
- Fixed perPage query param issue where we were still looking for the previous casing version. ([eb60f9b](https://github.com/buildlucid/lucid-cms/commit/eb60f9b7cc07d841459cd2b1f90ad1ac1f0c696a))
- Fixed use of flatFields in collection formatter. Now returns fieldTree like the fixed and builder bricks do. ([b77f892](https://github.com/buildlucid/lucid-cms/commit/b77f892df556735216f0425367ec979d20f2cbed))

## v0.3.0-alpha.0

### Features

- Repeater support on the collection builder. ([af6a5fc](https://github.com/buildlucid/lucid-cms/commit/af6a5fc5c73f5d37f9a2d3116319cef23e6f0424))
- Added the ability to lock collections from edits and deletion. ([c46fd2c](https://github.com/buildlucid/lucid-cms/commit/c46fd2c6424bdf2234a425f6e528eb35ebba0157))
- Added a new custom field to the field builder class to reference users. ([7fe7c25](https://github.com/buildlucid/lucid-cms/commit/7fe7c25ff269a848f2342ed135944b0b06e2d75d))

### Breaking Changes

- Removed collection document author column. ([d4c9e16](https://github.com/buildlucid/lucid-cms/commit/d4c9e164f8dd822436bafab45434765b0ed47e5a))
- Upsert bricks, fields and groups removed in favour of creating new entries on each request in preparation for revision system. ([a30c3f1](https://github.com/buildlucid/lucid-cms/commit/a30c3f1bffaa5759bf62d4233bffa79db43532ad))
- Groups are no longer tied to a language meaning in the page builder when swapping between languages you will have the same amount of groups for repeaters. ([08d810e](https://github.com/buildlucid/lucid-cms/commit/08d810ef3b7692b0cf704babd94466849deab2eb))
- Collection document upsert fields are now require a nested structure instead of being flat. They are now flattened internally so that you no longer have to worry about setting temp group ref ids. ([1c2e654](https://github.com/buildlucid/lucid-cms/commit/1c2e6542978f703f9a8780dc050ee3a26d8c5fa5))
- Collection document fields response is now nested instead of flat and doesn't return group array. ([2110341](https://github.com/buildlucid/lucid-cms/commit/2110341f5401c1cb6c398d0d990be0f2b9eef482))
- Removed addPageLink custom field from field builder. ([d2dcd6b](https://github.com/buildlucid/lucid-cms/commit/d2dcd6b7af9634686b35d9bf09247a6f9873045e))

### Bug Fixes

- Fixed issue with group parent id update query not working in SQLite. ([525d9e8](https://github.com/buildlucid/lucid-cms/commit/525d9e860fcf02d92864b94762d8e54e51de99a1))
- Added sort on field formatter groups to ensure correct group order. ([3a2c7e8](https://github.com/buildlucid/lucid-cms/commit/3a2c7e825433736fc2c61682a282aece21969a69))
- Get multiple document fields now include media and users joins. ([095fe8a](https://github.com/buildlucid/lucid-cms/commit/095fe8adb070b9494ec98fd3de4850583475c2ea))

## v0.2.0-alpha.0

### Features

- Added support to set disabled and hidden flags on specific custom fields ([693a1a0](https://github.com/buildlucid/lucid-cms/commit/693a1a0147b1dab4e6f1d17a1e2b25621ea8a2fe))
- New config option to disable serving swagger documentation site ([a4be9f4](https://github.com/buildlucid/lucid-cms/commit/a4be9f43276c9d7aed945e6f37304ec873b6de8b))

### Breaking Changes

- Collection document get multiple now uses standard format for filtering instead ([8180dc5](https://github.com/buildlucid/lucid-cms/commit/8180dc5fa2979447b9efd2a054fdaf95f47c4c52))

### Bug Fixes

- Core plugin semver check now supports version suffix (-alpha.0) etc ([7ada563](https://github.com/buildlucid/lucid-cms/commit/7ada5632ef80620533b9ded4558d56348a39ffe1))
