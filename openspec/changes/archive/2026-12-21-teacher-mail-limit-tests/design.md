# Design

## Context

Constitution section 2: a test proves its scenario's THEN, not more or less. Section 7: the smallest change. The tests extend `SmtpModeTest`; `teacher()` already stores the acting teacher's id in the field `teacherId`.

## Decisions

### Scoped assignment check

- R16-S10: the student exists and has no teacher. The check counts `teacher_students` rows for this teacher and this student: expected 0 before the call and 0 after. Equal before and after is not enough on its own; the pair must have no row.
- R16-S1: the student does not exist, so no pair is possible. The check counts the acting teacher's rows (`teacher_id = teacherId`): equal before and after (the two `spend` students stay). The existing `usersWithEmail(email) == 0` check stays and covers "no student with that email".
- The helper is a private method taking the teacher id (and the student id for S10) with a named parameter query, in the style of `usersWithEmail`. The implementer picks the exact signature from the test support. `assignmentCount()` is removed if no test uses it.
- The THEN comments of both scenarios stay as they are; all checks of the two tests are scoped (see below).

### Other counts scoped

- Mail jobs, S1 and S10: `mailJobs().size()` before/after is replaced by a count of mail jobs whose payload `to` (`JobRows.Row.payload()` is a `JsonNode`; `MailService` writes `payload.to`) equals this test's email. The email is unique per test via `address(...)`, so expected 0 before and after; if 0 before cannot be asserted, equal before and after. Jobs carry no teacher field, so the recipient is the tightest scope.
- Tokens, S1: the global `one_time_tokens` count is replaced by a count of tokens with `issued_by` = `teacherId` (column added in V6, not null since V7), equal before and after. Tokens of a user with that email are 0 because `usersWithEmail == 0`; the `issued_by` count is the real check.
- Tokens, S10: `tokenCount(student)` stays.
- Mail jobs, S2: the global `mailJobs().size()` before/after comparison is replaced by `jobsFor(email)` before/after (same delta, none), reviewer-1 F2.
- No count stays global in R16-S1 and R16-S10.
- Timing of the mail-job count (code-gate-reviewer-1 F1): `jobsFor(email)` is also taken right after the call and before `worker.runDue()`. A done or failed job has its payload erased to `{}` (`MailSendHandler.erasePayload()`, `JobRepository.markDone/markFailed`), so a count by payload `to` after the worker cannot see it. After the worker, no send to the address is asserted with `sender.sentTo(email)` empty and `sender.callsTo(email) == 0`, so a failed attempt is caught too.

### Archived wording

Tasks 5.1 and 5.2 of `openspec/changes/archive/2026-12-18-mail-links-students/tasks.md` keep "R16-S1 to S9" and add a short note that R16-S10 came with task 5.5. Ticks and all other text stay.

## Risks

None for behaviour. The test is an approved test; the change is reviewed by a fresh `reviewer` against R16-S1 and R16-S10 (proposal, decision 4).
