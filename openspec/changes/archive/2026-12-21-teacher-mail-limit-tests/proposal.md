# Proposal

## Clarifications

Issue #790 (`teacher-mail-limit-tests`): scope the assignment check of the R16 tests to the student and teacher, and fix archived task wording. Low follow-ups from the final-review round of #521 (PR #783): `.agents/reports/mail-links-students/reviewer-8.md` F3 and `spec-critic-5.md` F8. Tooling change, `skip_specs: true`: no spec deltas, no scenarios, no `frontend/` change, no migration.

Decided by the orchestrator in the unattended run on the engineer's delegation (easiest to undo):

1. **Route.** `skip_specs: true`. Only a test file and archived wording change; no product behaviour; nothing under `backend/src/main`, `frontend/src` or migrations. Each task says how it is proven; proofs go to the PR block "Proofs".
2. **No research angles.** The issue names the files and the reports.
3. **Test change.** In `backend/src/test/java/com/teachdash/enrolment/api/TeacherMailLimitSmtpModeTest.java` the helper `assignmentCount()` counts all `teacher_students` rows. R16-S1 and R16-S10 use counts scoped to the case instead (see `design.md`); the global helper is removed if unused. The THEN text of both scenarios stays; all checks of the two tests are scoped.
4. **Changed approved test.** This changes an approved test: logged under "Engineer must look" (changed approved test). A fresh `reviewer` checks the test diff against R16-S1 and R16-S10 in `openspec/specs/student-enrolment/spec.md` and must report no findings or a `closes` entry. The test class and the scenario coverage script stay green.
5. **Archived wording.** In `openspec/changes/archive/2026-12-18-mail-links-students/tasks.md`, tasks 5.1 and 5.2 say "R16-S1 to S9"; add that S10 came with task 5.5. Wording only, ticks kept.
6. **Other counts scoped too (spec-critic F1).** No count stays global in R16-S1 and R16-S10. Mail jobs (S1 and S10): count jobs whose payload `to` equals this test's email (unique per test via `address(...)`; jobs carry no teacher field, so the recipient is the tightest scope), expected 0 before and after, or equal before and after if 0 before cannot be asserted. Tokens (S1): count `one_time_tokens` with `issued_by` = the acting teacher (`teacherId`), equal before and after; tokens of a user with that email follow from `usersWithEmail == 0`. S10 keeps `tokenCount(student)`.
7. **Scope.** Limited to the issue. No migration. All review and critic findings are fixed in this PR; no follow-up issues unless truly out of scope.
8. **R16-S2 mail-job count scoped too (reviewer-1 F2).** Decided by the orchestrator in the unattended run on the engineer's delegation: the run rule is that review findings are fixed in this PR. R16-S2's global `mailJobs().size()` comparison is replaced by a count by recipient in the same way as S1 and S10. Deviation from the issue scope (S1 and S10 only); a changed approved test, logged under "Engineer must look".

## Why

"Not assigned", "no mail job" and "no token" are checked with global counts of whole tables, so a concurrent write in the same database could make R16-S1 and R16-S10 wrong. The archived tasks also say R16 runs to S9 while it runs to S10.

## What changes

- Two tests in `TeacherMailLimitSmtpModeTest` scope all their counts (assignments, mail jobs, tokens) to the case, not globally.
- Two archived task lines gain a note about S10.

## Impact

Test code and archived markdown only. No behaviour, API, schema or UI change.
9. **Mail-job count before the worker (code-gate-reviewer-1 F1).** A done or failed job has its payload erased to `{}`, so a count by payload `to` after `worker.runDue()` cannot see it. The recipient-scoped count is also taken after the call and before the worker runs; after the worker, `sentTo(email)` is empty and `callsTo(email)` is 0 (code-gate-reviewer-1 F1).
