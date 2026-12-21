# content-import Specification

## Purpose
Lets a teacher put a photo of a page (JPEG or PNG) into a short-lived import store, apart from the media library, with its own limits, quota and retention. The stored page is read back only by its owner and is deleted by the teacher or by a scheduled run once the retention has passed.

## Requirements

### Requirement: R1 A teacher uploads a page image for import, within size and quota limits
`POST /api/teacher/imports` (teacher, CSRF) SHALL store one JPEG or PNG outside the media library and return 201. Order: file (400 `VALIDATION_FAILED`), type within `max-pixels` (415 `UNSUPPORTED_FILE_TYPE`), size 10 MB (413 `FILE_TOO_LARGE`, `limitBytes`), quota 200 MB, 100 imports (409 `IMPORT_QUOTA_EXCEEDED`, `limitBytes`, `maxImports`). Exactly at a limit passes. A deactivated teacher is refused; imports are invisible to media and students; the log holds no bytes, name or key.

#### Scenario: content-import/R1-S1 A teacher uploads a JPEG and gets its id
- **GIVEN** a logged-in teacher A and a valid JPEG of 800 bytes that is 20 pixels wide and 10 high
- **WHEN** teacher A uploads it as the part `file`
- **THEN** the response is 201 with exactly the properties `id`, `contentType` "image/jpeg", `sizeBytes` 800, `status` "ready", `pageCount` 1, `createdAt` and `expiresAt`, and there is one `import_files` row with that id, `teacher_id` of teacher A, the same content type and size, the sha256 of the bytes, status "ready" and a `storage_key` for which the import storage holds exactly the uploaded bytes, and one `import_pages` row with `n` 1, width 20, height 10, the same `storage_key` and size 800

#### Scenario: content-import/R1-S2 A PNG is accepted and the stored bytes are not changed
- **GIVEN** a logged-in teacher A and a valid PNG of 600 bytes whose bytes carry an EXIF-style orientation marker in a chunk
- **WHEN** teacher A uploads it
- **THEN** the response is 201 with `contentType` "image/png" and `sizeBytes` 600, the stored bytes are equal to the uploaded bytes, and the page width and height are those of the stored pixels (the orientation marker is ignored)

#### Scenario: content-import/R1-S3 The type comes from the bytes, not from the name or the header
- **GIVEN** a logged-in teacher A, a valid PNG, and an HTML page
- **WHEN** teacher A uploads the PNG with the file name "scan.pdf" and the part header `Content-Type: application/pdf`, and the HTML page with the file name "page.png" and the part header `Content-Type: image/png`
- **THEN** the first response is 201 with `contentType` "image/png", the second is 415 with code `UNSUPPORTED_FILE_TYPE` and no `errors` property, and only the PNG is stored

#### Scenario: content-import/R1-S4 WebP, GIF and other types are refused and nothing is stored
- **GIVEN** a logged-in teacher A and these non-empty files, each declared as `image/png`: a valid WebP, a valid GIF, an MP3, an M4A, a PDF, an SVG, a text file with a JPEG file name, the first 3 bytes of a PNG signature and bytes starting with `FF FF`
- **WHEN** teacher A uploads each of them
- **THEN** each response is 415 with code `UNSUPPORTED_FILE_TYPE` and no `errors` property, and no `import_files` row exists, the import storage holds no stored file and no temp file, and the limits show `usedBytes` 0

