# Tasks

## 1. Failing tests

- [ ] 1.1 Add stubs, each marked `STUB`, so the tests compile and fail at their THEN step: the crop endpoint in `ImportController` returning 501 without reading the body, `PageCropper.crop` with `CropRect` (design D-2) and `MediaService.storeBytes` throwing 501; extend `RecordingImageReaders` (design "Test plan"); verify by compiling and running one test
- [ ] 1.2 Write tests for content-import R17-S1 to S10, one per scenario with the ID in `@DisplayName` and `// given`, `// when`, `// then`; imports, sessions and library rows are created directly; the plain context for S4 to S7 and S9, one extra context with production media limits for the others
- [ ] 1.3 Write tests for content-import R18-S1 to S8 the same way (design "Test plan")
- [ ] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes and the coverage script passes; report any new test that passes anyway and list the stubs for `stubs.md`

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Media: storing bytes (backend)

- [ ] 3.1 Widen `MediaSniffer`, `ImageHeaderParser` and `MediaService` to `InputStreamSource` and implement `storeBytes` (design D-3); verify R18-S7 and S8 pass and the media and answer-file tests pass unchanged

## 4. Crop helper (backend)

- [ ] 4.1 Implement `PageCropper` with the two validated properties and `ApiException.pageUnreadable()` (design D-2), and add the comment with both properties and defaults to `application.properties`; verify R18-S2, S3, S4 and S6 pass

## 5. Endpoint (backend)

- [ ] 5.1 Replace the stub with the endpoint, the request records, the sum check, `StrictNumberJsonConfig`, the service flow and the log lines (design D-1, D-4); verify R17-S1 to S10 and R18-S1 and S5 pass
- [ ] 5.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the code is approved in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test; in the Purpose of `openspec/specs/content-import/spec.md` add the sentence "A teacher can save a rectangle of a stored page as an image: a crop goes to the media library."
- Mark the PR ready for the final code owner review.
