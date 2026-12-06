# @lucidcms/libsql

## v0.20.0 (unreleased)

### Features:

- Added the `bigint` column type, which Lucid uses for file sizes.

### Breaking Changes:

- Renamed from `@lucidcms/db-libsql` to `@lucidcms/libsql`, and versions now match `@lucidcms/core`.
- Renamed `LibSQLAdapter` to `LibsqlAdapter`.

### Bug Fixes:

- Database schema checks now correctly recognize foreign keys that use multiple columns.
