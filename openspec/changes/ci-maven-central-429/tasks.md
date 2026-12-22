# Tasks

Tooling change (`skip_specs: true`): no failing tests section and no test review stop. Each task says how its part is proven; the results go to the PR block "Proofs".

## 1. Retry script

- [ ] 1.1 Add `scripts/ci-retry-download` and `scripts/test-ci-retry-download.sh` (both executable) as design "`scripts/ci-retry-download`" and "The test" say. Proven by: the test run locally, output pasted (N = 0, 1, 3, 4 failures with the real log text, the compile failure with exactly one call, the default waits 60/120/240).
- [ ] 1.2 In the `coverage` job of `.github/workflows/ci.yml`, run the test after `scripts/test-scenario-coverage.sh` and add both scripts to the shellcheck list. Proven by: the PR's `coverage` job passes both steps.

## 2. Workflow cache and retries

- [ ] 2.1 In `backend`, `e2e` and `format`: `cache-provider: external` and the identical restore step of design "One restore step". Proven by: the three blocks compared in the diff; the PR's `backend` and `format` logs show the "External Caching" line and a restore with the same `gradle-v1-` key.
- [ ] 2.2 In `backend` and `e2e`, replace the retry loops by one script call each (design, "`scripts/ci-retry-download`"). Proven by: the PR's `backend` jobs pass; the commands of both steps pass offline in 3.1.
- [ ] 2.3 In `format`: the step of design "`format` is the only writer" with its comment on writer drift, the daemon stop and save steps, and `timeout-minutes: 15`. Proven by: the PR's `format` job passes, its log shows the full resolve on the miss and the stop and save steps as skipped.

## 3. Proof of writer coverage

- [ ] 3.1 With a JDK 25 (none was installed on this host at drafting time: a temporary one, or the `eclipse-temurin:25-jdk` image; no Testcontainers, no compose) and an empty temporary `GRADLE_USER_HOME`: run the writer command in one fresh copy of `backend/`; then, each in another fresh copy (so no task is up to date) and with `--offline` on every `./gradlew` call, run the `backend` commands, the `e2e` command and `spotlessCheck` against that home. All must succeed. Proven by: the commands and their results in the PR block.

## 4. Proofs block

- [ ] 4.1 Write the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`): 1.1-3.1, the link to the PR run, what cannot be proven before the merge and the post-merge check of design "Migration" as a note without a checkbox. Proven by: the block in the PR.

## Workflow follow-up

- [ ] Code review gate
- [ ] Archive the change in the same PR
- [ ] Mark the PR ready for the final code owner review
