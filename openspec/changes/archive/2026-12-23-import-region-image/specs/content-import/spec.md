## ADDED Requirements

### Requirement: R17 A teacher saves a rectangle of an imported page as a library image
`POST /api/teacher/imports/{importId}/pages/{n}/crop` (teacher, CSRF), body `{rect: {x, y, width, height}}` in page fractions, SHALL store the rectangle as a JPEG library file, 201 `{id, kind, contentType, sizeBytes}`. Order: body 400, the teacher's import and page 404, header unreadable 422 `PAGE_UNREADABLE`, under 32 px 400, pixels unreadable 422, media limits 413/409. A refusal stores nothing. Every import is `ready`, unchecked. Logs: ids, sizes, outcomes only.

#### Scenario: content-import/R17-S1 A crop becomes a library image and the import does not change
- **GIVEN** a logged-in teacher A with an import of a 400 by 200 pixel PNG page and a lesson part
- **WHEN** teacher A posts the crop of page 1 with `rect` {x 0, y 0, width 0.5, height 0.5}, reads the returned id through `GET /api/media/{id}`, and creates an `image` item with it as `mediaId`
- **THEN** the crop answer is 201 with exactly `id`, `kind` "image", `contentType` "image/jpeg" and `sizeBytes`, the read is 200 with a 200 by 100 pixel JPEG of that many bytes, the item create is 201, there is exactly one `media_files` row of teacher A, and the import's rows and stored bytes are unchanged

#### Scenario: content-import/R17-S2 The crop holds the pixels of the rectangle at their size
- **GIVEN** a logged-in teacher A with a 400 by 200 pixel PNG page that is blue, except a red area x 100-199, y 50-149 and a green area x 200-299, y 50-149
- **WHEN** teacher A crops {x 0.25, y 0.25, width 0.5, height 0.5}
- **THEN** the stored JPEG is 200 by 100 pixels (not scaled up), its pixels (0, 0) and (10, 50) are red and (190, 50) and (199, 99) are green, each channel within 25 of the source

#### Scenario: content-import/R17-S3 A rectangle that reaches the page edge is accepted despite rounding in the numbers
- **GIVEN** a logged-in teacher A with a 200 by 100 pixel page
- **WHEN** teacher A crops {x 0.7, y 0, width 0.30000000000000004, height 1}, {0, 0, 1, 1}, {x 0.5, y 0, width 0.5000000005, height 1} and {x 0.5, y 0, width 0.500000002, height 1}
- **THEN** the first three are 201 with JPEGs of 60 by 100, 200 by 100 and 100 by 100 pixels, and the fourth is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "rect.width", code: "INVALID_FORMAT"}]`

#### Scenario: content-import/R17-S4 A crop needs at least 32 pixels on each side after rounding
- **GIVEN** a logged-in teacher A with a 200 by 200 pixel page
- **WHEN** teacher A crops, with x 0 and y 0, the width and height pairs (0.16, 0.16), (0.159, 0.159), (0.155, 0.5), (0.5, 0.155) and (0.155, 0.155), and then {x 0.012, y 0, width 0.156, height 0.16} and {x 0, y 0.012, width 0.16, height 0.156}
- **THEN** the first two are 201 with 32 by 32 pixel JPEGs; the next three are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "rect.width", code: "INVALID_FORMAT"}]`, `[{field: "rect.height", code: "INVALID_FORMAT"}]` and both, `rect.height` first; nothing is stored for them; the last two are 201 with 32 by 32 pixel JPEGs (edges 2 and 34)

#### Scenario: content-import/R17-S5 A body that is missing, mistyped or out of range is refused and names the field
- **GIVEN** a logged-in teacher A with an import of one page
- **WHEN** teacher A sends the body `{}`; a `rect` with only `y` 0 and `width` 1; `x` as the string "0.1"; `width` as `true`; `rect` as the string "all"; `x` -0.1; `width` 0; `height` 1.1; `x` as the string "Infinity"; `x` 0.5 with `width` 0.6; `y` 0.5 with `height` 0.6 (the other numbers valid); the body `{"rect":`; `x` -0.1 for an unknown import id and for "not-a-uuid"; and `x` 0.5 with `width` 0.6 for both of these ids
- **THEN** each is 400, except the sum over 1 for "not-a-uuid": `VALIDATION_FAILED` with `errors` exactly: `rect` `REQUIRED`; `rect.height` and `rect.x` `REQUIRED`; `rect.x` `INVALID_TYPE`; `rect.width` `INVALID_TYPE`; `rect` `INVALID_TYPE`; `rect.x`, `rect.width`, `rect.height`, `rect.x`, `rect.width`, `rect.height` `INVALID_FORMAT`; the broken JSON is `MALFORMED_REQUEST`; with `x` -0.1 the unknown and the malformed id both give `rect.x` `INVALID_FORMAT`; with the sum over 1 the unknown id is 400 `rect.width` `INVALID_FORMAT` and the malformed one 404 `NOT_FOUND`; nothing is stored

