# Design: import-upload

## Context

See `proposal.md` for the motivation and the decisions (items 1-4 and D1-D18). New feature package `com.teachdash.imports` with `api`, `api/dto`, `domain` and `persistence` (constitution section 3). The code it reuses and the facts found by research (file:line pointers are from `main` when this change was written):

- `FileStorage` (`media/domain`) is injected by interface into `MediaService`, `MediaCleanupService`, `MediaCopier` and `AnswerMediaService`. `DiskFileStorage` is a `@Component` with keys `xx/yy/<uuid>`.
- The test storage configs `SwitchableStorageConfig` (`media/support`, line 43), `RecordingStorageConfig` (line 14) and `FailingPutStorageConfig` each declare a `@Primary FileStorage`; `RecordingStorageConfig` injects `DiskFileStorage` by concrete type. A second `FileStorage` bean, or a `@Primary` on `DiskFileStorage`, would break them (D1).
- `UploadLimit` has one implementation, `MediaService.limitFor` (lines 91-96), which returns `max(image, audio)` for every non-student path; `ApiExceptionHandler` takes exactly one `UploadLimit`. The multipart cap is global (`31522816`), so a 10 MB check for a 10-30 MB file is in service code, and above the cap the handler answers with `limitFor(path)`.
- `MediaSniffer` accepts JPEG, PNG, GIF, WebP, M4A, MP3; `AnswerFileSniffer.IMAGE_TYPES` is the existing filter pattern; `ImageHeaderParser.hasReadableHeader` returns only a boolean; `ImageIO` is unused in `src/main`.
- The upload order in `MediaService.upload`: file required (400), sniff (415), size (413), unlocked quota pre-check (409), write bytes, then a `TransactionTemplate` insert under `users.findActiveByIdForUpdate`, `deleteQuietly` on failure.
- `MediaCleanupJob` is `@ConditionalOnProperty` on `enabled`, cron default `0 0 3 * * *` UTC; `MediaCleanupProperties` rejects a grace below 1 day; `MediaCleanupService` takes `pg_try_advisory_lock` with a constant key (lines 185 and 215), deletes bytes after the commit, and sweeps orphans through `storage.list()` with `lastModified < cutoff`; `AnswerMediaService` lines 82-96 show the after-commit pattern; there are two scheduler threads.
- `/api/teacher/**` needs `TEACHER` (`SecurityConfig` line 59); CSRF uses `HeaderOnlyCsrfTokenRequestHandler`; another teacher's id is `ApiException.notFound()`. `MediaController` lines 99-101 set `nosniff` and the CSP sandbox; `CourseController` lines 50-57 and `PagedResponse` are the paging model. Error codes are inline literals; there is no registry, so `IMPORT_QUOTA_EXCEEDED` is defined in `content-import` R1 and `api-errors` is unchanged.
- `infra/Caddyfile` lines 33-43 hold `@upload`, `handle /api/*` lines 45-51; `infra/docker-compose.yml` lines 39-40 mount `media` and lines 73-75 declare it; `backend/Dockerfile` lines 16-17 create `/data/media`. The test media dir is set in `ApiTest` (line 92), `JobTest` (line 211) and `LiveEventShutdownApiTest` (line 91).
- Privacy (constitution section 5): image bytes, any sizes of regions and any text never go to logs, traces or metrics; logs carry ids, sizes and outcomes.
- Teacher scoping (constitution section 8): every query filters on the logged-in teacher's id; tests cover another teacher's access on each endpoint (R2-S7, R3-S2). Constitution sections 9 and 10 do not apply beyond D14 and the fact that the browser reads the image from the app's own domain.

## Goals / Non-Goals

