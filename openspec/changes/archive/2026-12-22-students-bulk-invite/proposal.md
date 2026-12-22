# Proposal: students-bulk-invite (#584)

## Clarifications

Questions asked and answers. "Main agent" means decided by the main agent on the engineer's delegation (unattended run).

1. **Requirement numbers.** The issue reserves R16-R17, which is stale: R16 is on main since #521 (teacher mail budget). Decided (engineer): the new requirements are `student-enrolment` R17 (per-line adding) and R18 (request rules). Scenario IDs are numbered per requirement (R17-S1 ...). Each new requirement text stays under 500 characters.
2. **Migration.** None. If one turned out to be needed it would be V37 (next free Flyway number); none is expected (decided by the engineer).
3. **Mail budget (Engineer must look; main agent).** Bulk lines in `smtp` mode go through the same call as the single endpoint (`registerMailed`), so each mailed student spends one slot of the R16 per-teacher budget (`teachdash.rate-limit.teacher-mail.max`, default 30 per hour), shared with single add, reset link and accounts R23. A line over the budget fails `RATE_LIMITED` with `retryAfterSeconds` and stores nothing; later lines still run (and fail while the budget is spent). `response` mode spends no slot. No new limit; the default is unchanged. Consequence: at the default 30, a full batch of 30 lines with a fresh budget creates all 30 lines; a used budget makes the later lines fail `RATE_LIMITED`.
   - Rejected: the whole request as one slot (loosens R16); a whole-request 429 precheck (breaks the 200 contract and needs a new limiter API); an own bulk limit (contradicts the issue's "no new rate-limit entry" and doubles mail volume).
   - R16 gets a MODIFIED delta that only names the bulk endpoint among the calls that spend a slot; its scenarios are unchanged and it is not loosened. The bulk budget scenarios are in R17.
   - Undo: remove the bulk clause from R16 and the per-line slot.
   - A line that fails after its slot is taken (throttled address, refused address, unexpected failure) keeps the slot spent in `smtp` mode, as the code never gives a slot back (R17 text, R17-S11 to R17-S13). R16's text keeps "not per student or address" and "Default:".
4. **Deviation from the issue (Engineer must look; main agent).** The per-line codes include `EMAIL_NOT_DELIVERABLE` (a pass-through case now, item 15; the codes are not a closed list) (`smtp` mode, a refused address, the 422 of the single endpoint): the line fails with that code, stores nothing, and its slot stays spent (as R16-S9). Undo: map it to another code.
5. **`RATE_LIMITED` per line** comes from either the R16 budget or the per-recipient throttle of #416; both carry `retryAfterSeconds` (main agent).
6. **Design (main agent, routine).** A new bean calls `register` or `registerMailed` per line by delivery mode, as the controller does, so each line has its own transaction; the existing service is unchanged. Lines are validated with the constraint annotations of `RegisterStudentRequest` through a `Validator`. A 401 `UNAUTHENTICATED` thrown by a line (teacher deactivated mid-request) is not caught: the request answers 401 and committed lines stay. A line whose single path throws a 4xx `ApiException` other than 401 fails with that exception's code (item 15); any other unexpected exception of a line becomes `INTERNAL_ERROR` for that line. `students` is `@NotNull @Size(min=1, max=30)` (`REQUIRED`, `TOO_SHORT`, `TOO_LONG`); JSON type errors give `INVALID_TYPE`; a `null` line is checked by the service itself before the loop (item 9).
7. **Everything else** as the issue's Scope, Contract and Decisions: endpoint, body, 200 `{created, failed, results}`, 0-based `index`, stripped email, the same email twice gives `ALREADY_ENROLLED`, teacher scoping scenarios (an email of a teacher, an admin, a student of teacher B and of teacher A). The plan limit of #460 is not built here.
8. **Cross-teacher race (main agent, routine).** Two teachers adding the same new email in parallel: the other teacher's loser gets `EMAIL_TAKEN` (its insert lost the race) or `STUDENT_EXISTS` (its read came after the winner's commit), the same teacher's loser `ALREADY_ENROLLED` (R17-S14).
9. **Body shape (main agent, routine).** Body-shape errors reject the whole request 400 `VALIDATION_FAILED` as the single endpoint maps them: a non-object line is `INVALID_TYPE` at `students[i]` and a `name` or `email` of the wrong JSON type is `INVALID_TYPE` (R18, R18-S11), through the existing Jackson mapping; an unknown property in a line is `UNKNOWN_FIELD` at `students[i]`, collected by a `@JsonAnySetter` map on the line record and rejected by the bulk service before the loop, because the global Jackson config ignores unknown properties. Jackson does not reject a `null` element, so the bulk service (or controller) checks for it before the loop and rejects the whole request 400 `VALIDATION_FAILED` with `INVALID_TYPE` at `students[i]`, nothing created. A missing field or an invalid string value fails only that line with `VALIDATION_FAILED` (R17-S4). Undo: move a case from request level to line level.
10. **Engineer must look (main agent).** Email existence is revealed by per-line codes (`EMAIL_TAKEN`, `STUDENT_EXISTS`, `ALREADY_ENROLLED`), now up to 30 per request. The same disclosure exists on the single endpoint on main. Out of scope here; an enumeration limit for both endpoints is filed as issue #834.
11. **Race codes, null line, wording (main agent, routine; spec-critic round 2, F7 to F9).** Recorded in items 6, 8 and 9 and in R16 and R18.
12. **Review findings.** All review and critic findings are fixed in the same PR; no follow-up issues, except the out-of-scope item 10.
13. **R17-S13 reworded after the spec gate (Engineer must look; main agent; tests review round 1, F1 and F2).** The GIVEN said the failure happens while the link is issued, but the link is issued before the budget slot is taken, so the THEN (slot stays spent) could not hold; it now says the failure happens while the link mail is queued, and the failure message carries the address. The THEN adds that no log line contains an address, link or student id, because the `INTERNAL_ERROR` log is the only new log statement (design D3) and no test checked it. The THEN also says the line 1 entry has only `index`, `email`, `status` and `code`, so no failure text reaches the body (spec-critic round 4, F12). The approved spec changed only in this scenario. Undo: restore the clauses.
14. **Test class placement (main agent, routine).** R17-S10 and R18-S9 are in `StudentBulkResponseModeTest`, R17-S11 and R17-S12 in `StudentBulkMailLimitTest`, R17-S15 in `StudentBulkSmtpModeTest`, because one test class has one delivery mode and one budget (tasks 1.2 reworded). Undo: move the tests.
15. **Line error mapping (engineer's decision, final review 2026-12-22; Engineer must look: changes the approved spec).** A line whose single-student path throws an `ApiException` with a 4xx status other than 401 fails with that exception's `code` (and its `errors` and `retryAfterSeconds`, when present), not from a closed list of five codes; so a later `STUDENT_LIMIT_REACHED` (#460) needs no change here. 401 is still rethrown (R18-S9); any other exception (a 5xx `ApiException`, a runtime exception) is `INTERNAL_ERROR`, logged without address, link or id. R17 text, design D3 and the new scenario R17-S16 follow. Undo: restore the closed list of five codes and drop R17-S16. Round-5 spec-critic findings F13 to F16 fixed: R17-S16 names no list above, covers `errors`, `retryAfterSeconds`, a 403 and a 500; R17 text names the 4xx-except-401 boundary; item 4 points here.
16. **Size limit (engineer's decision, final review 2026-12-22; Engineer must look: changes the approved spec).** One bulk request takes at most 30 lines, not 50, matching the default per-teacher mail budget of R16 (30 per hour). R18, R18-S3, R18-S4, design D2 and task 3.1 follow. Undo: restore 50 and the 51-line case.

Research angles (both done): (A) mail budget options, conclusion in 3; (B) code path and spec conventions: the controller switches on delivery mode, both service methods are `@Transactional` and public, so a separate bean gets one transaction per line; lock order and 409 order are those of R1.

## Why

Moving from another platform means 20 to 60 students. One dialog per student is not practical. The dialog (#585) needs one endpoint that takes structured lines and reports each line's outcome.

## What Changes

- New `POST /api/teacher/students/bulk`: a teacher adds up to 30 students (`{timeZone, nativeLanguage, students: [{name, email}]}`) in one request. Each line runs on its own through the single-student path (R1, R13, mail of #521 and #416), in its own transaction; a failed line changes nothing and the others still run.
- The answer is 200 `{created, failed, results}` whenever the body is valid, with one entry per line in order.
- In `smtp` mode each mailed line spends one slot of the R16 teacher mail budget (decision 3); R16 is MODIFIED only to name the bulk endpoint.
- No migration, no new configuration, no new dependency.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `student-enrolment`: ADDED R17 (per-line adding) and R18 (request rules); MODIFIED R16 (the bulk endpoint spends a slot per mailed line).

## Out of scope

- Parsing pasted text and the dialog (#585).
- The plan limit of #460 (when built, it fails a line with `STUDENT_LIMIT_REACHED` inside the single-student path; no other code here changes).
- A per-day mail limit (the provider cap of #520 is an operations limit; a mail the provider refuses fails its queue job and does not change the answer).
- A new rate-limit entry or a changed default for the mail budget.

## Impact

- Backend only: a new controller method and bulk service in the `enrolment` feature, new DTO records. `TeacherStudentController`, `StudentRegistrationService` and `TeacherMailLimiter` are unchanged.
- API: one new endpoint, documented by the spec; no existing response changes.
- Mail volume per teacher stays bounded by R16.
