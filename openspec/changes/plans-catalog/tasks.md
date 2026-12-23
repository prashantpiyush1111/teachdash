# Tasks

## 1. Failing tests

- [x] 1.1 Add `plans` to the tables `ApiTest.cleanDatabase` keeps, add `head` to `TestClient`; verify the backend test sources compile
- [x] 1.2 Write one test per scenario (`plans/R1-S1`..`R1-S4`, `plans/R2-S1`..`R2-S4`) as design D4 says; verify `scripts/check-scenario-coverage.sh` passes
- [x] 1.3 Add a `STUB` controller answering 501 for `GET /api/plans`, with no `SecurityConfig` rule; run the new tests before the migration exists and record that they are red
- [x] 1.4 Add `V43__plans.sql` (design D1); run the new tests again and record that R1 is green and R2 is red, each R2 test at its THEN
- [x] 1.5 Write `.agents/reports/plans-catalog/stubs.md` (the stub and the migration) with both runs; verify both are listed in the PR description

## 2. Read endpoint (backend)

Starts after the tests are approved in the PR (hard stop).

- [x] 2.1 Add `Plan`, `PlanRepository` and `PlanService` (design D2); verified by R2-S1 and R2-S2
- [x] 2.2 Replace the stub with `PlanController` and `PlanResponse`; verified by R2-S1, R2-S2 and R2-S4
- [x] 2.3 Add the `SecurityConfig` rule (design D3); verified by R2-S3 and R2-S4
- [x] 2.4 Run the full backend suite, `spotlessCheck` and `scripts/check-scenario-coverage.sh`; all pass

## 3. Before the code gate

- [x] 3.1 `git fetch` and check that `V43` is still newer than every migration on `origin/main`, else renumber and rerun the backend tests; do not merge `main` unless files conflict; verify with `scripts/check-migration-order.sh`
- [ ] 3.2 Before `pr-ready`, `git fetch` and verify that `V42__classes.sql` is on `origin/main`; if it is not, do not mark the PR ready and return to the main agent, which merges #913 first or decides on a renumbering (Flyway refuses an older version applied after a newer one, so the next deploy would not start)

## Workflow follow-up

- Code review gate.
- Archive in the same PR.
- Mark the PR ready for the final code owner review.