#### Scenario: content-import/R17-S6 Only the owning teacher can crop an import
- **GIVEN** an import I of teacher A with one page, a second import of teacher A whose stored bytes are removed, teacher B with an import, an admin, a student of teacher A, a client with no session and teacher D with an import, deactivated while the session is open, all with a valid `rect`
- **WHEN** the client, the admin and the student crop I; teacher D crops the own import; teacher A crops I without the CSRF header; teacher B crops I; teacher A crops a random unknown id, "not-a-uuid", pages 2, 0 and "x" of I, and the import with no bytes
- **THEN** the answers are 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 403 `FORBIDDEN`, 401 `UNAUTHENTICATED`, 403 `CSRF_INVALID` and then 404 `NOT_FOUND` with no `errors` for all the rest, teacher B's equal to the unknown id's apart from `instance`; no `media_files` row exists

#### Scenario: content-import/R17-S7 A page that cannot be decoded is refused, a JPEG that lacks only its end marker is not
- **GIVEN** a logged-in teacher A with stored imports of a PNG and of a JPEG, each cut off in the middle of its pixel data with a valid header, of the 3 bytes `FF D8 FF`, of a JPEG with three extra bytes before its scan marker (`FF DA`), one whole and one cut off like the others, and of a JPEG whose last two bytes (the end marker) are removed
- **WHEN** teacher A crops the whole of the cut PNG, the cut JPEG, the 3 bytes and the cut JPEG with extra bytes, then a rectangle under 32 px of the cut JPEG and of the 3-byte page, and then the whole of the JPEG without the end marker and of the whole JPEG with extra bytes
- **THEN** the first four are 422 `PAGE_UNREADABLE` with no `errors`; the small rectangle is 400 for the cut JPEG and 422 `PAGE_UNREADABLE` for the 3-byte page; the last two are 201 with JPEGs of the page size, and their files are the only `media_files` rows and stored media files

#### Scenario: content-import/R17-S8 An import deleted while its crop is running still gives the image
- **GIVEN** a logged-in teacher A with an import, and a page stream that blocks on its first read until released
- **WHEN** teacher A posts a crop, deletes the import while the crop is blocked, and the stream is released
- **THEN** the delete is 204, the crop is 201 with a JPEG in the teacher's library, and the import is gone

#### Scenario: content-import/R17-S9 A crop over the image limit or the library quota stores nothing
- **GIVEN** the test media limits (image 1000 bytes, quota 5000), a logged-in teacher A with a noise page of 100 by 100 pixels and a one-colour page of 200 by 200 pixels
- **WHEN** teacher A crops the whole noise page, and then, with the library holding 4900 bytes, a 32 by 32 pixel rectangle of the one-colour page
- **THEN** the first is 413 `FILE_TOO_LARGE` with `limitBytes` 1000, the second 409 `MEDIA_QUOTA_EXCEEDED` with `limitBytes` 5000, and neither adds a `media_files` row or a stored file

#### Scenario: content-import/R17-S10 The log of a crop holds no rectangle and no bytes
- **GIVEN** a logged-in teacher A with a readable page and a cut-off page, and the log output being captured
- **WHEN** teacher A crops {x 0.1234567, y 0.2345671, width 0.3456712, height 0.4567123} of each
- **THEN** one line names the import id and the new media id, one names the import id of the cut-off page and `PAGE_UNREADABLE`, and no line holds one of the four numbers, a `width` or `height` key, a size in the form `<w>x<h>`, a storage key, or bytes of the page or the crop in hexadecimal or base64

### Requirement: R18 The crop helper and the storing of image bytes
The crop helper SHALL decode only the rectangle (each edge rounded to a pixel; subsampled if large), ignore EXIF orientation, put it on white, scale it down, never up, to `extract-max-side` (2000, min 32) and give an RGB JPEG of `extract-jpeg-quality` (85, 1-100) without source metadata; a bad value stops the start. It stores nothing. At most 2 crops decode at once; others wait. `MediaService.storeBytes` SHALL store image bytes as a library file with the checks of an upload.

