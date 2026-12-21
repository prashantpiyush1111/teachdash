# Proposal

## Clarifications

Issue #790 (`teacher-mail-limit-tests`): scope the assignment check of the R16 tests to the student and teacher, and fix archived task wording. Low follow-ups from the final-review round of #521 (PR #783): `.agents/reports/mail-links-students/reviewer-8.md` F3 and `spec-critic-5.md` F8. Tooling change, `skip_specs: true`: no spec deltas, no scenarios, no `frontend/` change, no migration.

Decided by the orchestrator in the unattended run on the engineer's delegation (easiest to undo):

1. **Route.** `skip_specs: true`. Only a test file and archived wording change; no product behaviour; nothing under `backend/src/main`, `frontend/src` or migrations. Each task says how it is proven; proofs go to the PR block "Proofs".
2. **No research angles.** The issue names the files and the reports.
3. **Test change.** In `backend/src/test/java/com/teachdash/enrolment/api/TeacherMailLimitSmtpModeTest.java` the helper `assignmentCount()` counts all `teacher_students` rows. R16-S1 and R16-S10 use a count scoped to the case instead (see `design.md`); the global helper is removed if unused. The THEN text of both scenarios stays; the assertions are scoped to this teacher (S1) and this teacher and student (S10); the THEN text stays.
4. **Changed approved test.** This changes an approved test: logged under "Engineer must look" (changed approved test). A fresh `reviewer` checks the test diff against R16-S1 and R16-S10 in `openspec/specs/student-enrolment/spec.md` and must report no findings or a `closes` entry. The test class and the scenario coverage script stay green.
5. **Archived wording.** In `openspec/changes/archive/2026-12-18-mail-links-students/tasks.md`, tasks 5.1 and 5.2 say "R16-S1 to S9"; add that S10 came with task 5.5. Wording only, ticks kept.
6. **Other global counts stay (spec-critic F1).** The other global counts in R16-S1 and R16-S10 (`one_time_tokens` in S1, `mailJobs().size()` in S1 and S10) stay unchanged. Reason: issue #790 and the reviewer finding it carries name only the assignment check; this change stays in the issue scope because #584 changes R16 tests next; in S1 no student exists, so a token count cannot be scoped to it. Undo: scope them in a later change.
7. **Scope.** Limited to the issue; #584 later touches R16 tests. No migration. All review and critic findings are fixed in this PR; no follow-up issues unless truly out of scope.

## Why

"Not assigned" is checked with a global count of all `teacher_students` rows, so a concurrent write to that table in the same database could make R16-S1 and R16-S10 wrong. The archived tasks also say R16 runs to S9 while it runs to S10.

## What changes

- Two tests in `TeacherMailLimitSmtpModeTest` check the assignment for the case, not globally.
- Two archived task lines gain a note about S10.

## Impact

Test code and archived markdown only. No behaviour, API, schema or UI change.
