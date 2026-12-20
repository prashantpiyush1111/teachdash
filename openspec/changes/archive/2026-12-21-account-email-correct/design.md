# Design

## Context

Research (code and specs, 2026-12-20):

- `AdminController` (`/api/admin`) has `reactivate`, the model: it answers 200 `MailedTo` or `SetPasswordLinkResponse` by `MailDeliveryProperties`. `TeacherStudentController` (`/api/teacher`) has the reset-link endpoint; the delivery mode is chosen per controller.
- `PasswordLinkService.invalidateLinks(userId)` voids all unused links of a user, of every issuer; `issueSetPasswordLink` voids only the issuer's own links when the issuer is a teacher. `issueMailedLink` mails to the stored address, so the email update has to run first, in the same transaction.
- `MailThrottle.check` runs at `MailService.enqueue` (mandatory transaction); a 429 there rolls the transaction back. `requireDeliverable` throws 422 `EMAIL_NOT_DELIVERABLE` there too. `TeacherMailLimiter` (30 per hour) is checked before storing in `StudentResetLinkService`.
- Unique index `users_email_lower_uq` on `lower(email)` (V1) is the final guard for `EMAIL_TAKEN`. Email validation is `EmailAddress` with `Normalize.strip`, as `CreateTeacherRequest`.
- A student's `password_hash` is nullable; no production code deactivates a student, so only a fixture creates an inactive one. Ownership is checked as in `StudentResetLinkService`.
- Existing tests that the new ones follow: `SmtpModeTest` (base), `AdminMailedLinksTest`, `AdminMailedLinksUndeliverableTest`, `TeacherResetLinkSmtpModeTest`, `ResponseModeLinksTest`, `TeacherResetLinkTest`, `AccessControlTest`, `StudentLanguageTest`.
- Open PR #786 (response-mode guard) modifies accounts R17. This change does not modify R17 and reuses the delivery path, so the guard covers the new endpoints (D1, D7).

## Goals / Non-Goals

Goals: fix a mistyped address before the owner has a password, with the same delivery, throttle and error rules as the other mailed links. Non-goals: frontend (#528), other accounts, an account with a password, a migration.

## Decisions

The engineer's decisions 1-2 and D1-D12 are in the proposal's Clarifications; the technical form follows.

### D1. Endpoints and requests
- `POST /api/admin/teachers/{id}/email` and `POST /api/teacher/students/{id}/email`, body `{email}` in a record with `@EmailAddress`, stripped by `Normalize.strip` in the compact constructor, `toString` hiding the address (constitution section 5). The admin path is under the admin rule of `SecurityConfig`, the teacher path under the teacher rule; neither needs a new matcher.
- A malformed id answers 404 `NOT_FOUND` (api-errors R3) before the body is read; bad input answers 400 `VALIDATION_FAILED`.

### D2. Services and layout (decisions D9, D10)
- One method in `accounts`, for example `AccountEmailService.correct(userId, newEmail)`, `@Transactional`: lock the user row (`findByIdForUpdate`), check `active` (else `TARGET_ACCOUNT_DEACTIVATED`), check `password_hash` is null (else `EMAIL_LOCKED`), check the address is free of other rows by `lower(email)` with the row's own id excluded (else `EMAIL_TAKEN`, field `email`), update the email with one repository query that executes at once (a flush, not left to commit), so a unique-index violation surfaces inside the call, call `PasswordLinkService.invalidateLinks`, issue the set-password link (issuer: the admin or the teacher) and, in `smtp` mode, enqueue the mail in the account's `MailLocale`. The throttle (mail R3) and `EMAIL_NOT_DELIVERABLE` at enqueue roll back the update and the voids.
- The admin path calls it for a user whose role is teacher (any other role or an unknown id is 404 before the checks). The teacher path, in `enrolment`, first checks the assignment as `StudentResetLinkService` does (404 otherwise), then the 409 checks, then the teacher budget `TeacherMailLimiter` in `smtp` mode, then the service. To keep "a 404 or 409 spends no slot", the limiter call comes after the checks and before the update.
- A unique-index violation from two concurrent corrections to one address is mapped to 409 `EMAIL_TAKEN` (field `email`) and not left to surface at commit as a coded 500 (accounts R26); the row lock makes concurrent corrections of one account serial.
- The existing `PATCH /api/teacher/students/{id}` is not touched.

### D3. Response shapes
`smtp` mode: 200 `MailedTo` with the new address as stored. `response` mode: 200 `SetPasswordLinkResponse`, nothing mailed. Both reuse the types of `reactivate`.

### D4. Sessions and logs
An account with no password has no sessions, so nothing is revoked. No log line, exception message or metric carries the old or the new address or the link; the request record hides the address in `toString`.

### D5. Security
Both endpoints are authenticated POSTs with CSRF on, so the role rules and the 401 and 403 order of accounts R4 and R27 apply unchanged.

## Risks / Trade-offs

- An admin or teacher with a mistyped correction can send a link to a stranger: the same risk as every issued link; the old address gets nothing and unused links are voided.
- Response mode returns a link for an account; the guard of #786 covers it.
- A teacher can probe whether an address exists as an account through 409 `EMAIL_TAKEN`, and the check comes before the teacher budget, so a probe spends no slot. The same leak exists in the student registration path; follow-up #795.

## Future

- The lists of accounts R17 and student-enrolment R16 (and "only an admin" in accounts R16) are not updated on purpose (proposal D1): after the merge three endpoints share the teacher budget and R22 and R23 are not in R17's list, although R23 carries the rule in its own text. Follow-up #796.

## Migration Plan

None: no Flyway migration, no new dependency, no new property. Rollback is a revert.
