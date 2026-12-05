# @lucidcms/richtext

## v0.20.0 (unreleased)

### Features:

- Videos now list their playback sources, such as an HLS playlist, before the original file.
- Added `isAllowedLinkHref`, which checks a link URL against the rules the editor and renderer use.

### Breaking Changes:

- Renamed from `@lucidcms/rich-text` to `@lucidcms/richtext`, and versions now match `@lucidcms/core`.

### Bug Fixes:

- Fixed parsed HTML keeping links to script URLs, such as `javascript:`.