#### Scenario: content-import/R1-S5 A missing or empty file part is a validation error
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A sends a multipart upload with no part `file`, and one with the part `file` of zero bytes
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "file", code: "REQUIRED"}]`, and nothing is stored

#### Scenario: content-import/R1-S6 The key and the rows hold no upload name or teacher id, and the name is not returned
- **GIVEN** a logged-in teacher A and a valid PNG
- **WHEN** teacher A uploads it with the file name "Страница учебника, стр. 42.png"
- **THEN** the response is 201 and does not contain "Страница", the `storage_key` matches `^[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f-]{36}$` with its first two directories equal to the first four characters of the uuid after them, it contains neither the id of teacher A nor the returned `id`, and no text column of the `import_files` or `import_pages` row holds the upload name

#### Scenario: content-import/R1-S7 Only a teacher with the CSRF header can upload
- **GIVEN** a valid PNG, a logged-in admin, a logged-in student, a logged-in teacher A, and a client with no session
- **WHEN** the client with no session, the admin and the student upload it, and teacher A uploads it without the CSRF header
- **THEN** the responses are 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 403 `FORBIDDEN` and 403 `CSRF_INVALID`, and nothing is stored

#### Scenario: content-import/R1-S8 A deactivated teacher can neither upload nor read imports
- **GIVEN** a teacher A with a stored import, who logged in and is then deactivated, and a valid PNG
- **WHEN** teacher A uploads the PNG, lists the imports, requests the import, its page image and `GET /api/teacher/imports/limits`
- **THEN** all five responses are 401 with code `UNAUTHENTICATED`, and nothing is stored

#### Scenario: content-import/R1-S9 The pixel count is capped from the header, and a larger image is refused
- **GIVEN** the test profile `max-pixels` of 10000, a logged-in teacher A, a valid PNG of 100 by 100 pixels, a valid JPEG of 101 by 100 pixels, a valid PNG whose header declares 60000 by 60000 pixels with almost no pixel data, and a valid JPEG of 200 by 50 pixels
- **WHEN** teacher A uploads each of them
- **THEN** the 100 by 100 PNG and the 200 by 50 JPEG are 201 (exactly the cap is accepted), the other two are 415 `UNSUPPORTED_FILE_TYPE` with no `errors` property and the same body as for an unknown type (apart from `instance`), nothing is stored for them, and no response is 500; the reader reads the header only, shown by a spy on the image reader that records no pixel decode (`read`) call, or by the 60000 by 60000 PNG being answered without a pixel buffer

#### Scenario: content-import/R1-S10 An image with an unreadable header, or one the image reader cannot read, is refused like any unknown type
- **GIVEN** a logged-in teacher A and these files, each declared as `image/jpeg`: 3 bytes `FF D8 FF`, a JPEG with markers but no SOFn segment before the end of the file, a JPEG whose SOFn gives width 0, a PNG with the signature and no complete IHDR chunk, a PNG whose IHDR gives height 0, and a PNG whose IHDR is valid but whose bytes the image reader throws on, plus a valid JPEG and a valid PNG
- **WHEN** teacher A uploads each of them
- **THEN** the first six responses are 415 `UNSUPPORTED_FILE_TYPE` with no `errors` property (none is 500), nothing is stored and no row exists for them, `usedBytes` stays 0 after them; the two valid files are 201

#### Scenario: content-import/R1-S11 A failed storage write leaves no row and no usage
- **GIVEN** a logged-in teacher A and an import storage whose put throws after some bytes
- **WHEN** teacher A uploads a valid PNG
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no stack trace, no `import_files` or `import_pages` row exists, no stored file and no temp file remains, and `usedBytes` of teacher A is unchanged

#### Scenario: content-import/R1-S12 A failed row insert leaves no row and no bytes
- **GIVEN** a logged-in teacher A and a repository whose insert of the import rows throws
- **WHEN** teacher A uploads a valid PNG
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no stack trace, no `import_files` or `import_pages` row exists and `usedBytes` of teacher A is unchanged, and the import storage holds no bytes for the upload

#### Scenario: content-import/R1-S13 Deleting a teacher removes the rows of their imports
- **GIVEN** teacher A with two imports and teacher B with one import, all stored
- **WHEN** teacher A is deleted in the database
- **THEN** the two `import_files` rows and their `import_pages` rows are gone by cascade, the rows of teacher B stay, and the bytes of all three imports stay in the import storage (removed later by the orphan sweep of R3)

#### Scenario: content-import/R1-S14 An import is not a library file and is invisible to the media library and to students
- **GIVEN** teacher A with a stored import I, one library file M, and a student of teacher A, an open lesson of teacher A that has an image item for M, and the media cleanup grace passed for all stored bytes
- **WHEN** teacher A reads `GET /api/teacher/media/limits`, the student requests `GET /api/media/{I}` and teacher A requests it, and a media cleanup run happens
- **THEN** no `media_files` or `item_media` row exists for I, the media `usedBytes` is the size of M only, both requests for `GET /api/media/{I}` are 404, the media cleanup run leaves the bytes of I in the import storage, and the import `usedBytes` is the size of I only

#### Scenario: content-import/R1-S15 An image exactly at the size limit is accepted, one byte over is rejected with the limit
- **GIVEN** the test profile limits of design D-7 (image 1000 bytes, multipart 2500, quota 5000, 3 imports), a logged-in teacher A, a valid PNG of exactly 1000 bytes and a valid PNG of 1001 bytes
- **WHEN** teacher A uploads each of them
- **THEN** the first response is 201 with `sizeBytes` 1000 and is stored, the second is 413 with code `FILE_TOO_LARGE`, `limitBytes` 1000 and no `errors` property, and for it no row, stored file or temp file exists and `usedBytes` is unchanged; the production value of the limit is 10485760

#### Scenario: content-import/R1-S16 A request over the multipart limit is 413 with the import limit, on the real server
- **GIVEN** a logged-in teacher A and a valid PNG padded to 2600 bytes
- **WHEN** teacher A uploads the file to the running server
- **THEN** the response is 413 with code `FILE_TOO_LARGE`, `limitBytes` 1000 (the import limit, not the media one) and no `errors` property, and no row, stored file or temp file exists

#### Scenario: content-import/R1-S17 An upload over the byte quota is a conflict, reaching it exactly is accepted
- **GIVEN** a logged-in teacher A whose imports hold 4900 bytes in 2 imports
- **WHEN** teacher A uploads a valid PNG of 101 bytes, and then a valid PNG of 100 bytes
- **THEN** the first response is 409 with code `IMPORT_QUOTA_EXCEEDED`, `limitBytes` 5000, `maxImports` 3 and no `errors` property, with no row for it, nothing stored and `usedBytes` still 4900, and the second is 201, after which `usedBytes` is exactly 5000

#### Scenario: content-import/R1-S18 An upload over the count limit is a conflict, whatever the size
- **GIVEN** a logged-in teacher A with 3 imports of 100 bytes each (the test limit of 3)
- **WHEN** teacher A uploads a valid PNG of 100 bytes
- **THEN** the response is 409 with code `IMPORT_QUOTA_EXCEEDED`, `limitBytes` 5000, `maxImports` 3 and no `errors` property, no row or stored file exists for it, and after teacher A deletes one import the same upload is 201

#### Scenario: content-import/R1-S19 The quota counts only the caller's own imports
- **GIVEN** teacher B whose imports hold 5000 bytes in 3 imports, and a logged-in teacher A with no imports
- **WHEN** teacher A uploads a valid PNG of 100 bytes
- **THEN** the response is 201, the usage of teacher B is still 5000 bytes and 3 imports, and that of teacher A is 100 bytes and 1 import

#### Scenario: content-import/R1-S20 Parallel uploads cannot exceed the quota
- **GIVEN** a logged-in teacher A whose imports hold 4750 bytes in 1 import, and 6 valid PNG files of 100 bytes
- **WHEN** teacher A uploads the 6 files in parallel (`support/Parallel`)
- **THEN** exactly 2 responses are 201, the other 4 are 409 `IMPORT_QUOTA_EXCEEDED`, none is 500, `usedBytes` is 4950, the bytes of every rejected upload are deleted before its 409 is sent, and the import storage holds exactly 2 new files; with the count limit alone (1 import of 100 bytes held, 6 parallel uploads of valid PNG files of 100 bytes, limit 3) exactly 2 are 201 and 4 are 409

#### Scenario: content-import/R1-S21 The checks run in the order type, size, quota, and an over-quota upload is rejected before any write
- **GIVEN** a logged-in teacher A whose imports hold 4950 bytes, and an import storage that records every write
- **WHEN** teacher A uploads an HTML page of 1500 bytes, then a valid PNG of 1001 bytes, then a valid PNG of 101 bytes
- **THEN** the first response is 415 `UNSUPPORTED_FILE_TYPE` (not 413), the second is 413 `FILE_TOO_LARGE` (not 409), the third is 409 `IMPORT_QUOTA_EXCEEDED`, and the storage received no write and holds no temp file

#### Scenario: content-import/R1-S22 The log of an upload and of a read holds ids, sizes and outcomes, no bytes, name, key or text
- **GIVEN** a logged-in teacher A, a valid PNG, and the log output being captured
- **WHEN** teacher A uploads the PNG with the file name "secret page.png", reads the import and its page image, and then uploads an HTML page
- **THEN** the captured log contains none of the file bytes (in hexadecimal or base64), the file name, the storage key or its uuid, and no line contains a `width` or `height` key or the form `20x10` (width x height of the uploaded image)

### Requirement: R2 A teacher reads the list, the status and pages, the page image and the limits of their own imports
`GET /api/teacher/imports` (`page`, `size`; `q` ignored; not a list of list-paging R1), `GET .../{id}`, `GET .../{id}/pages/{n}/image` (stored bytes; `nosniff`, CSP sandbox, `no-store`; no `Range`, no `ETag`) and `GET .../limits` SHALL answer only for the teacher's own imports. Another teacher's, an unknown or malformed id, a missing page, or missing bytes (image) is 404; admin and student 403; no session 401. `expiresAt` is `createdAt` plus the retention.

#### Scenario: content-import/R2-S1 The list shows the teacher's own imports, newest first, in pages
- **GIVEN** a logged-in teacher A with 25 imports uploaded at different times (two of them at the same time), and teacher B with 3 imports
- **WHEN** teacher A lists the imports with `size` 10 and `page` 0, 1 and 2, and with no `page` and no `size`
- **THEN** the paged responses are 200 with 10, 10 and 5 items and `total` 25, the 25 items are all different, ordered by `createdAt` descending and then by `id`, none belongs to teacher B, the default response has 20 items and `total` 25, and each item has exactly the properties `id`, `contentType`, `sizeBytes`, `status`, `pageCount`, `createdAt` and `expiresAt`

#### Scenario: content-import/R2-S2 Paging parameters follow list-paging, and a search text is ignored
- **GIVEN** a logged-in teacher A with 2 imports
- **WHEN** teacher A lists the imports with `page` -1, `size` 0, `size` 101, `size` 1.5 and `page` abc, with `size` 100, with `page` 5, and with `q` "x"
- **THEN** the first five responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "page", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_TYPE"}]` and `[{field: "page", code: "INVALID_TYPE"}]`; `size` 100 is 200 with both imports; `page` 5 is 200 with empty `items` and `total` 2; `q` "x" is 200 with both imports

