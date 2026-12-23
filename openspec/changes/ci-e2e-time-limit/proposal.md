# Split each e2e project into two shards to stay under the CI time limit

## Clarifications

Unattended run (orchestrator mode). Every decision below is "decided by the change-orchestrator in the unattended run on the engineer's delegation; the engineer was not asked". Source: `.agents/reports/ci-e2e-time-limit/clarify.md`.

1. `shard: [1, 2]` as a second matrix axis for all 3 projects, with `--shard="$SHARD/2"`; the 20 min step limit and the 35 min job limit are kept. This differs from the main agent's preference (phone-safari only): desktop-chromium reached 16.9 min, where phone-safari was a day of merges ago, so the goal (a clear margin for the e2e jobs) needs it too. The full axis is also the smallest diff: one line, no list of special cases, the same form as `backend`; `include` still adds `browsers` by project.
2. Rejected: a higher limit, phone-safari only, more workers, `fullyParallel` (reasons in design.md).
3. Cost accepted: 3 more jobs with 2.5 to 4.1 min of setup each, about 10 runner minutes per `main` run; public repo, standard runner, no charge. 6 e2e jobs instead of 3 means more exposure to infrastructure failures (0 in the last 54 jobs).
4. The artifact name gets the shard. The browser cache key stays per project: both shards read the same content; if both miss, one save wins and the other only warns.
5. Job names become `e2e (phone-safari, 1)`. `ci-ok` and `main-red` use `needs.e2e.result` (the whole matrix). The ruleset requires only `ci-ok`. No flow script reads an e2e job name; `main-red` makes the issue title from it (`main red: e2e phone-safari 1 Run Playwright`). Open issues with the old titles (#788, #875, #876, #839, #842, #838, #814) get no new comments; the main agent decides about them. No change in `scripts/flow`.
6. `CONTRIBUTING.md`: one sentence about the two shards.
7. No test skipped, retried or changed. No new action, permission, service, dependency or runner size.
8. #817 stays open after the merge (unproven flaky tests). `pr-draft` writes `Closes #817`; the main agent watches it.
9. No open PR touches `.github/` (checked 2026-12-23).

## Research

The source records measurements by the change-orchestrator and no separate research angle (`gh api`, `main` at c3a2e64c, 2026-12-23):

- "Run Playwright" step (limit 20 min), 18 finished non-PR runs: phone-safari 12.7 to 19.4 min plus two timeouts at 20.2 (51272682515, 51291997004), last 16.0 (51304595558); desktop-chromium 10.1 to 16.9, last 14.6; phone-chrome 8.2 to 12.3, last 12.3.
- The same suite varies about 1.5x by runner: desktop-chromium 16.9 (51257958329) and 11.0 (51270525517) an hour apart.
- Steps before Playwright take 2.5 to 4.1 min per job. In 54 e2e jobs no step other than "Run Playwright" failed.
- The timed out run 51291997004 had no failed test.

## Why

Issue #817: the e2e step of `main` runs into its 20 min limit (two phone-safari timeouts), so `main` goes red with no failed test, and desktop-chromium is close behind. This is PR 3 of the issue.

## What changes

- Job `e2e` in `.github/workflows/ci.yml` runs each of the 3 projects in 2 shards (6 jobs).
- One sentence in `CONTRIBUTING.md` says so.

## Out of scope

Time limits, workers, `playwright.config.ts`, any test, `ci-ok`, `main-red`, `scripts/flow` and the open `main red` issues.

## Impact

CI and docs only (`skip_specs: true`). No capability, backend, frontend, migration or dependency change, no product behaviour.
