# Design

## Context

Constitution section 2: a test proves its scenario's THEN, not more or less. Section 7: the smallest change. The tests extend `SmtpModeTest`; `teacher()` already stores the acting teacher's id in the field `teacherId`.

## Decisions

### Scoped assignment check

- R16-S10: the student exists and has no teacher. The check counts `teacher_students` rows for this teacher and this student: expected 0 before the call and 0 after. Equal before and after is not enough on its own; the pair must have no row.
- R16-S1: the student does not exist, so no pair is possible. The check counts the acting teacher's rows (`teacher_id = teacherId`): equal before and after (the two `spend` students stay). The existing `usersWithEmail(email) == 0` check stays and covers "no student with that email".
- The helper is a private method taking the teacher id (and the student id for S10) with a named parameter query, in the style of `usersWithEmail`. The implementer picks the exact signature from the test support. `assignmentCount()` is removed if no test uses it.
- The THEN comments of both scenarios stay as they are; the assertions are scoped to this teacher (S1) and this teacher and student (S10); the THEN text stays.

### Not changed

The other global counts in R16-S1 and R16-S10 (`one_time_tokens` in S1, `mailJobs().size()` in S1 and S10) stay: the issue names only the assignment check, #584 changes R16 tests next, and in S1 no student exists, so a token count cannot be scoped to it. They can be scoped in a later change.

### Archived wording

Tasks 5.1 and 5.2 of `openspec/changes/archive/2026-12-18-mail-links-students/tasks.md` keep "R16-S1 to S9" and add a short note that R16-S10 came with task 5.5. Ticks and all other text stay.

## Risks

None for behaviour. The test is an approved test; the change is reviewed by a fresh `reviewer` against R16-S1 and R16-S10 (proposal, decision 4).
