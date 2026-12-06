# @lucidcms/sharp

## v0.20.0 (unreleased)

### Features:

- Resized JPEGs now keep their HDR gain map.

### Breaking Changes:

- Renamed from `@lucidcms/plugin-sharp` to `@lucidcms/sharp`, and versions now match `@lucidcms/core`.
- Renamed `sharpMediaDeliveryAdapter()` to `sharpDeliveryAdapter()`.

### Bug Fixes:

- Fixed resized images that keep their format being named as JPEG, and decoded images being held in memory. Originals over 100 megapixels are now served as they are.
- Fixed PQ and HLG HDR images looking washed out when resized, as they're now tone-mapped.
