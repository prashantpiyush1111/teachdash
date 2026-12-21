# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section and no test review task. Each task says how it is proven; proofs go to the PR block "Proofs". Nothing under `backend/src/main`, `frontend/` or migrations changes.

## 1. Test change

- [ ] 1.1 In `backend/src/test/java/com/teachdash/enrolment/api/TeacherMailLimitSmtpModeTest.java` replace the global `assignmentCount()` in R16-S10 with a count of `teacher_students` rows for this teacher and this student (0 before and after), and in R16-S1 with a count of the acting teacher's rows (equal before and after); also replace the global mail-job count in S1 and S10 with a count by recipient (payload `to` = the test's email) and the global token count in S1 with a count by `issued_by` = the acting teacher (design: Other counts scoped); remove `assignmentCount()` if unused; THEN comments unchanged (design: Scoped assignment check). Proof: the diff; `./gradlew test --tests '*TeacherMailLimitSmtpModeTest'` from `backend/` passes; `scripts/check-scenario-coverage.sh` passes.
- [ ] 1.2 A fresh `reviewer` checks the test diff against R16-S1 and R16-S10 in `openspec/specs/student-enrolment/spec.md`. Proof: the reviewer confirms S10 asserts 0 `teacher_students` rows for the (teacher, student) pair before the call (given) and after; S1 counts `teacher_students` by `teacher_id` of the acting teacher, equal before and after, with the existing `usersWithEmail == 0` check kept; mail jobs are counted by recipient in S1 and S10, S1 tokens by `issued_by` = the acting teacher, and no global count is left in the two tests; the global `assignmentCount()` helper is gone; the report has no findings or a `closes` entry; the changed approved test is logged under "Engineer must look".

## 2. Archived wording

- [ ] 2.1 In `openspec/changes/archive/2026-12-18-mail-links-students/tasks.md` tasks 5.1 and 5.2: add that R16-S10 came with task 5.5; wording only, ticks kept. Proof: the diff shows only those two lines changed.
