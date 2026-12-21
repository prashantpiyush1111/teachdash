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
- **D5 No migration.** The throttle is in memory and reads no table.

## Why

Mail R3 limits one address to 5 mails an hour across all origins. Teacher-triggered student mails (student-enrolment R16, up to 30 an hour per teacher) can use all 5 slots of an address, so an admin's mail to it (set-password link, correction) is refused for the rest of the hour.

## What changes

- `MailThrottle` counts the mails of an address per origin (admin, teacher) in its one synchronized check; teacher-origin mails are capped at `teacher-max` (default 3) within the total (5).
- `MailService.enqueue` takes the origin; `PasswordLinkService` passes it from the issuer's role. Self-service reset stays unthrottled.
- Mail R3 is modified; new scenarios mail/R3-S9 to R3-S13.
- No migration, no API shape change, no new error code.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail`: R3 (the per-address limit gets the teacher sub-limit; the requirement text is shortened below 500 characters, moving detail into S3 and S7, no other behaviour change).

## Impact

- Code: `MailThrottle`, `MailProperties.Throttle` (`teacherMax`), `MailService.enqueue`, `PasswordLinkService`; tests of the existing throttle fixtures.
- Behaviour: a teacher's 4th mail to one address in an hour is 429 `RATE_LIMITED` (student-enrolment R1, R12, accounts R23 when a teacher issues).
- Docs: none mention the throttle.
