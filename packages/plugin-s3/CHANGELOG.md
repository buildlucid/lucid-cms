# @lucidcms/s3

## v0.20.0 (unreleased)

### Breaking Changes:

- Renamed from `@lucidcms/plugin-s3` to `@lucidcms/s3`, and versions now match `@lucidcms/core`.
- Adds its adapter to `media.storageAdapters`, and no longer renames files, as changing a media item's visibility no longer moves its file.
- Replaced `clientOptions` with `accessKeyId`, `secretAccessKey`, `sessionToken` and `region` options, and removed `service`, `cache`, `retries` and `initRetryMs`.

### Bug Fixes:

- Fixed missing files answering 500 instead of 404.
