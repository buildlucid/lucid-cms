# @lucidcms/filesystem

## v0.20.0 (unreleased)

### Breaking Changes:

- Renamed from `@lucidcms/plugin-filesystem` to `@lucidcms/filesystem`, and versions now match `@lucidcms/core`.
- Adds its adapter to `media.storageAdapters`, and no longer renames files, as changing a media item's visibility no longer moves its file.
- Removed the `secretKey` option. Links are now signed with `secrets.signing`.
- Renamed `FileSystemStorageAdapterOptions` to `FilesystemStorageAdapterOptions`.
- Upload and download links now use `/api/v1/filesystem/*` instead of `/api/v1/fs/*`.

### Bug Fixes:

- Fixed uploads at the same time losing each other's file types, which left files served without one.
- Fixed uploads being read whole before their signed link was checked, with no size limit. They now stop at `media.limits.uploadBytes`.
- Fixed range requests that run past the end of a file being refused. They are now read up to its last byte.
- Fixed a new image variant answering with a different ETag than later requests, so browsers downloaded it again.
- Fixed bulk uploads failing after 20 files a minute. Signed upload and download links are no longer limited by address.
- Fixed downloads keeping their file open after `HEAD` requests, and reading the rest of the file after the visitor left.
