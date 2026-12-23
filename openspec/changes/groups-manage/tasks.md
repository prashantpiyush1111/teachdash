# Tasks

## 1. Failing tests

- [ ] 1.1 Add migration `V41__student_groups.sql` (design D1), renumbering if `origin/main` already has a `V41`; verify the application context starts on a fresh database in `./gradlew test`
- [ ] 1.2 Add stubs returning 501, marked `STUB`, for `POST`, `GET` (list and one), `PATCH` and `DELETE` under `/api/teacher/groups` and for `PUT` and `DELETE` of `/api/teacher/groups/{id}/students/{studentId}` (design D2); no listener in this pass. Verify each path answers 501 to a teacher
- [ ] 1.3 Add `ApiTest` helpers that insert a group and a membership directly and read the stored group and membership rows with `teacher_id` and `created_at` (design D8); verify the tests compile
- [ ] 1.4 Write one test per scenario `groups/R1-S1` to `R1-S15` in `groups/api/CreateGroupTest` and `ReadGroupsTest`, with the ID in `@DisplayName` and `// given`, `// when`, `// then`; the WHEN step only captures responses, so each test fails in THEN
- [ ] 1.5 Write one test per scenario `groups/R2-S1` to `R2-S9` in `RenameGroupTest` and `DeleteGroupTest`, same rules
- [ ] 1.6 Write one test per scenario `groups/R3-S1` to `R3-S13` in `GroupMembersTest` and `GroupMembersCleanupTest`, same rules; student removal and teacher deactivation use the existing endpoints, and the races use `Parallel`
- [ ] 1.7 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify coverage passes and each new test fails at its THEN step, not in setup. Report any test that passes against the stubs, with the reason (the security checks and the `V41` cascades run without the implementation)
- [ ] 1.8 List the stubs (temporary) and the migration `V41` (permanent) in `.agents/reports/groups-manage/stubs.md` for the PR description

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation

- [ ] 3.1 Add `GroupRepository` and the domain records in `com.teachdash.groups` (design D2, D5): list with counts in one statement, members in order, all queries scoped by `teacher_id`; verify the ordering and count tests pass once wired
- [ ] 3.2 Add `GroupService` create, list, read, rename and delete with the request and response records, the property `teachdash.groups.max-per-teacher=50` and the duplicate translation (design D3, D4); replace those stubs; verify R1 and R2 tests pass
- [ ] 3.3 Add add and remove of members with `teachdash.groups.max-members=30` (design D3) and `GroupDeactivationListener` (design D6); replace the remaining stubs; verify R3 tests pass and no `STUB` is left in `groups`
- [ ] 3.4 Check that no group or student name is logged (constitution section 5); verify by reading the new code
- [ ] 3.5 Run `./gradlew cleanTest test`, `./gradlew spotlessCheck` and `scripts/check-scenario-coverage.sh`; verify they pass and the approved tests are unchanged
- [ ] 3.6 `git fetch` and compare the migration number with `origin/main` (and PR #913); renumber and rerun the backend tests if `V41` is taken

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the code is approved in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
