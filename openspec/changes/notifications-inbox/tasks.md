# Tasks

## 1. Failing tests

One test per scenario with `@DisplayName("[<ID>] ...")`, in `com.teachdash.notifications`. Data is created directly or through existing endpoints.

- [ ] 1.1 Add the stubs, each marked `STUB`: the four endpoints answering 501, `Notifications.add` doing nothing, `NotificationType` and `NotificationPair`; verify the backend test sources compile
- [ ] 1.2 Write the database test `notifications/R3-S10` and run it before the migration exists (red); add `V47__notifications.sql` (design D1), check that `V47` is free on `origin/main`, and run it again (green); record both runs
- [ ] 1.3 Write the producer tests `notifications/R1-S1`..`R1-S4`; verify each fails at its THEN
- [ ] 1.4 Write the producer tests `notifications/R1-S5`..`R1-S9`; verify each fails at its THEN
- [ ] 1.5 Write the read tests `notifications/R2-S1`..`R2-S6`; verify each fails at its THEN
- [ ] 1.6 Write the marking tests `notifications/R3-S1`..`R3-S5`; verify each fails at its THEN
- [ ] 1.7 Write the tests `notifications/R3-S6`..`R3-S9` of the end of an assignment and the races; run them without and with the migration and record which are green only through the cascade (`R3-S6`, `R3-S7`, `R3-S8` are expected to be); `R3-S9` fails at its THEN
- [ ] 1.8 Verify `scripts/check-scenario-coverage.sh` passes and `spotlessCheck` is clean; write `.agents/reports/notifications-inbox/stubs.md` (stubs, migration, the runs) for the PR description

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP

## 3. Production code (backend)

- [ ] 3.1 `NotificationRepository` and `Notifications.add` with mandatory transaction, clock and jsonb `params` (design D2); verified by `notifications/R1-S6` (outside a transaction) and `R2-S5`
- [ ] 3.2 `LessonAccessRepository` reports the newly opened rows and `LessonAccessService` adds the notifications in the three open methods (design D3); verified by `notifications/R1-S1`..`R1-S9`
- [ ] 3.3 List and unread count: repository queries, service, `NotificationController` and records in place of the GET stubs; verified by `notifications/R2-S1`..`R2-S6`
- [ ] 3.4 Mark one and read all in place of the POST stubs (design D5); verified by `notifications/R3-S1`..`R3-S5`
- [ ] 3.5 The ordered deletes and their calls in `AssignmentEnding.end` and `endAll` (design D4); verified by `notifications/R3-S6`..`R3-S10`
- [ ] 3.6 Check that no `STUB` is left; run the full backend suite, `spotlessCheck` and `scripts/check-scenario-coverage.sh`; all pass with no existing test changed

## 4. Before the code gate

- [ ] 4.1 `git fetch` and check that `V47` is still free and newer than every migration on `origin/main`, else renumber and rerun the backend tests; do not merge `main` unless files conflict; verify with `scripts/check-migration-order.sh`
- [ ] 4.2 Before `pr-ready`, verify that `V44`, `V45` and `V46` (#941, #966, #974) are on `origin/main`; if not, do not mark the PR ready and return to the main agent (design D1)
- [ ] 4.3 Put the "LOOK" rows of the proposal (4 and 7) into the PR block "Decisions to check"; verify in the PR description

## Workflow follow-up

- Code review gate.
- Archive in the same PR.
- Mark the PR ready for the final code owner review.