#### Scenario: content-import/R18-S1 The long side is capped and a small crop is not enlarged
- **GIVEN** the default cap of 2000 and a logged-in teacher A with a page 400 pixels wide and 2400 high
- **WHEN** teacher A crops the whole page, and then {x 0, y 0, width 0.25, height 0.025}
- **THEN** the first JPEG is 333 by 2000 pixels and the second 100 by 60

#### Scenario: content-import/R18-S2 Only the rectangle is decoded, subsampled when more than twice the cap
- **GIVEN** the default cap, an image reader that records each decode, and pages of 1000 by 1000, 100 by 4000 and 300 by 9000 pixels
- **WHEN** the helper crops {x 0.25, y 0.5, width 0.25, height 0.25} of the first and the whole of the other two
- **THEN** the decodes are: region (250, 500, 250, 250), subsampling 1, raster 250 by 250; region 100 by 4000, subsampling 1; region 300 by 9000, subsampling 4, raster 75 by 2250 with a result of 67 by 2000; and no `media_files` row or stored media file exists

#### Scenario: content-import/R18-S3 The result is opaque RGB with the right colours
- **GIVEN** PNG pages of 64 by 64 pixels: transparent RGBA, palette with a transparent entry, opaque palette of red, 8-bit and 16-bit grey with alpha (half grey 128, in 16 bits 32896, opaque, half fully transparent), and 16-bit RGB of a known colour
- **WHEN** the helper crops each whole page
- **THEN** each result is a 3-component JPEG; the transparent pixels are white, the palette red is red, the grey is 128 in both and the 16-bit colour is its 8-bit value, each channel within 10

#### Scenario: content-import/R18-S4 EXIF orientation is ignored and no metadata is carried over
- **GIVEN** a JPEG page of 200 by 100 pixels, left half red and right half blue, with an EXIF segment of orientation 6 and an ICC profile segment
- **WHEN** the helper crops the whole page
- **THEN** the result is 200 by 100 pixels with red on the left and blue on the right, and it has no EXIF (`APP1`) and no ICC (`APP2`) segment

#### Scenario: content-import/R18-S5 The cap and the quality come from configuration, and a bad value stops the start
- **GIVEN** a 400 by 200 pixel page
- **WHEN** the application starts with no crop properties, then with `teachdash.import.extract-max-side` 100 and `extract-jpeg-quality` 50, and each crops the whole page; and then it starts with the side 32, with the quality 1 and 100, and with the side 31, the quality 0 and the quality 101
- **THEN** the first crop is 400 by 200 with the quantisation tables the JDK writes at quality 85, the second 100 by 50 with those of quality 50; 32, 1 and 100 start; 31, 0 and 101 fail the start with a message naming the property

#### Scenario: content-import/R18-S6 At most two crops decode at once, and the others wait
- **GIVEN** three helper calls whose page streams block on the first read until released
- **WHEN** they run in parallel and are then released; and later one call fails with `PAGE_UNREADABLE`, one has its decode fail with an error caused by `OutOfMemoryError`, one is refused for the 32 px minimum, and two more calls with blocking streams run in parallel
- **THEN** while blocked only two streams are being read; after the release all three return a JPEG with no error; the out-of-memory call fails with an error that is not `PAGE_UNREADABLE`; after the three failures both new streams are being read at once, and both calls return a JPEG

#### Scenario: content-import/R18-S7 Bytes that an upload would refuse are not stored
- **GIVEN** the test media image limit of 1000 bytes, teacher A, and a deactivated teacher C
- **WHEN** `storeBytes` is called for teacher A with no bytes, with a text, with an MP3 and with a PNG of 1001 bytes, and for teacher C with a valid PNG
- **THEN** the first three fail with `UNSUPPORTED_FILE_TYPE`, the fourth with `FILE_TOO_LARGE` and `limitBytes` 1000, the last with `UNAUTHENTICATED`, and no `media_files` row or stored media file exists

#### Scenario: content-import/R18-S8 Parallel stores of bytes cannot pass the library quota
- **GIVEN** teacher A whose library holds 4750 bytes, the test quota of 5000, and 6 valid PNG byte arrays of 100 bytes
- **WHEN** `storeBytes` is called for teacher A with all 6 in parallel
- **THEN** exactly 2 give a library file of kind `image`, type "image/png" and those bytes, the other 4 fail with `MEDIA_QUOTA_EXCEEDED` and `limitBytes` 5000, the library holds 4950 bytes and no bytes of a refused call remain
