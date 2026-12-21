# Proposal: account-email-correct

## Clarifications

Issue #523. The run is unattended; every gate and question is delegated to the main agent. Items 1-2 and the final-review items 3-5 are the engineer's decisions; D1-D12 were decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo.

Engineer's decisions:

1. The run is unattended, one of five issues (#523, #786, #419, #433, #609) merged together in the morning, each branched from `origin/main`. Stay in scope: accounts R16, R17 and student-enrolment R16 are not modified, and no other spec file is touched. (Item 4 supersedes the student-enrolment R16 part.)
2. The issue's "last migration is V26" is stale (main has V33). This change has no migration.

Engineer's decisions (final review, 2026-12-21; they supersede decision 1's "student-enrolment R16 is not modified" and D1, D2 and D4 where they conflict):

3. (Review of PR #794) Add the missing tests; there is no code bug. New accounts/R22-S14: in `response` mode the admin's correction of a non-teacher id is 404 `NOT_FOUND` with nothing changed and no `setPasswordLink`. New accounts/R23-S16: the same for another teacher's student in `response` mode. R23-S11 now also has a student of teacher B with a password, so 404 is proved to come before 409 `EMAIL_LOCKED`. The duplicate-key race (design D8, D2) gets a unit test in `AccountEmailService` (`DuplicateKeyException` gives 409 `EMAIL_TAKEN`) and no scenario.
4. (Issue #796, student-enrolment half only) student-enrolment R16 is MODIFIED: its list becomes "R1 register or assign, R12 reset link, accounts R23 correction", "shared by these endpoints" and "not per student or address"; its exception for the R23 `EMAIL_TAKEN` 409 is proved by accounts R23-S17 and R23-S18. The accounts R17 list is not touched here (done in PR #797).
5. (Issue #795; the engineer chose "a limit slot on R23") A 409 `EMAIL_TAKEN` of `POST /api/teacher/students/{id}/email` spends one slot of the teacher mail budget (student-enrolment R16). student-enrolment R1 register is not changed. New accounts/R23-S17 and R23-S18.

Decided by the main agent on the engineer's delegation (unattended run):

- **D1 No MODIFIED requirements (superseded by item 4: student-enrolment R16 is MODIFIED).** R22 and R23 state the delivery rules by reference to accounts R16 and R17; accounts R16, R17 and student-enrolment R16 are not modified, so there is no conflict with #786 (which modifies R17) in the morning merge. Undo: fold the endpoints into the R16 and R17 lists in a later change.
- **D2 Teacher budget (engineer must look: API behaviour; position changed on 2026-12-21 by decision 5 / D15).** In `smtp` mode R23 spends one slot of the teacher mail budget (student-enrolment R16) like R12, after the 404, `TARGET_ACCOUNT_DEACTIVATED` and `EMAIL_LOCKED` checks and before the `EMAIL_TAKEN` check; over budget the answer is 429 `RATE_LIMITED` and nothing changes. Without it the endpoint would bypass the budget. Stated in R23 only. Undo: drop the limiter call and the scenario.
- **D3 Inactive student.** R23 keeps the issue's 409 `TARGET_ACCOUNT_DEACTIVATED` for an inactive student. It is defensive: no endpoint deactivates a student, so the test creates one by fixture.
- **D4 Check order, both endpoints (changed on 2026-12-21 by decision 5 / D15).** CSRF or role 403, no session 401, malformed id 404, input 400 (R11), unknown, not-a-teacher or not-the-caller's-student 404 `NOT_FOUND`, 409 `TARGET_ACCOUNT_DEACTIVATED`, 409 `EMAIL_LOCKED`, (R23, `smtp` mode: teacher budget 429), 409 `EMAIL_TAKEN`, then the mail throttle 429 and 422 `EMAIL_NOT_DELIVERABLE` as in R16. Every rejection stores, voids and mails nothing and keeps the email.
- **D5 Same address in another case (engineer must look: a detail the issue does not give).** A new address equal to the current one ignoring case is accepted, not `EMAIL_TAKEN`: the email takes the new spelling, links are voided and a new link is mailed. Undo: treat it as `EMAIL_TAKEN`.
- **D6 Language.** The mail uses the account's stored native language, as R16 and student-enrolment R12; scenarios in `en` and `ru`.
- **D7 Modes.** `smtp` answers 200 `{mailedTo}`, `response` answers 200 `{setPasswordLink}` (the issue). The response-mode exposure is the subject of #786; a comment on #786 names the new endpoints.
- **D8 Concurrency.** Two concurrent corrections to one address: the unique index `users_email_lower_uq` decides and a violation answers 409 `EMAIL_TAKEN`. A design note; no scenario.
- **D9 Service order.** Lock the user row, run the checks, update the email, void all unused links (all issuers), issue the link, enqueue the mail; the throttle at enqueue rolls back everything.
- **D10 Code layout.** The admin path is in `accounts`, the teacher path in `enrolment`, the shared email update in `accounts` (one repository query). No migration. The existing `PATCH /api/teacher/students/{id}` is unchanged.
- **D11 Sessions.** An account without a password has no sessions, so there is nothing to revoke.
- **D12 Logs.** No log line carries the old or new address, as student-enrolment R16-S7; stated in the THEN of the two smtp success scenarios (R22-S1, R23-S1), no scenario of its own, to keep the size.
- **D13 R23-S11 teacher B (tests phase).** Teacher B in R23-S11 is created as an account with no password and an unused set-password link, so the 404 proves the teacher-only rule and not `EMAIL_LOCKED`. Undo: give teacher B a password and drop the link assertion for that account.
- **D14 R22-S7 and R23-S7 input (tests phase).** The tests send the stored address in upper case with surrounding spaces, as the scenarios state, so one request proves both the trim and the D5 case rule. Undo: split into two tests.
- **D15 Budget before `EMAIL_TAKEN` (decided by the orchestrator on the delegation, item 5).** In `smtp` mode the teacher budget check of R23 moves to after the 404, `TARGET_ACCOUNT_DEACTIVATED` and `EMAIL_LOCKED` checks and before the `EMAIL_TAKEN` check. A taken address spends a slot; over budget a taken address answers 429 `RATE_LIMITED`, not 409, so the probe is not free. 404, `TARGET_ACCOUNT_DEACTIVATED` and `EMAIL_LOCKED` still spend no slot. `response` mode stays uncounted as in R16 (the response-mode guard #786 keeps it out of production). The R16 exception for this 409 is proved by accounts R23-S17 and R23-S18 (no extra student-enrolment scenario). Undo: move the limiter call back after the `EMAIL_TAKEN` check and drop R23-S17 and R23-S18.
- **D16 Cancel pending link mails to the old address (decided by the orchestrator on the delegation; engineer must look: API behaviour; final review round 2, 2026-12-21).** `store()` voids the old links but a `mail.send` job still queued for the old address (a first set-password mail that failed with a temporary error and waits for its retry, or one not yet run) would later be sent to the mistyped address, against R22 and R23 "the old address gets nothing". In the same transaction as the email update, before the new link mail is queued, the correction deletes the account's pending mails to the old address: every `mail.send` job with status queued or running whose recipient equals the old address ignoring case (all production mails are link mails, so "the old address gets nothing" is literal; a template filter could not be shown by a scenario). The cancel is in the shared `store()`, so it runs in both delivery modes (a mail queued before a mode change is the reason). Delete, not mark failed: least code, no new job outcome or error code, no row keeps the old address, easiest to undo. A worker that still holds a deleted running job loses its claim and its result is discarded (existing behaviour). Residual risk (design Risks): the exception to "the old address gets nothing" is a send already in progress (a claimed job holds its payload in memory). `MailService.cancelPending` and the `JobQueue` method are `@Transactional(propagation = MANDATORY)` like `enqueue`, so the throttle 429 and 422 roll the delete back (R22-S16). The cancel runs before the new mail is queued, so a case-only correction keeps the new mail (R23-S20). The `running` state is proved by a repository test of the delete, not by a scenario. Code chain: `JobRepository` (the SQL), `JobQueue`, `MailService.cancelPending(...)` (mail owns the payload shape), called from `AccountEmailService.store()`; no migration, no new dependency, no new property. New scenarios accounts/R22-S15, R22-S16, R23-S19 and R23-S20. Undo: drop the call and the four scenarios.
- **D17 Observability of the delete (decided by the orchestrator on the delegation; Routine; spec-critic round 5, Q1).** Accounts-only text, no `mail` or `jobs` spec delta. The delete writes one INFO log line with the account id and the number of deleted jobs and no address (constitution §5); no `jobs.finished` counter, because the job never ran to an end. Undo: add a mail R2 line and a counter later.
- `Closes #795` in the PR and the comment on #796 are handled by the orchestrator.

Spec-critic round 1 triage (main agent, delegated): F1 keep the D4 order, design D2 fixed, two scenarios added (R22-S13, R23-S15); F2 the claim that a throttle 429 or 422 spends the teacher slot is dropped; F3 R23-S1 has links of both issuers; F4 (EMAIL_TAKEN probe) is #795, closed by D15; F5 (stale lists) is #796, the student-enrolment R16 list done here (item 4), the accounts R17 list in PR #797; F6 the email update executes at once (design D2).

Spec-critic round 5 triage (orchestrator, on the engineer's delegation): F12 the template filter is dropped from D16, the match is every pending `mail.send` to the old address ignoring case, and R22-S15 and R23-S19 get a differently cased old-address mail and a mail of another account that must still be sent; F13 new scenario R22-S16 (throttled correction keeps the pending mail), delete is `MANDATORY` transactional; F14 D16 and design D2 say the cancel runs in both modes, no new scenario; F15 GIVEN of R22-S15 and R23-S19 states the retry setup and the moved clock, `running` is proved by a repository test, the in-progress send is the stated exception; F16 new scenario R23-S20 (case-only correction), design D2 states the cancel-before-enqueue order; F17 and Q1 are D17 (INFO log line, accounts-only text).

Code-gate round 3 triage (orchestrator, on the engineer's delegation): F1 (low) the GIVEN and THEN of R22-S15 and R23-S19 say "a pending mail" and "a mail to another address", as the approved tests queue them, instead of "set-password mail" and "another account"; the THEN is unchanged in substance, so no test changes.

Research (two angles, done): A, the backend code paths (endpoints, link issue and void, delivery modes, throttle, error codes, security); B, the specs (accounts R5, R7, R8, R11, R16, R17, student-enrolment R12, R14, R16, mail R3, api-errors R1). Conclusions are in `design.md` "Context".

## Why

An address typed wrongly when an account is created leaves its owner without a link and nobody can fix it: the email cannot be changed, and the account has no password to log in with. The admin (for a teacher) and the teacher (for a student) need to correct it and send a fresh link.

## What changes

- New `POST /api/admin/teachers/{id}/email` (R22): the admin corrects a teacher's email while the account has no password.
- New `POST /api/teacher/students/{id}/email` (R23): a teacher corrects an assigned student's email while the account has no password.
- Both void the account's unused links and send a new set-password link to the new address (`smtp` mail, or the link in the body in `response` mode); the old address gets nothing, and its pending mails are cancelled (D16).
- Pending `mail.send` link mails to the old address are deleted in the same transaction (R22-S15, R22-S16, R23-S19, R23-S20).
- Any account with a password answers 409 `EMAIL_LOCKED`.
- student-enrolment R16 names accounts R23 among the calls that spend the teacher mail budget; a taken address (409 `EMAIL_TAKEN`) spends a slot, so the check cannot be used as a free probe.

## Out of scope

- The screens (issue #528 ui-email-correct) and the response-mode guard (#786).
- Changing accounts R16, accounts R17 (PR #797), student-enrolment R1 or the existing `PATCH /api/teacher/students/{id}`.
- Changing the email of an account that has a password, of an admin, or of one's own account.
- Migrations and new dependencies.

## Capabilities

- `accounts`: ADDED R22, R23. Backend only, one layer. Two new requirements (the limit is 3).
- `student-enrolment`: MODIFIED R16 (its list and the 409 exception); a modified requirement does not count toward the limit.

## Impact

- Backend: two controller methods, an account email service (accounts) and a student variant (enrolment), one repository query, `PasswordLinkService` reused unchanged; `MailService`, `JobQueue` and `JobRepository` each gain a method to cancel pending link mails to an address (D16). No Flyway migration, no new dependency, no configuration property.
