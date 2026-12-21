# Design: mail-throttle-origins

## Context

See `proposal.md` for the decisions D1-D6. `MailThrottle` (package `com.teachdash.mail.domain`) is in memory, per process: a synchronized `check(to)` keeps one fixed window per lower-cased address, starting at its first mail, with `MailProperties.Throttle(max=5, window=1h)`. Its one caller in main code is `PasswordLinkService.queueLinkMail`; self-service reset passes `throttled=false`. Constitution section 7: the smallest change, no new service or table.

## Decisions

### D-1 One window, two counters

A window holds the start, the total count and the teacher count. In the one synchronized `check(to, origin)`: a mail of any origin is refused when the total is at `max`; a teacher mail is also refused when the teacher count is at `teacher-max`. A refusal changes no count (R3-S12). Both counters change under the same lock, so two origins cannot both pass (no race). `Retry-After` is the seconds to the end of the window, as today. Window eviction is unchanged.

### D-2 Origin

A small enum `MailOrigin { ADMIN, TEACHER }` in `mail.domain`. `MailService.enqueue(to, template, locale, params, origin)` replaces the throttled flag where it is used: the unthrottled self-service call keeps its own overload (`throttled=false`), so no third origin value is needed. `PasswordLinkService` derives the origin from the issuer's role with a private `originOf(issuerId)` (the lookup `store()` already does, with the same `IllegalStateException` for an unknown issuer): admin gives `ADMIN`, teacher gives `TEACHER`. The public `queueLinkMail(email, lang, purpose, link, issuerId)` gains the issuer id, given by its two callers (`TeacherAdminService.createTeacherMailed` with the admin's id, `StudentRegistrationService.registerNew` with the teacher's id); `issueMailedLink` calls `originOf(issuerId)` itself (one extra read of the issuer) and passes the origin down. All other callers (`TeacherAdminService`, `AccountEmailService`, `StudentRegistrationService` assign, `StudentResetLinkService`) already pass the issuer; `PasswordResetService` stays `throttled=false`. An admin-issued accounts R23 correction is therefore `ADMIN` (D6). The overloads without an origin (the 4-arg one and `enqueue(..., throttled)`) compile and count a throttled mail as `ADMIN`, so a new caller that a teacher triggers must use the origin overload. The 4-arg `MailService.enqueue(to, template, locale, params)` stays and counts as an `ADMIN` mail, because approved tests (`MailQueueTest`, `MailNotConfiguredTest`, the R3-S3 to S7 fills through `enqueueInTransaction`) call it; no production caller uses it.

### D-3 Property

`MailProperties.Throttle` gets `teacherMax` (`@DefaultValue("3")`, the compact constructor default 3). No line in `application.properties` (the codebase gives `max` and `window` no line either). Values above `max` behave as `max`; `teacher-max=5` restores today's behaviour (undo).

### D-4 Existing scenarios, checked

- Every main-spec scenario whose GIVEN says an address "has used its 5 mails" (mail R3): `student-enrolment` R1-S24 (spec line 134, `StudentRegistrationSmtpModeTest:258-259`) and R12-S13 (line 743, `TeacherResetLinkSmtpModeTest:169`); `accounts` R16-S9, S10, S11 (lines 738-748, `AdminMailedLinksTest:248, 274, 301`), R18-S21 (line 1183, `PasswordResetSwallowTest`, self-service, unchanged), the admin correction R22 scenarios (lines 1294, 1329, `AdminEmailCorrectionTest:242`, `AdminEmailCorrectionPendingMailTest:73`) and R23-S9 (line 1377, `StudentEmailCorrectionTest:252`). The THEN does not change. With the sub-limit, five teacher-origin mails can no longer be used up, so the shared fixture `SmtpModeTest.useUpTheThrottle` (one change fixes all) fills the address with admin-origin mails; the scenario texts stay. R3 says "5 mails" is the total, not teacher mails. No MODIFIED requirement.
- `student-enrolment/R16`: the budget per teacher (30 an hour) is unchanged. A scenario in which one teacher mails the same address more than 3 times an hour would now be 429 from mail R3; R16 scenarios use different addresses or stay under 3 (to be confirmed by running the suite in pass 1, a fixture fix only).
- `accounts/R23`: the correction mails a new address; its THEN is unchanged.
- `accounts/R18-S12`, `S21` (self-service, no slot): unchanged.

### D-5 Mail R3 shortened

The requirement text is cut below 500 characters (the strict validation limit): the list of refused inputs moves out of the text (S3 and S7 already list every case). No behaviour change; S1-S8 are kept as they are, with S9-S15 new.

## Risks

- A teacher's legitimate 4th mail to one address in an hour (for example a third reset link after two earlier mails) is refused; the answer is a 429 with `Retry-After`, and `teacher-max=5` undoes it.
- State is per process, as before; a restart empties the windows.
- The teacher cap is per address across all teachers: teacher A's 3 mails can leave teacher B with none to a shared address for the hour. Recovery: wait for the window end (`Retry-After`), or the admin mails it.
- The throttle is in memory and not rolled back with the database transaction: a teacher call that fails after `enqueue` keeps its slot, now of the teacher count too (the same as the total today). Recovery: the window ends within the hour; `teacher-max=5` undoes the sub-limit.
- A teacher's 4th reset link for one student in an hour has no way out except waiting for `Retry-After` or asking an admin (admin mail still works).