#### Scenario: content-import/R2-S3 An import is read with its status and its pages
- **GIVEN** a logged-in teacher A with an import of a 20 by 10 pixel JPEG
- **WHEN** teacher A requests `GET /api/teacher/imports/{id}`
- **THEN** the response is 200 with exactly `{id, status: "ready", pageCount: 1, pages: [{n: 1, width: 20, height: 10}], createdAt, expiresAt}` and no storage key, file name, sha256 or teacher id

#### Scenario: content-import/R2-S4 The expiry is the creation time plus the retention in force at the read
- **GIVEN** an import created at a known time, the retention of 14 days, and then a run of the application with the retention of 2 days
- **WHEN** teacher A reads the import and the list with each retention
- **THEN** `expiresAt` is `createdAt` plus 14 days in the first case and plus 2 days in the second, in the detail and in the list alike

#### Scenario: content-import/R2-S5 The page image is the stored bytes with the safe headers
- **GIVEN** a logged-in teacher A with an import of a JPEG and another of a PNG, both stored, and the PNG uploaded with the part header `Content-Type: image/jpeg`
- **WHEN** teacher A requests `GET /api/teacher/imports/{id}/pages/1/image` of each, the first also with a `Range: bytes=0-9` header
- **THEN** each response is 200 with exactly the stored bytes, the `Content-Type` from the bytes ("image/jpeg" and "image/png"), `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'` and `Cache-Control: private, no-store`, with no `ETag`, and the request with the `Range` header is also 200 with the whole file

