# @lucidcms/admin

## v0.20.0 (unreleased)

- Added `createAdminVite` to `@lucidcms/admin/build`, which embeds the admin in a host's Vite app, and `buildAdmin` now builds with it. Removed `createAdminDevServer` and the build cache.
- Added the `captcha.widget` slot for captcha plugins' widgets on public forms.
- Added the `maintenance.action` slot and `MaintenanceTile` component for plugin maintenance actions on System → Operations.
- Added the `document.sidebar` slot and `DocumentSidebarSection` component for plugin sections in the document sidebar, placed before or after the built-in ones.
- Added the `document.preview` slot, which replaces the document preview, with a `PreviewFrame` component and `useDocumentPreview` hook for building your own on the live page.
- Added the `document.previewToolbar` slot for plugin items in the preview toolbar, placed before or after the built-in ones.
- `useDocumentEditor()` now returns the document's bricks.
- Slots no longer hide while queries they read are loading, so they can show their own placeholders, and the document editor loads its slots' code with its own so fields don't shift.
- Added a `Skeleton` component, which replaces `LoadingState`, and loading buttons now pulse instead of showing a spinner.
- Added `StateNote` and `CardState` components and an `appearance` option on `QueryBoundary` for empty and error states inside cards.
- Added `InfoRow.Item` for cards of divided rows, plus `aside` and `padding` options on `InfoRow`.
- Media previews now play HLS video, and media still being processed refreshes until it's ready.
- Added `@lucidcms/admin/toolbar`, the `<lucid-toolbar>` that used to come from `@lucidcms/client/toolbar`.
- The admin now serves the builder's preview script at `/admin/preview.js`, and draws the preview's edit controls itself.
- Added an `action` option to `toast`.
- Added a `useSiteUrl` hook, which returns your website's address.
- Added `useQuery` and `useMutation` hooks, which read TanStack Query as plain values rather than through Solid 2's async reads. Use them in admin extensions in place of `@tanstack/solid-query`'s own.
- Added a `checkbox` item type to `ActionMenu`.
- `Tabs` and `Drawer.Tabs` now scroll in one row, with fades and arrows, instead of wrapping or switching to a select when they don't fit.
- Added `variant="underline"` and an item `invalid` option to `Tabs.Root`, which now types `onChange` with its tab values, and arrow keys now move between its tabs.
- `Alert` blocks are now tinted callouts with a plain icon, and its `pill` appearance is now `floating`.
- Table rows are now 48px tall, so cells with two lines of text fit without growing the row.
- Renamed the `Permissions` constants `EmailRead`, `EmailSend` and `EmailDelete` to `EmailsRead`, `EmailsSend` and `EmailsDelete`, `AiImageGenerate` to `AiGenerateImages` and `AiAltGenerate` to `AiGenerateAltText`.
- Renamed the `common.average.colour`, `common.status.cancelled` and `common.cancelled.at` translation keys to `common.average.color`, `common.status.canceled` and `common.canceled.at`.

## v0.19.0-alpha.0

- Added admin extensions for custom routes, slots, scripts and stylesheets, with public components, hooks and services.
- Bumped `@lucidcms/rich-text` to `1.2.0`.
- Bumped `@lucidcms/types` to `0.6.0`.
