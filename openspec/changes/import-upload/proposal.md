# Proposal: import-upload

## Clarifications

Issue #439. The run is unattended; every gate and question is delegated to the main agent. Items 1-4 are the engineer's decisions given in the run brief; D1-D15 were decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo. The full text with reasons is in `.agents/reports/import-upload/clarify.md`, section "Decisions"; the research conclusions (Angle A and Angle B) are in the same file and in `design.md`.

Engineer's decisions (stated):

1. The only migration in this batch is Flyway `V36` (`V36__import_files.sql`). Main's latest is `V35__teacher_students_cascade.sql`; the issue's "V26" is outdated. Renumber at merge only if another migration lands first.
2. In scope: the new volume `imports:/data/imports` in `infra/docker-compose.yml`, the directory `/data/imports` owned by `teachdash` in `backend/Dockerfile`, and the Caddy `@importUpload` matcher (`POST /api/teacher/imports`, `encode zstd gzip`, `request_body max_size 32MB`, placed next to `@upload` and before `handle /api/*`).
3. No new paid or external service.
4. The issue's Decisions section, as written, is the engineer's decision: import files have their own storage root, volume, tables and cleanup; 10 MB per image, 200 MB and 100 imports per teacher, 14 days of retention, no file name stored; teacher scoping with 404 for another teacher's id at every level; imports are never readable by students or admin and are not copied by lesson or share copies; the migration tables `import_files` and `import_pages` as the issue lists them (page 1 of an image uses the file's own `storage_key` and counts once in the quota; bytes of a deleted teacher are removed by the orphan sweep); only the reserved R range R1-R3 is used.

Decided by the main agent on the engineer's delegation (each with its reason and how to undo):

- **D1 Storage (Engineer must look: deviation from the issue).** No second `FileStorage` or `DiskFileStorage` bean and no `@Primary`. A class `ImportStorage` in `com.teachdash.imports` (not a `FileStorage`) holds its own `new DiskFileStorage(dir)` rooted at `teachdash.import.dir` (default `/data/imports`) and delegates put, open, delete and list. Reason: the test configs `SwitchableStorageConfig`, `RecordingStorageConfig` and `FailingPutStorageConfig` already declare a `@Primary FileStorage`, and `RecordingStorageConfig` injects `DiskFileStorage` by type, so the issue's `@Primary` plan would break them. Undo: switch to the issue's `@Primary` bean and fix the test configs.
- **D2 Paging (routine).** The list uses the `page` and `size` rules and the `{items, total}` shape of list-paging R1; no `q` (ignored); newest first (`created_at` descending), then `id`. list-paging R1 is not modified. Undo: a MODIFIED list-paging R1.
- **D3 Size limit (routine).** Property `teachdash.import.image-max-bytes` (default 10485760); `MediaService.limitFor` gets a branch for `POST /api/teacher/imports`, as the issue says. Undo: drop the property.
- **D4 Types (routine).** The existing `MediaSniffer` is reused and filtered to `image/jpeg` and `image/png`; anything else, WebP and GIF included, is 415 `UNSUPPORTED_FILE_TYPE`.
- **D5 Pixel cap (Engineer must look: API behaviour).** If `ImageIO` has no reader for the bytes, or reading the header throws, the answer is 415 `UNSUPPORTED_FILE_TYPE`, never 500; the image cache is off and the reader is disposed.
- **D6 sha256 (routine).** Stored `NOT NULL` from the storage put; not used for de-duplication.
- **D7 Status (routine).** `status` is a text column with `CHECK (status in ('ready'))`; #548 widens it.
- **D8 expiresAt (Engineer must look: API behaviour).** `expiresAt` is computed at read time as `created_at` plus the current retention; there is no `expires_at` column. Undo: add a column.
- **D9 Cleanup properties (routine).** `teachdash.import.cleanup.enabled` (default true), `teachdash.import.cleanup.cron` (default `0 30 3 * * *`, UTC), `teachdash.import.cleanup.grace` (default 1d, at least 1h, the orphan grace), `teachdash.import.retention` (default 14d, at least 1d); the run has its own advisory lock key.
- **D10 Quota answer (Engineer must look: API behaviour).** 409 `IMPORT_QUOTA_EXCEEDED` for bytes or count; the body carries `limitBytes` and `maxImports` both times. Count and bytes are checked unlocked first and again under the teacher's user-row lock.
- **D11 Test support (routine).** A temp folder for `teachdash.import.dir` is set where `teachdash.media.dir` is set (`ApiTest`, `JobTest`, `LiveEventShutdownApiTest`); test limits go into `application-test.properties`.
- **D12 Orphan sweep (routine).** A key referenced by `import_files.storage_key` or `import_pages.storage_key` counts as existing.
- **D13 Page image headers (routine).** No Range and no ETag; `Cache-Control: private, no-store`; `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox; default-src 'none'`.
- **D14 Languages (routine).** The change handles no text content, so there are no `en` and `ru` scenarios (constitution section 9).
- **D15 Pixel cap error (Routine).** The pixel cap gives the plain 415 `UNSUPPORTED_FILE_TYPE` with no extra field; reason: the issue fixes the same code; undo: add a field later.
- **D16 R1-S20 file size (routine, pass 1).** The count-only case of R1-S20 uploads valid PNG files of 100 bytes, not 10 bytes: a valid PNG is at least 67 bytes. The count limit still binds (1 held plus 2 equals the limit 3; 600 bytes stay under the 5000-byte test quota). Undo: none needed; the THEN is unchanged.
- **D17 Pass-1 test choices (routine).** Where a scenario's THEN would already hold against the stubs, the test adds a control step that needs the endpoint: R1-S7, R1-S8 and R2-S8 end with the owner's request answering 201 or 200; R1-S13 reads teacher B's import back as 200; R3-S8 adds one old orphan file the run must delete. R3-S4 fails the row delete with a temporary Postgres `BEFORE DELETE` trigger; R3-S11 copies the media advisory lock key; R1-S15 and R2-S9 read the production defaults from a second application start without the test profile; R1-S9 counts header and decode calls with a reader spy (`RecordingImageReaders`). Reason: every test must fail at THEN against the stubs and prove the scenario. Undo: drop the control steps.
- **D18 R2-S7 page-image body check (Engineer must look: a changed approved test, pass 2).** The approved R2-S7 test asserted that the whole 404 page-image body does not contain the import id, but every problem body carries `instance`, the request path, which holds the id the caller sent; no implementation could pass. The assertion now checks the body without `instance`, as the THEN says ("bodies equal to those for an unknown id (apart from `instance`)"); the THEN and the number of assertions are unchanged. Options: suppress `instance` for this 404 (a global or special-case change to the error handler), or exclude `instance` in the assertion; chosen: the assertion, easiest to undo and what the THEN already allows. A fresh `reviewer` checked the test diff against the scenario. Undo: revert the one-line test change and drop `instance` from page-image 404 bodies.

