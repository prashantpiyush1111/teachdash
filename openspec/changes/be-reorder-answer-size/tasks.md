# Tasks

## 1. Failing tests

- [x] 1.1 In `ReorderPayloadTest` (and the existing reorder answer and student view tests for R2-S15 and R2-S16), write tests for item-reorder R2-S12 to R2-S16 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; R2-S13, R2-S14 and the PATCH half of R2-S16 must fail against the current code (the total is not checked), R2-S12, R2-S15 and the reads of R2-S16 pass already and guard the boundary
- [x] 1.2 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; report any new test that passes anyway or fails in setup; the existing R2 tests are unchanged

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 In `ReorderItemType`, add `MAX_TOTAL_LENGTH = 10_000` next to `MAX_TOTAL_UNITS`, sum `unit.length()` over all non-null units in `extraChecks` and add the one `payload.entries` `TOO_LONG` when the unit count or the total length is over (design D3); verify R2-S1 to R2-S16 pass
- [x] 3.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Review

- [ ] 4.1 Slice review and whole-PR review as `openspec/workflow.md` says; fix findings; final run of the full suite
