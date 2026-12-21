# Design

## Context

Research (code and specs, 2026-12-20):

- `AdminController` (`/api/admin`) has `reactivate`, the model: it answers 200 `MailedTo` or `SetPasswordLinkResponse` by `MailDeliveryProperties`. `TeacherStudentController` (`/api/teacher`) has the reset-link endpoint; the delivery mode is chosen per controller.
- `PasswordLinkService.invalidateLinks(userId)` voids all unused links of a user, of every issuer; `issueSetPasswordLink` voids only the issuer's own links when the issuer is a teacher. `issueMailedLink` mails to the stored address, so the email update has to run first, in the same transaction.
- `MailThrottle.check` runs at `MailService.enqueue` (mandatory transaction); a 429 there rolls the transaction back. `requireDeliverable` throws 422 `EMAIL_NOT_DELIVERABLE` there too. `TeacherMailLimiter` (30 per hour) is checked before storing in `StudentResetLinkService`.
- Unique index `users_email_lower_uq` on `lower(email)` (V1) is the final guard for `EMAIL_TAKEN`. Email validation is `EmailAddress` with `Normalize.strip`, as `CreateTeacherRequest`.
- A student's `password_hash` is nullable; no production code deactivates a student, so only a fixture creates an inactive one. Ownership is checked as in `StudentResetLinkService`.
- Existing tests that the new ones follow: `SmtpModeTest` (base), `AdminMailedLinksTest`, `AdminMailedLinksUndeliverableTest`, `TeacherResetLinkSmtpModeTest`, `ResponseModeLinksTest`, `TeacherResetLinkTest`, `AccessControlTest`, `StudentLanguageTest`.
- A `mail.send` job that fails with a temporary error is kept: `MailSendHandler` rethrows transient errors, `JobWorker` retries with backoff and the payload stays until the final outcome. So a job for the old address can outlive the correction (proposal D16).
- Open PR #786 (response-mode guard) modifies accounts R17. This change does not modify R17 and reuses the delivery path, so the guard covers the new endpoints (D1, D7).

## Goals / Non-Goals

