# Design: import-region-image

## Context

See `proposal.md` for the motivation and the decisions D1-D13. Relevant code on `main`:

- `ImportService.openPage(teacherId, id, n)` scopes by teacher and gives 404 for a foreign or unknown import, a missing page and missing bytes. It returns an open stream. Stored pages are JPEG or PNG, at most 10 MB and 40 megapixels (content-import R1).
- `MediaService.upload` -> `store` -> `write` and `insertWithinQuota` (user-row lock, quota, insert). `MediaSniffer.sniff` and `ImageHeaderParser.hasReadableHeader` take a `MultipartFile` but use only `getInputStream()`.
- `ApiException` has no code registry. `ApiExceptionHandler` supports no class-level constraints.
- `common/StrictStringJsonConfig`, `StrictBooleanJsonConfig` and `StrictIntegerJsonConfig` turn off coercion; nothing covers `Double`, so `"0.1"` would be accepted. No request record in `src/main` has a `double` today.
- The test support `RecordingImageReaders` wraps the JDK readers.

Constitution: §5 (logs: ids, sizes, outcomes; R17-S10), §8 (the page is reached only through the teacher-scoped import query, the file is stored under the same teacher; R17-S6), §10 (nothing external). §9 does not apply: no text is handled.

## Goals / Non-Goals

- Goals: R17-R18; a helper usable without the media store.
- Non-goals: anything for #440, #443, #548 or #549 beyond the helper and `storeBytes`; a migration; a new dependency (`ImageIO` is JDK).

## Decisions

### D-1 Endpoint and request

`ImportController` gets `POST /api/teacher/imports/{importId}/pages/{n}/crop`, status 201, answering the media `UploadResponse` record. Records:

```java
record CropRequest(@NotNull @Valid Rect rect)
record Rect(@NotNull @DecimalMin("0") @DecimalMax("1") Double x,            // y the same
            @NotNull @DecimalMin(value = "0", inclusive = false) @DecimalMax("1") Double width) // height the same
```

- The `@RequestBody` parameter is declared before the path variables, so the body shape and ranges are checked first and a malformed id behaves as an unknown one (D2). The one exception is the sum rule below, checked in the method body: a malformed id with a sum over 1 is 404, an unknown well-formed one 400 (D2).
- The sum rule (`x + width <= 1 + 1e-9`, `y + height <= 1 + 1e-9`) is checked by hand after bean validation and before the service, as `ApiException.fields` (class-level constraints are not supported).
- A new `StrictNumberJsonConfig` in `common` fails the coercion of a string, a boolean and an empty string to `Double` / `double`, which gives `INVALID_TYPE` (D3). A JSON integer stays valid. The strings "NaN", "Infinity", "-Infinity" and "INF" are taken as numbers by Jackson before any coercion rule; they fail the range, `INVALID_FORMAT` (D3).
- A huge number such as `1e400` becomes infinity and fails the range. No `BigDecimal` arithmetic is done on request numbers (D4).

### D-2 Crop helper

A bean in `com.teachdash.imports.domain`, its whole public surface:

```java
record CropRect(double x, double y, double width, double height)
byte[] PageCropper.crop(InputStreamSource page, CropRect rect)  // JPEG bytes
```

