# @lucidcms/resend

## v0.20.0 (unreleased)

### Breaking Changes:

- Renamed from `@lucidcms/plugin-resend` to `@lucidcms/resend`, and versions now match `@lucidcms/core`.

### Bug Fixes:

- Fixed webhook events being ignored when they happened before Lucid stored the send.
- Suppressed emails now show as failed with Resend's reason, and event types Lucid doesn't track, such as inbound mail, no longer fail the webhook.
