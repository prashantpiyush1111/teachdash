# Proposal: students-invite-state

## Clarifications

Issue #582. The run is unattended; every gate and question is delegated to the main agent. Items 1-6 are the engineer's decisions (the issue's Decisions section, as written); D1-D7 were decided by the main agent on the engineer's delegation (unattended run).

Engineer's decisions:

1. `hasPassword` is a boolean, not an account state enum: the UI needs one badge (#583 ui-students-invite-state), and a deactivated student is already `active: false`.
2. R15 (native language in student data) is not modified: it is about `nativeLanguage` only.
3. Teacher scoping is that of `student-enrolment` R2: teacher B asking for teacher A's student gets 404 on the list (the student is absent), the details and the `PATCH`.
4. `student-enrolment` R2 is 504 characters on main and `openspec validate --strict` fails on a MODIFIED requirement over 500: R2 is shortened below 500 by moving detail into scenarios, with no behaviour change and every scenario ID (R2-S1 to R2-S13) kept.
5. No migrations.
6. Only the reserved R range is used: the only requirement touched is `student-enrolment` R2 (MODIFIED); there is no new requirement.

Research (agreed by the orchestrator, unattended; facts from the code and the specs):

- R2 is at `openspec/specs/student-enrolment/spec.md`, scenarios R2-S1 to R2-S13; the wording model for the flag is `accounts` R12 (teacher list shows whether a password is set).
- The password is set through `POST /api/password-links` (`{token, password}`). Registering a student who has no password and no teacher assigns that student (R1); a student with a password is refused with 409 `STUDENT_EXISTS`, so a student assigned through registration shows `false`; a student with a password who joins through a join link (R10) keeps it and shows `true`.
- `UserSummary` and `UserSummaryResponse` are shared by the three teacher endpoints and by three admin endpoints (`GET /api/admin/teachers/{id}/students`, `GET /api/admin/students/{id}/teachers`, `POST /api/admin/students/lookup`).

Decided by the main agent on the engineer's delegation (unattended run):

- **D1 PATCH answer.** The answer of `PATCH /api/teacher/students/{id}` carries `hasPassword`; it is stated in R2 with a scenario (R2-S14, R2-S15, R2-S19). R14 and R15 are not modified.
- **D2 Mapping.** A nullable `Boolean hasPassword` with `@JsonInclude(NON_NULL)` on the summary and its response, set only by the teacher paths (list, details, `PATCH`); see `design.md`.
- **D3 R2 length.** R2 with the new text stays below 500 characters (`validate --strict` proves it).
- **D5 Join link.** `assignExisting` assigns only passwordless students (`false`), but the R10 join-link path can assign a student who already has a password, who shows `true`; covered by R2-S22.
- **D4 Meaning.** `hasPassword` reflects `password_hash IS NOT NULL` only: issuing an invite or a reset link never clears it (a student with a password who gets a reset link stays `true`), and a deactivated student shows its real value, independent of `active` (as `accounts` R12).
- **D6 R2-S21 after the spec gate (tests phase).** The pass-1 reviewer (reviewer-1 F1) found that R2-S21 would pass vacuously in pass 1, so its test asserts that teacher B's own student, who has a password, shows `hasPassword` true. The GIVEN and THEN of R2-S21 now say so (a stricter THEN, nothing removed); the spec gate is requested again for that edit, with a spec-critic re-review. Undo: drop the clause and the assertion.
- **D7 R2-S20 passes in pass 1.** With the stub the flag is absent everywhere, so R2-S20 (no `hasPassword` on the admin endpoints) is green before pass 2; it is a regression guard that goes red if pass 2 leaks the flag into an admin response. The red count of pass 1 is 8 of 9 new tests. R2-S20 lives in `AdminEnrolmentTest` and calls all three admin endpoints there; `AdminStudentLookupTest` is not touched, since a second test with the same scenario ID would fail the coverage script.
- **D8 R2-S17 wording (code gate, code-gate-reviewer-1 F2).** The THEN said "the link response is 200", but issuing a reset link answers 201 (R12) and the test checks 201 for the issue and 200 for the use. The THEN now says "the reset-link response is 201"; the test comment follows. No behaviour change; the spec gate is requested again. Undo: revert the wording.
- **D9 R2-S14 PATCH assertions (code gate, code-gate-reviewer-1 F1).** The THEN says "the other fields are as before", but the test did not assert `id` and `timeZone` on the `PATCH` answer. The approved test gains those two assertions (stricter, nothing removed); a fresh `reviewer` checks the test diff and the tests gate is requested again as a re-approval. Undo: drop the two assertions.

## Why

With links by email (#417, #521) the teacher no longer holds the link and cannot see whether a student ever activated the account. The admin's teacher list shows the flag (`accounts` R12); the teacher's student list does not.

## What Changes

- `GET /api/teacher/students` (each item), `GET /api/teacher/students/{id}` and the answer of `PATCH /api/teacher/students/{id}` carry a boolean `hasPassword`.
- The admin responses that share the DTO do not carry it, and no entry in a student's list of teachers does; the student's own current-user data is unchanged.
- The hash is never read into a response and `hasPassword` is never logged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `student-enrolment`: R2 (fields gain `hasPassword`; shortened below 500 characters; scenarios R2-S14 to R2-S22 added, no new requirement).

## Impact

- Backend only: `UserSummary`, `UserSummaryResponse`, `TeacherStudentRepository`, `StudentLanguageService`. No migration, no new dependency, no frontend (#583 follows).
- Depends on #521 mail-links-students (merged).

## Out of scope

- The badge in the UI (#583), a state enum, any change to the admin responses, a flag for teachers or other roles, any change to how links are issued.
