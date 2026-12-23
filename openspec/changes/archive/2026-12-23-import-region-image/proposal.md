# Proposal: import-region-image

## Clarifications

Issue #593. The run is unattended; every gate and question is delegated to the main agent. The issue fixes the endpoint, the crop helper, `MediaService.storeBytes`, the error `PAGE_UNREADABLE` (422), JDK `ImageIO` only, the requirement range `content-import` R17-R18, no migration and unchanged `media-files` requirements.

Decisions the issue does not settle, or where the change differs from it:

- **D1** (decided by the main agent on the engineer's delegation; **deviation from the issue**). No runtime check that the import is `ready`: every stored import is. Reason: the `V36` check allows only `ready`; the change that adds states (#548) adds the check.
- **D2** (decided by the main agent on the engineer's delegation). Order of answers: 401/403, body shape and fraction ranges 400, import or page 404 (another teacher's, unknown, malformed id, missing bytes), unreadable header 422, 32 px minimum 400, unreadable pixels 422, media checks 413/409. One exception: the sum rule (`x + width`, `y + height`) is checked after the path is bound, so a malformed id with a sum over 1 is 404 while an unknown well-formed one is 400; no custom validator for a case that is refused either way. Reason: a body error says nothing about any import, so no existence leak; the 32 px rule needs the page size from the header.
- **D3** (decided by the main agent on the engineer's delegation). Errors: a missing `rect` or field `REQUIRED`, a wrong JSON type (a string or a boolean too) `INVALID_TYPE`, out of range `INVALID_FORMAT` (also the strings "NaN" and "Infinity", which the JSON reader takes as numbers: still refused, no own deserializer); `x + width` over 1 is `rect.width`, `y + height` over 1 is `rect.height`; a crop under 32 px is `rect.width` / `rect.height` `INVALID_FORMAT`. Reason: all codes exist (api-errors).
- **D4** (decided by the main agent on the engineer's delegation). The four numbers are doubles; `x`, `y` in 0..1, `width`, `height` above 0 and at most 1, each sum at most 1 + 1e-9 (then clamped to the page). Reason: a browser that sends `x` 0.7 with `width` 1 - 0.7 is not refused; doubles cost nothing on extreme exponents, unlike exact decimals.
- **D5** (decided by the main agent on the engineer's delegation). Pixels: both edges are rounded, `x0 = round(x*W)`, `x1 = min(W, round((x+width)*W))`, the same for `y`; the 32 px minimum is measured after rounding, in stored pixels, before scaling. Reason: one predictable rule; the crop never leaves the page.
- **D6** (decided by the main agent on the engineer's delegation). Subsampling factor `floor(long side / cap)` when the long side is over twice the cap, else none; scale down only (never up) to long side = cap, short side `max(1, round)`. Reason: the decoded raster stays at least as large as the result, and a small crop keeps its pixels.
- **D7** (decided by the main agent on the engineer's delegation). 422 `PAGE_UNREADABLE` without `errors`: no reader, unreadable header, a failed read, or the JPEG reader warns that the data ended early inside the region read, or that the end marker is missing together with any other decoder warning (libjpeg reports only its first one). A missing end marker alone, or another warning alone, is accepted; the reader's colour profile warning is not a decoder warning. A damaged JPEG that the JDK decodes without notice is 201. `OutOfMemoryError`, also as a cause, is not turned into 422. Reason: the JDK reads a truncated JPEG as grey with only a warning; a lack of memory is a server fault, not a bad page.
- **D8** (decided by the main agent on the engineer's delegation). Output: opaque RGB JPEG, transparency on white, grey with alpha correct, no metadata of the source. No special code for CMYK: the colours of a CMYK page without a profile are not guaranteed. Reason: JPEG has no alpha; metadata may hold personal data; CMYK page photos are rare.
- **D9** (decided by the main agent on the engineer's delegation). At most 2 crops decode at a time in the process, others wait (no error, no configuration). Reason: memory of a small server. Easy to remove.
- **D10** (decided by the main agent on the engineer's delegation). `storeBytes`: empty, unknown or non-image bytes give the existing unsupported-type error; over the image limit 413 `FILE_TOO_LARGE` with `limitBytes`; over the quota 409 with `limitBytes`; a deactivated teacher 401 (existing lock). Sharing with `upload` through `InputStreamSource` and `ByteArrayResource`. Reason: the same checks as an upload, in one code path.
- **D11** (decided by the main agent on the engineer's delegation). Properties `teachdash.import.extract-max-side` (default 2000, at least 32) and `teachdash.import.extract-jpeg-quality` (default 85, 1..100); a value out of range stops the start. Reason: the precedent of content-import/R3-S13.
- **D12** (decided by the main agent on the engineer's delegation). Read, decode and encode run outside a transaction; an import deleted during the crop still gives 201. Reason: no database connection is held during image work, and the teacher asked for the crop.
- **D13** (decided by the main agent on the engineer's delegation). "Only the region is read" is proven by the test support `RecordingImageReaders`, extended to record the source region, the subsampling and the size of the decoded raster; no heap or time limits in tests. Reason: deterministic in CI, unlike the small-heap test the issue describes.

Spec review, round 1 (findings F1-F8, each decided by the main agent on the engineer's delegation):

- **F1**: D7 changed: a missing end marker together with another decoder warning is 422.
- **F2**: the rule that both edges are rounded is stated in R18, with a case for `x` and one for `y` in R17-S4.
- **F3**: R18-S6 proves after all three kinds of failure that two calls still run at once.
- **F4**: D3 changed: the strings "NaN" and "Infinity" are `INVALID_FORMAT`.
- **F5**: the exception of the sum rule stays and is stated in D2 and R17-S5.
- **F6**: a deactivated teacher with a live session is in R17-S6.
- **F7**: grey with alpha is scaled by its bit depth; a 16-bit page is in R18-S3.
- **F8**: no action here: #501 (open) specifies that the photo is re-encoded upright before the upload and that the page is shown with `image-orientation: none`.

Tests phase (decided by the main agent on the engineer's delegation):

- The existing test support `LogCapture.text()` also returns the key-value pairs of a log event (reviewer F1), so R17-S10 sees a rectangle logged that way. Every test that uses it gets stricter; no existing test is edited.
- `RecordingImageReaders` never recorded a JPEG read, because its PNG provider replaced the JPEG one in the registry. Fixed with the D13 extension; the tests that use it are unedited and stay green.

Code phase (decided by the main agent on the engineer's delegation):

- Four tests added after the tests approval (reviewer F2-F5), no approved assertion changed: a JPEG whose data ends early but has an end marker (R17-S7), an invalid colour profile without an end marker (R17-S7), an empty string for a number (R17-S5), a page stream that fails to close (R17-S10).
- A failed close of the page stream reports only the class name of the error, so no storage key or path reaches the log.
- The log text of the shared media write path (upload, student answer upload, stored crop) no longer holds the storage key or path (code-gate F1); tests added for F1 and for a `y` below 0 and missing `y` and `width` (F2), no approved assertion changed.

Research (two angles, decided by the main agent on the engineer's delegation):

- Code seams on `main`: only the status `ready` exists; `ImportService.openPage` is reusable (missing bytes are 404); `MediaService` and `MediaSniffer` widen from `MultipartFile` to `InputStreamSource`; there is no error-code registry, so `PAGE_UNREADABLE` is an `ApiException` factory and a spec line; `RecordingImageReaders` exists.
- JDK `ImageIO` (Temurin 25, macOS; Linux not checked): a source region with subsampling materialises only the region; a truncated JPEG reads with a warning, a JPEG missing only its end marker is complete, a truncated PNG throws; `drawImage` on white is right except for grey with alpha; writing with no metadata leaves no EXIF or ICC.

## Why

A teacher wants a region of a textbook page as a lesson image, without an LLM call. It ships on its own, is the fallback when an extraction fails, and gives #440, #443 and #549 the crop helper and the byte-storing method.

## What Changes

- `POST /api/teacher/imports/{importId}/pages/{n}/crop` saves a rectangle of a stored page as a JPEG in the teacher's media library.
- A crop helper in `com.teachdash.imports` that decodes only the rectangle and returns JPEG bytes without storing them.
- `MediaService.storeBytes`, sharing the checks and the write path of `upload`, whose behaviour does not change.
- The error `PAGE_UNREADABLE` (422) and two properties for the crop size and quality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-import`: ADDED R17 (crop endpoint) and R18 (crop helper and storing image bytes). R1-R3 are unchanged; `media-files` is unchanged.

## Impact

- Backend: `com.teachdash.imports`, `com.teachdash.media.domain` (`MediaService`, `MediaSniffer`, `ImageHeaderParser`), `com.teachdash.common` (`ApiException`, a strict number setting for JSON), `application.properties` (a comment).
- No migration, no new dependency, no external service, no frontend, no infrastructure change.

## Out of Scope

Cropping a PDF directly (#548 renders pages first); several rectangles in one request; rotating or editing the crop; any LLM call or call record (#440, #420); the extraction and the page draft that reuse the helper (#440, #443, #549); an import status check (#548).
