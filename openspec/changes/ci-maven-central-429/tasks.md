# Tasks

Tooling change (`skip_specs: true`): no failing tests section and no test review stop. Each task says how its part is proven; the results go to the PR block "Proofs".

## 1. Retry script

- [x] 1.1 Add `scripts/ci-retry-download` and `scripts/test-ci-retry-download.sh` (both executable) as design "`scripts/ci-retry-download`" and "The test" say. Proven by: the test run locally, output pasted (the fake writes to stderr; N = 0, 1, 3, 4 failures with the real log text; one case per Gradle and wrapper pattern, its line matching only that pattern; the compile failure with exactly one call; the default waits 60/120/240).
- [x] 1.2 In the `coverage` job of `.github/workflows/ci.yml`, run the test after `scripts/test-scenario-coverage.sh` and add both scripts to the shellcheck list. Proven by: the PR's `coverage` job passes both steps.

## 2. Workflow cache and retries

- [x] 2.1 In `backend`, `e2e` and `format`: `cache-provider: external` and the identical restore step of design "One restore step". Proven by: the three blocks compared in the diff; the PR's `backend` and `format` logs show the "External Caching" line and a restore with the same `gradle-v1-` key.
- [x] 2.2 In `backend` and `e2e`, replace the retry loops by one script call each (design, "`scripts/ci-retry-download`"). Proven by: the PR's `backend` jobs pass; the commands of both steps pass offline in 3.1; the `e2e` step passes on a runner in 3.2.
- [x] 2.3 In `format`: the step of design "`format` is the only writer" with its comment on writer drift, the daemon stop and save steps, and `timeout-minutes: 20`. Proven by: the PR's `format` job passes, its log shows the full resolve on the miss and the stop and save steps as skipped.

## 3. Proofs of the whole change

- [x] 3.1 With a JDK 25 (none was installed on this host at drafting time: a temporary one, or the `eclipse-temurin:25-jdk` image; no Testcontainers, no compose) and an empty temporary `GRADLE_USER_HOME`: run the writer command in one fresh copy of `backend/`, stop the daemon, and copy only `caches` and `wrapper` of that home into a new empty one, as CI carries only these between jobs; then, each in another fresh copy (so no task is up to date) and with `--offline` on every `./gradlew` call, run the `backend` commands, the `e2e` command and `spotlessCheck` against the new home. All must succeed. Proven by: the commands and their results in the PR block.
- [x] 3.2 Before the code gate, with the branch pushed, dispatch `ci` on it (`gh workflow run ci.yml --ref ci-maven-central-429`; agents do not push, the pushing agent does it first). Proven by: the run link, the "Build the backend jar" step of all three `e2e` jobs passed, and nothing saved (the stop and save steps of `format` skipped, `gh cache list --key gradle-v1- --ref refs/heads/ci-maven-central-429` empty).

## 4. Proofs block

- [x] 4.1 Write the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`): 1.1-3.2, the links to the PR run and the dispatched run, what cannot be proven before the merge and the post-merge check of design "Migration" as a note without a checkbox. Proven by: the block in the PR.

## Workflow follow-up

- [ ] Code review gate
- [ ] Archive the change in the same PR
- [ ] Mark the PR ready for the final code owner review
