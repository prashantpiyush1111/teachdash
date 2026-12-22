# Proposal

## Clarifications

Issue #829. The engineer's answers (2026-12-22, his own):

- E1. No Maven Central mirror (a new external service is not allowed).
- E2. No new third-party GitHub Action; only the actions the workflows already use.
- E3. Scope: a longer back-off between the tries and a better Gradle dependency cache hit rate, in "Resolve dependencies" (`backend`) and "Build the backend jar" (`e2e`).

Each of the following was decided by the main agent on the engineer's delegation (2026-12-22):

- A1. Cache design: `cache-provider: external`; every job that runs Gradle restores the cache; only `format` on `main` saves it, after a successful full resolve; no `needs` change, no manual deletion. Reason: today's single key holds what `format` needed. Undo: revert the PR.
- A2. **For the engineer to look at (reads E2).** `actions/cache/restore` and `actions/cache/save` count as an action already in use, only at the same repository and pinned SHA as `actions/cache` in `ci.yml`; no other action. Reason: sub-paths of a first-party repository already pinned, so no new code is trusted. Undo: revert the PR.
- A3. Back-off: 4 tries with waits of 60, 120 and 240 s, inside every job timeout. Gradle's unsupported retry properties are not used. Reason: today's three tries span about 70 s and all failed. Undo: change `CI_RETRY_WAITS`' default in the script.
- A4. Only output that shows a download error is retried; any other failure fails at once. Reason: today's loop also sleeps on compile errors. Undo: remove the filter from the script.
- A5. **For the engineer to look at (deviation from the issue).** `format` gets the retry too. Reason: it becomes the only cache writer and resolves everything, and it has no retry today. Undo: run its command without the script.
- A6. The retry is `scripts/ci-retry-download` with a test that uses a fake `gradlew`, run in the `coverage` job. Nothing under `scripts/flow/` changes. Reason: one tested place instead of three inline loops. Undo: revert the PR.
- A7. Old cache entries are not deleted; they expire on their own. Reason: the new key prefix never matches them. Undo: nothing to undo.

Decided by the main agent's orchestrator on the same delegation (unattended run, routine):

- O1. In each job the retried work is one call of the script, so the waits are spent at most once per step. The two-command `backend` step is one call that runs both commands. Reason: two calls would double the worst case. Undo: split the call.
- O2. The `format` timeout must hold the worst case. The estimate is about 16 minutes with slow failed tries (design, "Timeouts"), so its `timeout-minutes` goes from 10 to 20, the same as `backend` (changed from 15 after critic round 1). The other job timeouts stay. Undo: restore 10.
- O3. `format` does the full resolve only when the restore was not an exact hit (`cache-hit != 'true'`); on an exact hit it runs `spotlessCheck` only. The save step runs only on `main`, only on a non-exact hit and only after success. Reason: nothing new to save on an exact hit. Undo: revert the PR.

Critic round 1 (same delegation, routine) led to these changes: the wrapper download errors are retried; the test writes to stderr and has one case per pattern; a `ci` dispatch on the branch proves the `e2e` step before the merge; the offline proof copies only `caches` and `wrapper`; the post-merge check compares step times; `gradle.properties` is in the cache key; O2 is 20 minutes.

Research angles (chosen by the orchestrator, unattended run):

- R1, cache. The cache does not miss; it hits an entry with the wrong content (see "Why"). Chosen: the external provider with restore and save steps (A1). Rejected: keeping the `basic` provider with `format` as its only writer (needs a manual cache deletion, and a partial entry can stick); a separate `deps` warm-up job (adds 20-30 s to every run).
- R2, retry. Sonatype publishes no window length for its blocks and says not to retry harder. Twelve failed steps in 11 runs: all 36 tries failed on `spring-boot-dependencies-4.1.2.pom`, within about 68 s from first to last try. Chosen: A3 and A4.

## Why

`main` and pull request runs go red before anything compiles: Maven Central answers `429 Too Many Requests` and all three tries fail (issue #829, also #814 and #828).

Confirmed: the Gradle cache hits but holds the wrong content. `setup-gradle` with `cache-provider: basic` uses one key for all jobs, built from the Gradle files, with no restore keys. `format` runs only `spotlessCheck`, finishes first and saves that key; the other jobs then cannot save it, and an exact hit is never saved again (main run 50315719734, entry of 193.8 MB). In the failed jobs of all four runs named in the issue the restore was an exact hit, followed by the 429.

Inferred, not confirmed:

- Green jobs also download the application dependencies on every run.
- The block is per runner IP (sibling jobs passed at the same time; re-runs on new runners passed later).
- Waiting on the same runner helps at all: no run shows it, and all 36 tries failed.

The cache is therefore the main fix and the back-off a second line.

## What Changes

- `backend`, `e2e` and `format` stop using the `basic` cache of `setup-gradle` and restore one Gradle cache with `actions/cache/restore`, with a prefix fallback.
- `format` becomes the only writer: on a non-exact hit it resolves everything the three jobs need, and on `main` it saves the cache.
- A new `scripts/ci-retry-download` runs the Gradle call of each of the three jobs with 4 tries and waits of 60, 120 and 240 s, only for download errors.
- `scripts/test-ci-retry-download.sh` runs in `coverage`; both scripts join its shellcheck list.
- The `format` job timeout goes from 10 to 20 minutes.

## Capabilities

### New Capabilities

None. This is a tooling change with `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- `.github/workflows/ci.yml`, `scripts/ci-retry-download`, `scripts/test-ci-retry-download.sh`.
- No product code, API, migration or new dependency. `actions/cache/restore` and `/save` run at the SHA of `actions/cache` already pinned (A2).

Known limits:

- The first `main` run after the merge is still cold, and so are pull request runs until it has saved the entry.
- A pull request that changes Gradle files downloads the difference on each push, since only `main` saves.
- A block longer than about 7 minutes (the sum of the waits) still fails.
- A download error worded differently from the matched patterns is not retried. The wording of a plugin or formatter resolution failure is not confirmed; the wrapper's wording comes from its source, not from a CI log.

## Out of scope

- A Maven Central mirror (E1) and any new third-party action (E2).
- Deleting old cache entries (A7).
- Gradle runs outside `ci.yml` (`backend/Dockerfile`, local builds).
- `scripts/flow/flake` and anything else under `scripts/flow/`.
- A separate warm-up job and `needs` changes.