Goals: fix a mistyped address before the owner has a password, with the same delivery, throttle and error rules as the other mailed links. Non-goals: frontend (#528), other accounts, an account with a password, a migration.

## Decisions

The engineer's decisions 1-5 and D1-D15 are in the proposal's Clarifications; the technical form follows. The order in D2 changed on 2026-12-21 by decision 5 / D15: the teacher budget comes before the `EMAIL_TAKEN` check.

### D1. Endpoints and requests
- `POST /api/admin/teachers/{id}/email` and `POST /api/teacher/students/{id}/email`, body `{email}` in a record with `@EmailAddress`, stripped by `Normalize.strip` in the compact constructor, `toString` hiding the address (constitution section 5). The admin path is under the admin rule of `SecurityConfig`, the teacher path under the teacher rule; neither needs a new matcher.
- A malformed id answers 404 `NOT_FOUND` (api-errors R3) before the body is read; bad input answers 400 `VALIDATION_FAILED`.

### D2. Services and layout (decisions D9, D10)
- One method in `accounts`, for example `AccountEmailService.correct(userId, newEmail)`, `@Transactional`: lock the user row (`findByIdForUpdate`), check `active` (else `TARGET_ACCOUNT_DEACTIVATED`), check `password_hash` is null (else `EMAIL_LOCKED`), check the address is free of other rows by `lower(email)` with the row's own id excluded (else `EMAIL_TAKEN`, field `email`), update the email with one repository query that executes at once (a flush, not left to commit), so a unique-index violation surfaces inside the call, call `PasswordLinkService.invalidateLinks`, cancel the account's pending link mails to the old address (proposal D16: `MailService.cancelPending(oldEmail)` -> `JobQueue` -> `JobRepository` delete of every `mail.send` job with status queued or running whose recipient equals the old address ignoring case, no template filter; it runs in both delivery modes because it sits in the shared `store()`; the old address is read before the update; one INFO log line with the account id and the number of deleted jobs, no address, no `jobs.finished` counter, proposal D17), issue the set-password link (issuer: the admin or the teacher) and, in `smtp` mode, enqueue the mail in the account's `MailLocale`. Order on the teacher path: 404, `TARGET_ACCOUNT_DEACTIVATED`, `EMAIL_LOCKED`, the R23 teacher budget 429 (`smtp` mode), `EMAIL_TAKEN`, then the mail throttle 429 and 422 `EMAIL_NOT_DELIVERABLE` (changed on 2026-12-21 by decision 5 / D15). The throttle (mail R3) and `EMAIL_NOT_DELIVERABLE` at enqueue roll back the update, the voids and the cancel: `MailService.cancelPending` and the `JobQueue` method are `@Transactional(propagation = MANDATORY)` like `enqueue`, so the pending mail to the old address survives a rejected correction (R22-S16). The cancel runs before the new mail is queued, so a case-only correction (R22-S7, R23-S7, R23-S20) keeps the new mail; the new mail still counts against the mail throttle as before.
- The admin path calls it for a user whose role is teacher (any other role or an unknown id is 404 before the checks). The teacher path, in `enrolment`, first checks the assignment as `StudentResetLinkService` does (404 otherwise), then the `TARGET_ACCOUNT_DEACTIVATED` and `EMAIL_LOCKED` checks, then the teacher budget `TeacherMailLimiter` in `smtp` mode, then the service with the `EMAIL_TAKEN` check (proposal D15). So a 404, `TARGET_ACCOUNT_DEACTIVATED` or `EMAIL_LOCKED` spends no slot, and a taken address does. The student-enrolment R16 exception for this `EMAIL_TAKEN` 409 is proved by accounts R23-S17 and R23-S18.
- A unique-index violation from two concurrent corrections to one address is mapped to 409 `EMAIL_TAKEN` (field `email`) and not left to surface at commit as a coded 500 (accounts R26); the row lock makes concurrent corrections of one account serial. A unit test of `AccountEmailService` proves it (`DuplicateKeyException` gives 409 `EMAIL_TAKEN`); no scenario.
- The existing `PATCH /api/teacher/students/{id}` is not touched.

### D3. Response shapes
`smtp` mode: 200 `MailedTo` with the new address as stored. `response` mode: 200 `SetPasswordLinkResponse`, nothing mailed. Both reuse the types of `reactivate`.

### D4. Sessions and logs
An account with no password has no sessions, so nothing is revoked. No log line, exception message or metric carries the old or the new address or the link; the request record hides the address in `toString`.

### D5. Security
Both endpoints are authenticated POSTs with CSRF on, so the role rules and the 401 and 403 order of accounts R4 and R27 apply unchanged.

## Risks / Trade-offs

- An admin or teacher with a mistyped correction can send a link to a stranger: the same risk as every issued link; the old address gets nothing and unused links are voided.
- A worker that already holds a deleted running job loses its claim and its result is discarded. A mail whose send is already in progress at that moment (a claimed job holds its payload in memory) cannot be stopped, and it is the only exception to "the old address gets nothing"; the `running` state of the delete is proved by a repository test, not by a scenario; the window is the length of one SMTP send.
- Response mode returns a link for an account; the guard of #786 covers it.
- A teacher can probe whether an address exists as an account through 409 `EMAIL_TAKEN`. In `smtp` mode each probe spends a slot of the teacher budget and over budget answers 429 (proposal D15, issue #795), so the probe is limited. `response` mode is not counted, and the guard #786 keeps it out of production. The student registration path is not changed.

## Future

- Issue #796: the student-enrolment R16 list is updated here (item 4). The accounts R17 list is updated in PR #797, and "only an admin" in accounts R16 is left to it.

## Migration Plan

None: no Flyway migration, no new dependency, no new property. Rollback is a revert.
