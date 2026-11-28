# @lucidcms/sqlite

## v0.20.0 (unreleased)

### Features:

- Added the `bigint` column type, which Lucid uses for file sizes.

### Breaking Changes:

- Renamed from `@lucidcms/db-sqlite` to `@lucidcms/sqlite`, and versions now match `@lucidcms/core`.

### Bug Fixes:

- Database schema checks now correctly recognise foreign keys that use multiple columns.
