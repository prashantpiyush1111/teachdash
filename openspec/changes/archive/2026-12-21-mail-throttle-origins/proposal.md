# Proposal: mail-throttle-origins

## Clarifications

Issue #789. The run is unattended; every gate and question is delegated to the main agent. Research is in `.agents/reports/mail-throttle-origins/clarify.md`.

Engineer's decisions:

1. Option 1 of the issue: a per-origin sub-limit inside the shared 5 mails per address per hour, so admin mail always keeps a slot.
2. Mail R3 is not loosened: the total per address stays 5 per hour; there is no separate budget per origin.

Decided by the main agent on the engineer's delegation (option easiest to undo):

- **D1 Teacher limit.** Teacher-origin mails are at most 3 of the 5 per address per hour (the issue's own example), so admin mail keeps at least 2. New property `teachdash.mail.throttle.teacher-max`, default 3; undo by setting it to 5. Engineer must look (API behaviour: a teacher's 4th mail to one address in an hour is 429).
- **D2 Origin is the issuer role.** Derived in `PasswordLinkService`, where the issuer's role is already looked up: admin issuer gives admin origin, teacher issuer gives teacher origin; an admin-issued accounts R23 correction counts as admin. Undo: pass a fixed origin.
- **D3 Refusal.** A teacher-origin refusal is the same 429 `RATE_LIMITED`, with `Retry-After` to the end of the address's window; no new error code. Admin mail is refused only at the total of 5. The self-service reset stays exempt (no slot). A refused mail takes no slot of either count.
- **D4 Out of scope.** The R19 in-memory store eviction comment: self-service mail uses no mail R3 slot, a different mechanism; filed as #810.
- **D6 Every mail path carries the issuer.** D2 stays (origin = issuer role, derived in `PasswordLinkService`); every `queueLinkMail` and `issueMailedLink` caller passes the acting user's id as issuer, so the role lookup covers all callers, including create teacher (admin) and register student (teacher). Undo: pass a fixed origin.
- **D5 No migration.** The throttle is in memory and reads no table.

Decided in pass 1 by the orchestrator (unattended run; reviewed in `.agents/reports/mail-throttle-origins/reviewer-1.md`, no test finding):

- **T1 Existing fixtures.** `SmtpModeTest.useUpTheThrottle` and `MailTest.enqueueHello` fill an address with admin-origin mails (design D-4); no assertion or THEN changed. Undo: revert the two helpers.
- **T2 S11 probe.** The R3-S11 test adds a 4th teacher mail before the admin mails, because 3 teacher plus 2 admin mails already make 5 and the test would be green without the sub-limit. Undo: drop the probe.
- **T3 S13 order.** An admin reset request voids unused links, so the R3-S13 test checks the third teacher link between the refused 4th teacher request and the admin request.
- **T4 R3-S10** passes on the stub (the total of 5 already refuses the 6th mail); kept as a regression guard, not counted in the red proof.
- **T5 Failure spy (pass 2).** `StudentMailFailureSmtpModeTest.failAfterQueueing` stubs the origin overload of `MailService.enqueue`, because the teacher paths no longer call the 4-arg one (design D-2); assertions and THEN unchanged. Engineer must look (changed approved test). Undo: revert the stub.

## Why

Mail R3 limits one address to 5 mails an hour across all origins. Teacher-triggered student mails (student-enrolment R16, up to 30 an hour per teacher) can use all 5 slots of an address, so an admin's mail to it (set-password link, correction) is refused for the rest of the hour.

## What changes

- `MailThrottle` counts the mails of an address per origin (admin, teacher) in its one synchronized check; teacher-origin mails are capped at `teacher-max` (default 3) within the total (5).
- `MailService.enqueue` takes the origin; `PasswordLinkService` derives it from the issuer's role for every throttled mail path, and the public `queueLinkMail` gets an issuer id parameter. Self-service reset stays unthrottled.
- Mail R3 is modified; new scenarios mail/R3-S9 to R3-S15.
- No migration, no API shape change, no new error code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail`: R3 (the per-address limit gets the teacher sub-limit; the requirement text is shortened below 500 characters, moving detail into S3 and S7, no other behaviour change).

## Impact

- Code: `MailThrottle`, `MailProperties.Throttle` (`teacherMax`), `MailService.enqueue`, `PasswordLinkService` (`queueLinkMail` gets an issuer id; `issueMailedLink` reads the issuer's role); callers of `queueLinkMail`: `TeacherAdminService.createTeacherMailed` (admin id) and `StudentRegistrationService.registerNew` (teacher id); callers of `issueMailedLink`: `TeacherAdminService` (set-password and reset, admin id), `AccountEmailService` (issuer id), `StudentRegistrationService` (assign existing, teacher id), `StudentResetLinkService` (teacher id), and `PasswordResetService` (self-service, `throttled=false`, no origin); tests of the existing throttle fixtures.
- Behaviour: a teacher's 4th mail to one address in an hour is 429 `RATE_LIMITED` (student-enrolment R1, R12, accounts R23 when a teacher issues).
- Docs: none mention the throttle.