It needs no import row and no media store (#440 uses the bytes as they are). It throws `ApiException`: `rect.width` / `rect.height` `INVALID_FORMAT` for the 32 px rule, `ApiException.pageUnreadable()` (new factory: 422 `PAGE_UNREADABLE`). The page size comes from the header of the bytes, not from the database. It opens the source once.

1. Take a permit of a `Semaphore(2)` (D9); release it in `finally`. The permit is taken before the source is read, so a waiting request holds no image data.
2. `MemoryCacheImageInputStream` over the source (no temp file), the first `ImageIO` reader, `setInput(stream, true, true)`, `getWidth(0)`, `getHeight(0)`. No reader or a failure: 422.
3. Pixel rectangle (D5): `x0 = round(x*W)`, `x1 = min(W, round((x+width)*W))`, the same for `y`; each edge is rounded, the side is never `round(width*W)`. A side under 32: 400, both fields when both are short.
4. `ImageReadParam.setSourceRegion`; when the long side is over `2 * cap`, `setSourceSubsampling(f, f, 0, 0)` with `f = floor(long / cap)` (D6). The decoded long side is then still at least the cap.
5. `reader.read` with a warning listener. All warnings are collected. 422 when one contains "premature end of data segment", or when the "Truncated File - Missing EOI marker" one comes with any other decoder warning, such as "Corrupt JPEG data: ... extraneous bytes" or "unknown JFIF revision": libjpeg reports only its first warning, so a later early end is not said (D7). The reader's own "Embedded color profile is invalid; ignored" is not a decoder warning. A missing end marker alone, or a decoder warning alone, is accepted. An exception from the read is 422, unless its cause chain holds an `OutOfMemoryError`, which is rethrown.
6. Output size: the rectangle's size, or, when its long side is over the cap, long = cap and short = `max(1, round(short * cap / long))`.
7. Draw onto a white `TYPE_INT_RGB` image of that size with bilinear interpolation. Exception: grey with alpha, which `drawImage` renders too light (128 becomes 188); its raw samples, scaled to 8 bits by their bit depth (8 or 16), are composed over white by hand first. `getRGB` on grey is never used (it shifts the values). No EXIF handling: stored pixels are used.
8. Write with the JDK JPEG writer at `quality / 100`, `write(null, new IIOImage(image, null, null), param)`, so no metadata or ICC profile is written (D8).

The reader is disposed and the streams are closed on every path.

Properties (D11), validated at start: `teachdash.import.extract-max-side` (2000, at least 32), `teachdash.import.extract-jpeg-quality` (85, 1..100).

### D-3 Storing bytes: refactor of the media code

- `MediaSniffer.sniff`, `ImageHeaderParser.hasReadableHeader` and the private `readHead`, `write` and `store` of `MediaService` take `org.springframework.core.io.InputStreamSource` instead of `MultipartFile`. `MultipartFile` extends it, so `upload`, `ImportService` and `AnswerFileSniffer` (which keeps `MultipartFile` for `getSize`) keep calling as today. The student path and `media-files` behaviour do not change.
- The log text of the shared write path holds no storage key or path: a failed write is wrapped with the exception class name only, as `ImportService.storageFailure` does, and the two upload warnings name the media file id. The four tests of `MediaUploadLogTest` guard this rule, not a scenario: no `media-files` scenario speaks of logs, so they carry the ID of the upload they extend (library upload R1-S11, answer upload R4-S1), and their 500 and kept bytes are the setup of the log check.
- New `public MediaFile storeBytes(UUID teacherId, byte[] bytes)`: empty or not sniffed as an image -> `unsupportedFileType` (audio is filtered out); over the image limit -> `fileTooLarge`; the unlocked quota pre-check; then `store(new ByteArrayResource(bytes), ..., this::insertWithinQuota)`, the path of `upload`, so the lock, the 401 and the byte delete on failure are shared (D10).

### D-4 Service flow and transaction boundary

`ImportService` (or a small `ImportCropService` beside it): `openPage` (404) -> `cropper.crop(() -> page.content(), rect)` -> close the stream -> `media.storeBytes`. No `@Transactional` around it: only the lookups and the short insert of `store` use the database (D12). A delete of the import during the crop does not stop it: the page stream is already open and stays readable (R17-S8). No check of the import status (D1). A failed close of the page stream is a 500, logged with the exception class only: the storage message can hold the path and key, and the cropper closes the stream too, so the service replaces the message in the stream it hands over.

Logs (R17-S10): one info line on success (import id, page number, media id, size in bytes), one on `PAGE_UNREADABLE` (import id, page number, outcome). Never the rectangle, pixel sizes, keys, bytes or reader warnings.

### D-5 Memory

From research (Temurin 25, macOS): only the region divided by the factor is materialised. The largest unsubsampled decode is about 4000 by 4000 pixels: about 48 MB for RGB, 128 MB for 16-bit RGBA (needs about `-Xmx256m`). A progressive JPEG also needs about 125 MB of native memory for 40 megapixels. A 2000 by 2000 noise result at quality 85 is 3.0-3.8 MB, under the 10 MB image limit. The semaphore bounds the sum to two such decodes.

## Test plan

- R17-S8 and the other crop tests that need it use an `ImportStorage` `@Primary` test bean (as the existing `SwitchableImportStorageConfig`) whose stream blocks on the first read. R18-S6 makes the decode fail through `RecordingImageReaders` throwing an `IIOException` with an `OutOfMemoryError` cause.
- Plain test context (media image limit 1000, quota 5000; import max-pixels 10000 applies to uploads only, so pages are written directly with `createImport`, at any size): R17-S5, S6, S9, R18-S7, S8. A one-colour 32 by 32 JPEG is about 650 bytes, a 100 by 100 noise JPEG about 9000.
- One extra context for crop tests with the production media limits: R17-S1 to S4, S7, S8, S10, R18-S1 to S4, S6. A scenario that needs no large crop may sit in either.
- R18-S5 starts the application with other properties, as the tests of content-import/R3-S13.
- R18-S2: `RecordingImageReaders` also records the source region, the subsampling and the size of the returned raster, and its wrapper forwards `addIIOReadWarningListener` to the wrapped reader, or the helper would miss warnings while the recorder is installed (D13). Close it after the test: the registry is global.
- R18-S6 calls the helper with blocking `InputStreamSource`s; no sleeps beyond a short bounded wait that the third stream stays unread. After the three failures, two more blocking calls must both reach their read before either is released, so a permit leaked on any failure path fails the test.
- R18-S5 compares the quantisation tables with those of a JDK-written JPEG at the same quality.
- Pages with colour pixels are PNG, so the source colours are exact.

## Risks / Trade-offs, limits not covered

- [A damaged JPEG that the JDK decodes without a warning, also a progressive one cut exactly between scans] -> 201 with a wrong or blurred picture; the teacher sees the result (D7).
- [A complete JPEG with a decoder warning and no end marker] -> 422 although it could be drawn (D7). Accepted: the two faults together cannot be told from a cut file.
- [CMYK JPEG without a profile] -> colours may be wrong (D8).
- [Subsampling drops pixels] -> lines of 1 px in a region over twice the cap may vanish. Accepted: such a region is over 4000 px.
- [A disk read error during the decode] -> reported as 422, not 500; it cannot be told apart from a failed read reliably.
- [Waiting requests] -> no timeout; a crop takes seconds at most and only teachers call it.
- [Warning text is a JDK detail] -> R17-S7 fails in CI if a JDK changes it (Linux was not checked in research).
- [An unattached crop] -> removed by media-cleanup after its grace; no new code.

## Migration Plan

No migration. Rollback is a revert; stored crops are ordinary library files.

## Open Questions

None.
