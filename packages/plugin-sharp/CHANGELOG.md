# @lucidcms/sharp

## v0.20.0 (unreleased)

### Breaking Changes:

- Renamed from `@lucidcms/plugin-sharp` to `@lucidcms/sharp`, and versions now match `@lucidcms/core`.

### Bug Fixes:

- Fixed resized images that keep their format being named as JPEG, and decoded images being held in memory. Originals over 100 megapixels are now served as they are.
