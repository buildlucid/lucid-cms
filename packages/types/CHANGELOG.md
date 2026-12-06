# @lucidcms/types

## v0.20.0 (unreleased)

### Breaking Changes:

- Versions now match `@lucidcms/core`.
- Removed video `thumbnail` and `MediaVideoThumbnail`. Settings now list every storage adapter's key in `mediaStorage`, and the CDN's in `cdn`.
- Renamed `PreviewSessionURLResponse` and `RichTextJSON` to `PreviewSessionUrlResponse` and `RichTextJson`.
- `PublicErrorData` no longer has `type`, and its `code` is now the `ErrorCode` union.