#### Scenario: content-import/R2-S6 An unknown or malformed id and a page that does not exist are 404
- **GIVEN** a logged-in teacher A who owns an import with one page
- **WHEN** teacher A requests the import and its page image with a random unknown uuid and with "not-a-uuid", the page image with `n` 2, 0, -1 and "x", and the import after it was deleted
- **THEN** each response is 404 with code `NOT_FOUND` and no `errors` property

#### Scenario: content-import/R2-S7 Another teacher's import is 404 on the list, the detail and the page image
- **GIVEN** an import I of teacher A, and a logged-in teacher B with an import of their own
- **WHEN** teacher B requests `GET /api/teacher/imports/{I}` and its page image `pages/1/image`, and lists the imports
- **THEN** the first two responses are 404 with code `NOT_FOUND`, no `errors` property, no bytes and no content type of I, with bodies equal to those for an unknown id (apart from `instance`), and the list holds only the import of teacher B with `total` 1

#### Scenario: content-import/R2-S8 Only a teacher reads imports, and a student or an admin never does
- **GIVEN** an import I of teacher A, a client with no session, a logged-in admin and a logged-in student of teacher A
- **WHEN** each of them requests `GET /api/teacher/imports`, `GET /api/teacher/imports/{I}`, `GET /api/teacher/imports/{I}/pages/1/image` and `GET /api/teacher/imports/limits`
- **THEN** the responses of the client with no session are 401 `UNAUTHENTICATED`, those of the admin and the student are 403 `FORBIDDEN`, and none contains a byte or a property of I

