# Tasks

## 1. Failing tests

- [x] 1.1 Add the migration `V36__import_files.sql` (design D-1), the test properties and the temp import dir in `ApiTest`, `JobTest` and `LiveEventShutdownApiTest` (design D-7), the `ImportStorage` class with a `@TestConfiguration` seam (design D-2), and stub controllers `ImportController` for the six endpoints and `ImportCleanupService.run()` that return 501 or do nothing, each marked `STUB`, with the `MediaService.limitFor` branch left for pass 2; verify by compiling and running one test that it fails at its THEN step
- [x] 1.2 Write tests for content-import R1-S1 to R1-S12 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create teachers, sessions and rows directly in GIVEN (the `ApiTest` helpers, `ImageFixtures`); R1-S11 and R1-S12 use failing storage and repository test configs
- [x] 1.3 Write tests for content-import R1-S13 to R1-S22 the same way; R1-S16 runs on the real server, R1-S20 uses `Parallel`, R1-S21 uses the recording storage, R1-S22 uses `LogCapture`
- [x] 1.4 Write tests for content-import R2-S1 to R2-S10 the same way; insert imports directly in GIVEN with chosen `created_at` values and store their bytes in the import storage; R2-S4 sets the retention with `@TestPropertySource` on a second test class
- [x] 1.5 Write tests for content-import R3-S1 to R3-S13 the same way; the cleanup tests use `MutableClock` (R3-S5 steps: creation plus 14 days, plus 14 days and 1 second, and creation of Y plus 14 days and 1 second), the import storage seam, `FailingDeleteFileStorage` and a second database connection for the advisory lock; R3-S12 and R3-S13 start the application with other properties as `MediaCleanupScheduleTest` and `MediaCleanupPropertiesTest` do
- [x] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway and list the stubs and the migration for `stubs.md`

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Persistence and storage: `ImportRepository` (`JdbcClient`) with insert of the file and page rows, find by id and teacher, paged list, usage (bytes and count), delete, the cleanup queries (rows older than the cutoff, referenced keys) and `ImportStorage` with its `ImportStorageConfig` (design D-1, D-2); verify R1-S1, R1-S2, R1-S13, R2-S1 to R2-S3 pass
- [ ] 3.2 Domain upload: `ImportService.upload` with the check order, the bounded header read, the `ImageIO` pixel cap and the quota under the user-row lock (design D-3), `IMPORT_QUOTA_EXCEEDED`, and the `MediaService.limitFor` branch for `POST /api/teacher/imports`; verify R1-S3 to R1-S12 and R1-S14 to R1-S21 pass
- [ ] 3.3 API: `ImportController` for upload, list, detail, page image (headers), limits and delete (design D-4, D-5), with the request and response records, `teachdash.import.*` properties and their documented defaults in `application.properties`, and no log of bytes, names or keys; verify R1-S22, R2-S4 to R2-S10 and R3-S1 to R3-S4 pass
- [ ] 3.4 Cleanup: `ImportCleanupProperties`, `ImportCleanupConfig`, `ImportCleanupJob` and `ImportCleanupService` with the retention step, the orphan sweep, the advisory lock, `users.findByIdForUpdate` for the per-teacher lock and the one log line (design D-6); verify R3-S5 to R3-S13 pass
- [ ] 3.5 Infrastructure: `backend/Dockerfile` creates `/data/imports` owned by `teachdash`, `infra/docker-compose.yml` mounts the volume `imports:/data/imports` and declares it, `infra/Caddyfile` gets the `@importUpload` matcher with `encode zstd gzip` and `request_body max_size 32MB` before `handle /api/*` (design D-8); verify with `docker compose -f infra/docker-compose.yml config` and `caddy validate` if available, and by reading the three files back
- [ ] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, the approved tests are unchanged, and no log, span or metric in the new code carries bytes, names, keys or text

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
