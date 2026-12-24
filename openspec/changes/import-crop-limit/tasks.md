# Tasks

## 1. Failing tests

- [ ] 1.1 Add to `imports/support/BlockingImportStorageConfig` the signal that a page of a given key was opened
  (design.md, "How the scenarios are tested"); verify that test sources compile and the existing tests that use it pass.
- [ ] 1.2 Tests for content-import/R17-S11, R17-S12 and R17-S13 as in design.md; verify that each fails at its THEN step
  (the call that should be 429 is not refused) and does not hang.
- [ ] 1.3 Test for content-import/R17-S14; verify that it fails at its THEN step only because the third crop is not
  refused.
- [ ] 1.4 Verify with `scripts/check-scenario-coverage.sh` that every scenario has a test, and write to
  `.agents/reports/import-crop-limit/stubs.md` that there are no stubs and no migrations.

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP

## 3. Backend

- [ ] 3.1 `imports/domain/TeacherPlaces` as in design.md, used by `ExtractionPermits`; verify that the existing tests of
  content-import R8 pass without an edit.
- [ ] 3.2 `ImportCropService.crop()`: `requirePage`, then the place around the cut, the storing and the log line; verify
  with content-import/R17-S11 to S14, the existing R17 and R18 tests without an edit, and the full backend test suite.

## Workflow follow-up

- Comment on #594 about the new 429 of the crop endpoint.
- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