#### Scenario: content-import/R2-S9 A teacher reads the limits and the usage
- **GIVEN** a logged-in teacher A with one PNG import of 1000 bytes and one JPEG import of 2000 bytes, and teacher B with one import of 500 bytes
- **WHEN** teacher A requests `GET /api/teacher/imports/limits`
- **THEN** the response is 200 with exactly `{"types": [{"contentType": "image/jpeg", "maxBytes": 1000}, {"contentType": "image/png", "maxBytes": 1000}], "quotaBytes": 5000, "usedBytes": 3000, "maxImports": 3, "usedImports": 2, "retentionDays": 14}` (teacher B's import is not counted, and "limits" is not taken for an id); the production values are 10485760, 209715200, 100 and 14

#### Scenario: content-import/R2-S10 An import whose bytes are missing from the storage is a 404 for the page image
- **GIVEN** a logged-in teacher A with an import whose row exists and whose bytes were removed from the import storage
- **WHEN** teacher A requests its page image, the import and the list
- **THEN** the page image is 404 `NOT_FOUND` without an exception or a stack trace, the import and the list are 200 and still show it

### Requirement: R3 A teacher deletes an import, and a scheduled run deletes imports after the retention
`DELETE /api/teacher/imports/{id}` SHALL delete the teacher's import (204), its bytes after the commit, and free the quota at once; another teacher's or an unknown id is 404. A scheduled run (cron, UTC; retention 14 days, minimum 1 day; grace minimum 1 hour) SHALL delete each import older than the retention, and bytes with no row older than the grace, under the user-row lock; it skips when another run holds its advisory lock and logs counts only.

#### Scenario: content-import/R3-S1 The owner deletes an import and the quota is freed at once
- **GIVEN** a logged-in teacher A whose imports hold 5000 bytes in 3 imports (the test limits), so that an upload gets 409
- **WHEN** teacher A deletes one import of 2000 bytes and then reads the limits and uploads a valid PNG of 100 bytes
- **THEN** the delete is 204 with no body, the `import_files` and `import_pages` rows and the stored bytes of that import are gone, the limits show `usedBytes` 3000 and `usedImports` 2, the upload is 201, and a second delete of the same id is 404

#### Scenario: content-import/R3-S2 Another teacher, an unknown id, an admin, a student and no session cannot delete
- **GIVEN** an import I of teacher A, a logged-in teacher B, a logged-in admin, a logged-in student of teacher A and a client with no session
- **WHEN** teacher B deletes I, teacher B deletes a random unknown uuid and "not-a-uuid", the admin and the student delete I, the client with no session deletes I, and teacher A deletes I without the CSRF header
- **THEN** the responses are 404 `NOT_FOUND`, 404, 404, 403 `FORBIDDEN`, 403 `FORBIDDEN`, 401 `UNAUTHENTICATED` and 403 `CSRF_INVALID`, and I keeps its rows and its bytes

#### Scenario: content-import/R3-S3 A failed byte delete does not undo the delete, and the bytes are left for the sweep
- **GIVEN** a logged-in teacher A with an import and an import storage whose delete throws an `IOException`
- **WHEN** teacher A deletes the import, and later the storage is repaired and a run happens after the grace
- **THEN** the delete is 204 and the rows are gone while the bytes remain, no response is 500, and after the run the bytes are deleted

#### Scenario: content-import/R3-S4 A delete that fails in the database leaves the rows and the bytes
- **GIVEN** a logged-in teacher A with an import and a repository whose delete of the rows throws
- **WHEN** teacher A deletes the import
- **THEN** the response is 500 with code `INTERNAL_ERROR` and no stack trace, the rows and the stored bytes of the import are unchanged, and the import is still readable

#### Scenario: content-import/R3-S5 A run deletes imports older than the retention, and exactly as old stays
- **GIVEN** the retention of 14 days, teacher A with imports U1 and U2 created at the same time, an active teacher B and a deactivated teacher C each with one import created at that time, and a younger import Y of teacher A created 1 day later
- **WHEN** a run happens at creation plus exactly 14 days, another at creation plus 14 days and 1 second, and a third at creation of Y plus 14 days and 1 second
- **THEN** after the first run all rows and bytes exist; after the second run the rows and bytes of U1, U2 and of the imports of teachers B and C are gone and Y stays; after the third run Y is gone too

#### Scenario: content-import/R3-S6 A run frees the quota at once
- **GIVEN** teacher A whose imports hold 5000 bytes (the test quota) older than the retention, so that a new upload gets 409 `IMPORT_QUOTA_EXCEEDED`
- **WHEN** a run happens and teacher A then reads the limits and uploads a valid PNG
- **THEN** the limits show `usedBytes` 0 and `usedImports` 0 and the upload is 201

#### Scenario: content-import/R3-S7 A run deletes stored bytes that have no row once old, and leaves the rest
- **GIVEN** the stored bytes of an import with a row, bytes K1 with no row written 2 days ago, bytes K2 with no row written 1 minute ago (an upload in flight), the grace of 1 day, an `upload-abc.tmp` file written 2 days ago and another written 1 minute ago, old files (written 30 days ago) at the keys "notes.txt", "ab/cd/not-a-uuid", "abc/de/<uuid>" and "ab/cd/<uuid>.bak", and old bytes in the media storage with no `media_files` row
- **WHEN** a run happens
- **THEN** K1 and the old temporary file are deleted, K2, the recent temporary file, the bytes of the import with a row and all the files outside the key pattern remain, the media bytes are not touched, and after the clock passes the grace and another run K2 is deleted too

#### Scenario: content-import/R3-S8 A key that an import file or an import page references is never swept
- **GIVEN** an old import whose `import_files.storage_key` and `import_pages.storage_key` are the same key (an image upload), and an old `import_pages` row, written directly to the database, whose key is different from that of its file and whose bytes are stored, all older than the grace and the retention not yet passed
- **WHEN** a run happens
- **THEN** the bytes of both keys remain and no exception is thrown

#### Scenario: content-import/R3-S9 The bytes of a teacher removed by a users cascade are swept
- **GIVEN** a teacher with two stored imports, whose `users` row is deleted directly in the database so that the rows are gone by the cascade and the bytes remain, and the clock past the grace
- **WHEN** a run happens
- **THEN** the bytes of both imports are deleted and the run does not fail

#### Scenario: content-import/R3-S10 A failed byte delete does not stop the run, and the run logs counts only
- **GIVEN** teacher A with imports X, Y and Z older than the retention, an import storage whose delete of X's key fails with an `IOException`, and the log output being captured
- **WHEN** a run happens, and the storage is repaired and a second run happens
- **THEN** after the first run the rows of X, Y and Z are gone, the bytes of Y and Z are gone, the bytes of X remain, the run did not throw, and exactly one info line states 3 imports deleted, 0 orphan files deleted, 1 failed byte delete and as freed bytes only the sizes of Y and Z; after the second run the bytes of X are gone and the line states 0 imports, 1 orphan file deleted, 0 failed byte deletes and the size of X; the captured log contains no storage key or uuid, no import id and no id of teacher A

#### Scenario: content-import/R3-S11 A run that finds another run holding the lock does nothing, and the media run does not block it
- **GIVEN** an import older than the retention, another database session that holds the import run's advisory lock, and then another session that holds the lock of the media cleanup run
- **WHEN** a run happens with the first session holding the lock, then the session releases it and a run happens again, and then a run happens while the media lock is held
- **THEN** the first run returns without error and deletes nothing and logs no line with counts; the second run deletes the import and releases the lock, so a third run can take it; the run while the media lock is held proceeds; and after a run that fails with an exception the lock is released and the next run proceeds

#### Scenario: content-import/R3-S12 The cleanup task is registered with the configured cron, or not at all when disabled
- **GIVEN** the application started with no import cleanup properties, then with `teachdash.import.cleanup.enabled=false`, then with the cron "0 30 4 * * *"
- **WHEN** the registered scheduled tasks are read
- **THEN** with no properties one cron task of the import cleanup is registered with the expression "0 30 3 * * *" in the zone UTC, apart from the media cleanup task; with `enabled=false` no import cleanup task is registered and the media one is; with the cron set the task has "0 30 4 * * *"

#### Scenario: content-import/R3-S13 The configured retention and grace decide what is deleted, and a value below the minimum stops the start
- **GIVEN** the retention "2d" and imports 2 days and 1 minute old and 1 day old, then no retention property, then `teachdash.import.retention` "23h", then `teachdash.import.cleanup.grace` "59m", then "1h", each with the job enabled and with `enabled=false`
- **WHEN** a run happens, and the application starts with each value
- **THEN** with "2d" the older import is deleted and the younger stays; with no property an import 13 days old stays and one 14 days and 1 minute old is deleted; with "23h" the start fails with a message naming the property and the minimum of 1 day; with a grace of "59m" the start fails with a message naming the property and the minimum of 1 hour; with "1h" it starts (with `enabled` true and false alike)