Research (done, unattended, agreed by the orchestrator): two angles, A (storage, limits, cleanup) and B (API, infra), with the conclusions in `design.md` "Context". The blocker found by both: the `@Primary` plan of the issue conflicts with the test storage configs (D1).

## Why

Teachers will turn photos of textbook pages into lessons (#440 and later). The first step is a safe place to put a page image that is not the media library: copyrighted pages must not stay longer than needed, must not count in the library quota, must never reach a student, and must not be seen as orphans by the media cleanup.

## What Changes

- A new feature package `com.teachdash.imports` with the endpoints `POST /api/teacher/imports`, `GET /api/teacher/imports`, `GET /api/teacher/imports/{id}`, `GET /api/teacher/imports/{id}/pages/{n}/image`, `GET /api/teacher/imports/limits` and `DELETE /api/teacher/imports/{id}`.
- Migration `V36__import_files.sql`: tables `import_files` and `import_pages`.
- Its own storage root `teachdash.import.dir` (volume `imports`, Dockerfile directory, Caddy matcher `@importUpload`), its own quota (200 MB, 100 imports per teacher) and its own scheduled cleanup with a 14-day retention.
- `MediaService.limitFor` answers the import limit for the import upload path; the test support sets the import dir.

## Capabilities

### New Capabilities
- `content-import`: R1 upload (type from bytes, pixel cap, size limit, quota, storage), R2 read (list, status and pages, page image, limits, scoping), R3 delete and retention.

### Modified Capabilities

None. media-files, media-cleanup and list-paging are unchanged: the import root is separate, so the media cleanup never sees import bytes (content-import R1-S13).

## Impact

- Backend: new package `com.teachdash.imports`; a branch in `MediaService.limitFor`; test support (`ApiTest`, `JobTest`, `LiveEventShutdownApiTest`) and `application-test.properties`.
- Infra: `backend/Dockerfile`, `infra/docker-compose.yml`, `infra/Caddyfile`.
- Database: one migration, `V36`.
- No new dependency (`ImageIO` is part of the JDK) and no external service.

## Out of Scope

PDF (#548 import-pdf-pages), any LLM call (#440), a title or file name for an import (not planned), a frontend (#501 sends upright, re-encoded images), reading imports by students or admin, copying imports in lesson or share copies.