- Goal: the three requirements of `specs/content-import/spec.md`, race-safe on the quota, with an import store that the media code never touches.
- Non-goals: PDF (#548), any LLM call (#440), a title or file name, a frontend, copying imports, student or admin access, a new dependency (`ImageIO` is JDK) or a new external service.

## Decisions

### D-1 Migration `V36__import_files.sql`

Added by this change; renumber at merge only if another migration lands first.

```sql
create table import_files (
    id           uuid        primary key,
    teacher_id   uuid        not null references users (id) on delete cascade,
    content_type text        not null check (content_type in ('image/jpeg', 'image/png')),
    size_bytes   bigint      not null check (size_bytes > 0),
    sha256       char(64)    not null,
    storage_key  text        not null unique,
    status       text        not null check (status in ('ready')),
    created_at   timestamptz not null
);
create index import_files_teacher_idx on import_files (teacher_id, created_at desc, id);

create table import_pages (
    import_id   uuid    not null references import_files (id) on delete cascade,
    n           integer not null check (n >= 1),
    width       integer not null check (width > 0),
    height      integer not null check (height > 0),
    storage_key text    not null,
    size_bytes  bigint  not null check (size_bytes > 0),
    primary key (import_id, n)
);
create index import_pages_key_idx on import_pages (storage_key);
```

For an image upload page 1 uses the file's own `storage_key`, and its bytes count once in the quota (usage is `sum(import_files.size_bytes)`). `status` is a text check that #548 widens (D7). No `expires_at` column (D8). `sha256` is stored from the storage put and not used (D6). The index on `import_pages.storage_key` serves the orphan sweep (D12). A teacher's deletion cascades to both tables; the bytes stay for the sweep.

### D-2 Storage: `ImportStorage` instead of a second bean (D1)

`ImportStorage` is a concrete class in `com.teachdash.imports.domain`, not a `FileStorage`. Its constructor takes a `FileStorage` delegate; a `@Configuration` (`ImportStorageConfig`) builds it as `new ImportStorage(new DiskFileStorage(dir))` with `dir` from `teachdash.import.dir` (default `/data/imports`), and `ImportStorage` has the methods `put`, `open`, `delete`, `exists` and `list` that delegate. Nothing in the media code changes and no `@Primary` is added. Tests replace the import storage by declaring an `ImportStorage` `@Primary` bean in a `@TestConfiguration` that wraps a failing, recording or in-memory `FileStorage` (the existing `FailingDeleteFileStorage`, `InMemoryFileStorage`, `RecordingFileStorage` are reused); the existing `@Primary FileStorage` test configs keep working because they replace the media storage only. `DiskFileStorage` is a `@Component` today whose public constructor takes the root as a `String`, so it is constructed by hand here with no change to it.

Alternative considered: the issue's `@Bean` with a qualifier plus `@Primary` on `DiskFileStorage`. Rejected because of the three test configs above; undo is to switch to it and fix those configs.

### D-3 Upload flow (R1)

`ImportController` `POST /api/teacher/imports` (part `file`, CSRF) calls `ImportService.upload`. Order, as `MediaService.upload`:

1. File present and not empty, else 400 `VALIDATION_FAILED` `[{field: "file", code: "REQUIRED"}]`.
2. Type: `MediaSniffer` result filtered to `image/jpeg` and `image/png` (D4), then `ImageHeaderParser.hasReadableHeader`, then the pixel cap: an `ImageIO` `ImageReader` found with `ImageIO.getImageReaders(stream)` on a `MemoryCacheImageInputStream` (`ImageIO.setUseCache(false)`), `getWidth(0)` and `getHeight(0)` (header only, no decode; tests prove it with a spy on the reader and a 60000 by 60000 PNG), the reader disposed in a `finally`. No reader, an exception, or `width * height` (as `long`) over `teachdash.import.max-pixels` (default 40000000) is 415 `UNSUPPORTED_FILE_TYPE` with the same body as an unknown type, with no extra field also for the pixel cap (D15), never 500 (D5). The upload is read through a bounded stream: the size check (step 3) comes from the part size, and the type check reads only the header bytes.
3. Size: over `teachdash.import.image-max-bytes` (default 10485760) is 413 `FILE_TOO_LARGE` with `limitBytes`. The multipart cap is global, so a file between 10 and 30 MB reaches service code and is refused here, and a request over the cap is refused by the handler with `limitFor(path)`.
4. Quota pre-check, unlocked: used bytes plus the size over `teachdash.import.quota-bytes` (default 209715200), or used imports at `teachdash.import.max-imports` (default 100), is 409 `IMPORT_QUOTA_EXCEEDED` with `limitBytes` and `maxImports` (D10), before any write.
5. `ImportStorage.put` (size and sha256 computed while streaming).
6. A short `TransactionTemplate`: `users.findActiveByIdForUpdate`, the same two checks again, then insert the `import_files` row and the `import_pages` row `n = 1` with the file's key, width and height. On a quota failure or any exception the bytes are `deleteQuietly`-ed before the 409 or 500.

The response is 201 `{id, contentType, sizeBytes, status: "ready", pageCount: 1, createdAt, expiresAt}`. The file name of the part is never read into a row, a key or a log. The bytes are stored as received; EXIF orientation is ignored (#501 sends upright, re-encoded images).

`MediaService.limitFor(path)` gets a branch: `POST /api/teacher/imports` returns `teachdash.import.image-max-bytes` (D3); the other paths are unchanged.

### D-4 Errors and shapes

`IMPORT_QUOTA_EXCEEDED` is an inline `ApiException` (409) carrying `limitBytes` and `maxImports` as properties of the problem, the pattern of `MEDIA_QUOTA_EXCEEDED` (plain problem, no `errors`). 413 and 415 reuse `FILE_TOO_LARGE` and `UNSUPPORTED_FILE_TYPE`. A deactivated teacher fails authentication (401) before the controller, as for media.

### D-5 Read (R2)

`ImportController` reads: `GET /api/teacher/imports` (`page` and `size` validated as list-paging R1, no `q`; order `created_at desc, id`; `PagedResponse<ImportSummary>`), `GET /api/teacher/imports/limits` (declared as a literal path so it wins over `{id}`: `{types: [{contentType, maxBytes}], quotaBytes, usedBytes, maxImports, usedImports, retentionDays}` with one entry per accepted type, so #548 adds `application/pdf`), `GET /api/teacher/imports/{id}` (`{id, status, pageCount, pages: [{n, width, height}], createdAt, expiresAt}`) and `GET /api/teacher/imports/{id}/pages/{n}/image`. Every query filters by `teacher_id`; a malformed id is 404 through `ApiExceptionHandler` (api-errors R3), another teacher's, an unknown id and a missing page are the same `ApiException.notFound()`. `expiresAt` is `created_at` plus `teachdash.import.retention` at read time (D8). The page image writes the stored bytes with the content type from the stored row (set at upload from the sniff), `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'` and `Cache-Control: private, no-store`, with no `Range` and no `ETag` (D13); a row whose bytes are missing from the storage is 404. The import list sizes `size` at most 100 as everywhere. It takes `page` and `size` as list-paging R1 but has no `q` (ignored) and is not one of the lists that requirement names.

### D-6 Delete and retention (R3)

`DELETE /api/teacher/imports/{id}`: the row is deleted in one transaction scoped by `teacher_id` (cascade to pages); the byte delete is registered after the commit (the pattern of `AnswerMediaService`, lines 82-96) and a failure is logged without a key and does not change the 204. Another teacher's or an unknown id is 404.

`ImportCleanupJob` and `ImportCleanupService` follow `MediaCleanupJob` and `MediaCleanupService` (D9): `@ConditionalOnProperty teachdash.import.cleanup.enabled` (default true), cron `teachdash.import.cleanup.cron` (default `0 30 3 * * *`, UTC), `ImportCleanupProperties` rejecting a grace below 1 hour and a retention below 1 day at start, with the job enabled or not (the properties record is validated at start as `MediaCleanupProperties` is). A run takes `pg_try_advisory_lock` with its own constant key (not the media key, so the two jobs do not block each other), and skips if it is held. Step 1 deletes each `import_files` row older than the retention by the injected clock (exactly as old stays), for every teacher, rows per teacher under the user-row lock taken with `users.findByIdForUpdate` (the plain variant, as `MediaCleanupService`, so a deactivated teacher's imports are deleted too; a user row that no longer exists skips the teacher as in media), bytes after the commit, a failed byte delete counted and not fatal. Step 2 lists the import storage and deletes each key matching `[0-9a-f]{2}/[0-9a-f]{2}/<uuid>` with no `import_files.storage_key` and no `import_pages.storage_key` (D12), and each `upload-*.tmp`, when older than the grace, and skips keys step 1 attempted. The run logs one info line with counts of imports, orphan files, failed byte deletes and freed bytes, and no key, uuid or id. The scheduled task registration is tested as `MediaCleanupScheduleTest` does.

### D-7 Test profile and fixtures (D11)

`application-test.properties` gets: `teachdash.import.image-max-bytes=1000`, `teachdash.import.quota-bytes=5000`, `teachdash.import.max-imports=3`, `teachdash.import.max-pixels=10000`, `teachdash.import.cleanup.enabled=false`; the multipart limit stays 2500 (shared with media). The production values (10485760, 209715200, 100, 40000000, retention 14d) are in code defaults and commented in `application.properties`, as the media ones. `ApiTest`, `JobTest` and `LiveEventShutdownApiTest` set `teachdash.import.dir` to a temp folder beside the media dir, so a test never writes to `/data/imports`. Tests that need the import storage fail or record writes with an `ImportStorage` `@Primary` test bean (D-2). Fixtures: `ImageFixtures` for valid JPEG and PNG of chosen dimensions and sizes, with a new helper for a PNG with a huge declared size and a PNG with a valid IHDR that the reader throws on; rows are inserted directly where a scenario needs old imports, and the `MutableClock` moves time for the cleanup.

### D-8 Infrastructure

- `backend/Dockerfile`: `mkdir -p /data/media /data/imports` and `chown teachdash:teachdash /data/media /data/imports`.
- `infra/docker-compose.yml`: the backend service mounts `imports:/data/imports`; a top-level volume `imports:` next to `media:`.
- `infra/Caddyfile`: a matcher `@importUpload` for `method POST` and `path /api/teacher/imports`, with `encode zstd gzip`, `request_body { max_size 32MB }`, then the reverse proxy as `@upload` does, placed next to `@upload` and before `handle /api/*`. The page image `GET` goes through `handle /api/*`; 1 MB is enough there. No document lists the volumes, so no doc change; a deploy that creates the volume is done by Compose.

### D-9 Privacy

No log line carries bytes, the part's file name, a storage key, dimensions or the id of the teacher; upload and cleanup log ids at most, sizes and outcomes (R1-S22, R3-S10). The page image is served from the app's own domain (constitution section 10).

## Risks / Trade-offs

- [A decompression bomb] -> only the header is read through `ImageIO`; the pixel cap is checked before storing; the header read goes through a stream bounded to the image size limit (`teachdash.import.image-max-bytes`), so it never caches more than that limit (code-gate F1).
- [`ImageIO` plugins vary by JDK] -> no reader or an exception is 415, never 500 (D5); the tests use the JDK's own JPEG and PNG readers.
- [Two cleanup jobs delete in two roots] -> each job lists only its own storage; R1-S14 proves the media run leaves import bytes alone.
- [Quota race] -> the checks run again under the user-row lock; R1-S20 runs it in parallel.
- [`expiresAt` moves if the retention changes] -> the retention is a property, changed with a deploy; documented as D8.
- [A shared sha256 column unused] -> kept NOT NULL to allow a later de-duplication without a migration (D6).

## Migration Plan

Flyway runs `V36` at start; the volume `imports` is created by Compose on the next deploy and the Dockerfile directory covers a run without the volume. Rollback: the tables and the volume can be dropped; there is no data to preserve beyond 14 days.

## Open Questions

None.
