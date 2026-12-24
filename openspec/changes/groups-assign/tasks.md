# Tasks

## 1. Failing tests

- [ ] 1.1 Add migration `V45__group_courses.sql` (design D1), renumbering if `origin/main` already has a `V45`; verify the context starts on a fresh database
- [ ] 1.2 Add stubs returning 501, marked `STUB`, for `PUT`, `DELETE` and `GET` of the group's courses and of a course's lessons and access (design D2); `addMember` stays as it is. Verify each of the six paths answers 501 to a teacher
- [ ] 1.3 Add `ApiTest` helpers that insert and read group course and lesson records directly; verify the tests compile
- [ ] 1.4 Write `groups/R4-S1` to `R4-S8` in `groups/api/GroupCoursesTest`, one test per scenario with the ID in `@DisplayName` and `// given`, `// when`, `// then`; WHEN only captures responses
- [ ] 1.5 Write `groups/R5-S1` to `R5-S8` in `groups/api/GroupLessonAccessTest`, same rules
- [ ] 1.6 Write `groups/R6-S1` to `R6-S5` in `groups/api/GroupMembershipAccessTest` and `groups/R2-S10` in `groups/api/DeleteGroupTest`, same rules
- [ ] 1.7 Write `groups/R4-S9`, `R4-S10`, `R5-S9`, `R5-S10`, `R6-S6` (with `HeldLock`) and `R6-S7` (with `Parallel`) in `groups/api/GroupAccessRaceTest`, same rules (design D5)
- [ ] 1.8 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify coverage passes and each new test fails at its THEN step. `groups/R2-S10`, `R4-S6` (the schema cascades) and `R6-S2` (an add that applies nothing) are expected to pass already; report any other that does, with the reason
- [ ] 1.9 List the stubs and `V45` in `.agents/reports/groups-assign/stubs.md` for the PR description

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Courses of a group (backend)

- [ ] 3.1 Add the queries and records for group courses and replace the three course stubs (design D2-D4); verify `GroupCoursesTest` (without R4-S2 and R4-S3, which need the lesson endpoints of group 4) and R4-S9 and R4-S10 in `GroupAccessRaceTest` pass

## 4. Lessons open for a group (backend)

- [ ] 4.1 Add the lesson record queries and replace the three lesson stubs (design D2-D4); verify `GroupCoursesTest`, `GroupLessonAccessTest` and the R4 and R5 tests of `GroupAccessRaceTest` pass and no `STUB` is left in `groups`

## 5. Joining a group (backend)

- [ ] 5.1 Make `addMember` apply the group's courses and open lessons (design D3); verify `GroupMembershipAccessTest`, `GroupAccessRaceTest` and the existing `GroupMembersTest` and `GroupMembersCleanupTest` pass

## 6. Verification (backend)

- [ ] 6.1 Run `./gradlew cleanTest test`, `./gradlew spotlessCheck` and `scripts/check-scenario-coverage.sh`; verify they pass and the approved tests are unchanged
- [ ] 6.2 `git fetch` and compare the migration number with `origin/main`; renumber and rerun the backend tests if `V45` is taken

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the code is approved in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test; extend the Purpose of `openspec/specs/groups/spec.md` to name group courses and lessons.
- Mark the PR ready for the final code owner review.
