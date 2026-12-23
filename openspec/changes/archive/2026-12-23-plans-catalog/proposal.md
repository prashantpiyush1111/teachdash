# Proposal

## Clarifications

Issue #458. The issue text is the scope. The engineer delegated all gates and questions of this run to the main agent. "Source" says where an answer comes from: "issue" is fixed by the issue; "MA" is "decided by the main agent on the engineer's delegation".

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | Scope? | Backend only, new capability `plans`, R1-R2. No `PlanService.limitsOf`, no assignment, no CRUD. | issue |
| 2 | Migration number? | `V43__plans.sql`. `V42` is held by `class-create` (PR #913), which merges first. The gap is allowed: `scripts/check-migration-order.sh` checks names, duplicates and "newer than main" only, so #913 goes first. Before `pr-ready`, `V42__classes.sql` must be on `origin/main`; if it is not, the orchestrator does not mark the PR ready and returns to the main agent, which merges #913 first or decides on a renumbering. Reason: Flyway refuses an older version applied after a newer one, so the next deploy would not start. | MA |
| 3 | Ranks? | 1 `free`, 2 `standard`, 3 `pro`; the issue gives no rank numbers. | MA |
| 4 | Role rule? | In `SecurityConfig`, next to the other role rules: `/api/plans` and `/api/plans/**`, all methods, `hasAnyRole` ADMIN, TEACHER, before `anyRequest().authenticated()`. So a student gets 403 also for a sub path or another method. No `@PreAuthorize`: method security is not used. | MA |
| 5 | Cache? | The platform's default `Cache-Control` with `no-store` (Spring Security default headers), no own header. The test asserts it contains `no-store`. | MA |
| 6 | What does the database hold? | Primary key `code`; unique `rank`; `rank > 0`; each limit `> 0`; all columns not null; check `is_default = (rank = 1)`, which with the unique rank gives at most one default, the lowest rank. That a default exists at all is not held by the database; a test on the exact list proves it. Rejected: a partial unique index on `is_default` (does not tie the default to the lowest rank), a trigger (too much for three rows). | MA |
| 7 | How is "`free` keeps today's limits" tested? | It reads `teachdash.media.quota-bytes` and the teacher daily token limit through the application's main configuration without environment variables and without the test profile (pattern: `LlmLimitPropertiesTest`), never a copied number. An operator's override by environment is not compared. | MA |
| 8 | Caching in the application? | None: the table is read at every request. | MA |
| 9 | Test clean-up? | `ApiTest.cleanDatabase` truncates every table except `flyway_schema_history` and `languages`; `plans` is added to the exclusion (existing test support, weakens nothing). So tests leave the table unchanged: constraint probes run in a transaction that is always rolled back and assert the constraint. | MA |
| 10 | Red step? | The database scenarios are red only before the migration exists. Pass 1: tests, run (red), migration, run again (R1 green, R2 red). Both runs are recorded. | MA |
| 11 | Research? | No research agent: the orchestrator read the code; the `languages` package is the pattern. | MA |
| 12 | Open PRs? | #925 and #924 are frontend; #913 adds `schedule`, `V42` and touches `ApiExceptionHandler` only. None touches `plans`. | MA |

## Research angles

The main agent agreed, on the engineer's delegation, that no research agent was needed (row 11). The `languages` package is the pattern for a small seeded catalogue (it caches at start, this change does not).

## Why

Teachers will be assigned tiers that limit students, media and AI tokens (#459). The tiers and their numbers need one place, and the admin and teachers need to read them (#516, #517).

## What Changes

- New table `plans` with three seeded rows `free`, `standard`, `pro` (migration `V43`), and database constraints that keep it valid (R1).
- `GET /api/plans` for admin and teacher (R2). Read-only. Tier names are not returned: the frontend shows names from i18n keys by `code`.
- Changing a tier needs a migration.

## Out of scope

`PlanService.limitsOf` and tier assignment (#459), any create, edit or delete of tiers, names or descriptions of tiers, enforcing the limits, the frontend.

## Capabilities

### New Capabilities
- `plans`: the catalogue of tiers and their limits: the seeded table and who reads it.

### Modified Capabilities

None.

## Impact

- Database: one new table, no change to existing ones.
- API: one new endpoint, `GET /api/plans`.
- Code: new package `com.teachdash.plans`, one rule in `SecurityConfig`.
- Tests: `plans` joins the tables `ApiTest.cleanDatabase` keeps.
