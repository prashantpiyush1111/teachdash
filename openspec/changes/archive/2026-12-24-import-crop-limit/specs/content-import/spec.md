## MODIFIED Requirements

### Requirement: R17 A teacher saves a rectangle of an imported page as a library image
`POST /api/teacher/imports/{importId}/pages/{n}/crop` (teacher, CSRF), body `{rect: {x, y, width, height}}` in page fractions, SHALL store the rectangle as a JPEG library file, 201 `{id, kind, contentType, sizeBytes}`. Order: body 400, own import and page 404, limit 429 (R19), missing bytes 404, header unreadable 422 `PAGE_UNREADABLE`, under 32 px 400, pixels unreadable 422, media limits 413/409. A refusal stores nothing. Every import is `ready`, unchecked. Logs: ids, sizes, outcomes only.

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

## ADDED Requirements

### Requirement: R19 At most 2 crops of one teacher run at once
A teacher SHALL have at most 2 running crops (R17); a further one SHALL be 429 `RATE_LIMITED` with `Retry-After` 30. The limit SHALL be checked after the 404 of the teacher's import and page and before the page is opened, so before the 404 of missing bytes. A crop runs until its image is stored; every outcome SHALL give the place back. Crops and extractions (R8) count separately.

#### Scenario: content-import/R19-S1 A third running crop of one teacher is refused
- **GIVEN** a logged-in teacher A with a readable page, a cut-off page and an import whose stored bytes are removed, teacher B with a readable page, and page streams of A's readable import that block on their first read until released
- **WHEN** teacher A has two crops of the readable page held; A then posts a third, one of the cut-off page, one with a rectangle under 32 px and one of the import with no bytes, then one for a random import id, one for page 2 of the readable import and one for teacher B's import, and one with the body `{}`; teacher B posts a crop of B's page; and after the release A posts again
- **THEN** while A's two are held, the third, the cut-off page, the small rectangle and the import with no bytes are each 429 `RATE_LIMITED` with `Retry-After` 30, the random id, page 2 and B's import are 404 `NOT_FOUND`, `{}` is 400 `VALIDATION_FAILED`, none of these adds a `media_files` row or a stored file, and B's crop is not refused; after the release B's crop, A's two held ones and A's last are 201

#### Scenario: content-import/R19-S2 A crop counts as running until its image is stored
- **GIVEN** a logged-in teacher A with a readable page, and another database transaction that holds the lock of A's `users` row, so that a crop of A can be decoded but not stored
- **WHEN** teacher A posts two crops, and when both wait for that lock a third; then the lock is released and A posts again
- **THEN** the third is 429 `RATE_LIMITED` with `Retry-After` 30 while the two still wait; after the release the two and the last are 201, and A has exactly three `media_files` rows

#### Scenario: content-import/R19-S3 Every outcome frees the place of the crop
- **GIVEN** the test media limits (image 1000 bytes, quota 5000), a logged-in teacher A with a readable one-colour page, a noise page of 100 by 100 pixels, a page of the 3 bytes `FF D8 FF`, a page cut off in its pixel data and an import whose stored bytes are removed
- **WHEN** teacher A crops one after another: a 32 by 32 pixel rectangle of the one-colour page, the 3-byte page, the cut-off page, a rectangle under 32 px, the import with no bytes, the whole noise page, a 32 by 32 pixel rectangle with the library holding 4900 bytes, and, with that filler removed, one whose image cannot be written to the media storage; then A has two crops held at once and posts a third
- **THEN** the answers are 201, 422 `PAGE_UNREADABLE`, 422 `PAGE_UNREADABLE`, 400 `VALIDATION_FAILED`, 404 `NOT_FOUND`, 413 `FILE_TOO_LARGE`, 409 `MEDIA_QUOTA_EXCEEDED` and 500 `INTERNAL_ERROR`; both held ones are 201 after the release and the third is 429 `RATE_LIMITED`

#### Scenario: content-import/R19-S4 Crops and extractions of a teacher count separately
- **GIVEN** a logged-in teacher A with a course and two imports of readable pages, provider calls that can be held, and page streams of the first import that can be made to block on their first read
- **WHEN** teacher A has two extractions held at the provider and crops twice; after their release A has two crops of the first import held on the page stream, posts a third crop and an extraction of the second import, and the stream is released
- **THEN** the two crops during the held extractions are 201, and those extractions are 200; the third crop is 429 `RATE_LIMITED`; the extraction is not refused while the two crops are held and is 200 after the release, and the held crops are 201
