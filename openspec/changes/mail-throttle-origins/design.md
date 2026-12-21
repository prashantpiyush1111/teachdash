# Design: mail-throttle-origins

## Context

See `proposal.md` for the decisions D1-D5. `MailThrottle` (package `com.teachdash.mail.domain`) is in memory, per process: a synchronized `check(to)` keeps one fixed window per lower-cased address, starting at its first mail, with `MailProperties.Throttle(max=5, window=1h)`. Its one caller in main code is `PasswordLinkService.queueLinkMail`; self-service reset passes `throttled=false`. Constitution section 7: the smallest change, no new service or table.

## Decisions

### D-1 One window, two counters

A window holds the start, the total count and the teacher count. In the one synchronized `check(to, origin)`: a mail of any origin is refused when the total is at `max`; a teacher mail is also refused when the teacher count is at `teacher-max`. A refusal changes no count (R3-S12). Both counters change under the same lock, so two origins cannot both pass (no race). `Retry-After` is the seconds to the end of the window, as today. Window eviction is unchanged.

### D-2 Origin

A small enum `MailOrigin { ADMIN, TEACHER }` in `mail.domain`. `MailService.enqueue(to, template, locale, params, origin)` replaces the throttled flag where it is used: the unthrottled self-service call keeps its own overload (`throttled=false`), so no third origin value is needed. `PasswordLinkService` derives the origin from the issuer's role (it already looks up whether the issuer is an admin in `store()`): admin gives `ADMIN`, teacher gives `TEACHER`. An admin-issued accounts R23 correction is therefore `ADMIN`. A caller without an origin does not compile, so none is forgotten.

### D-3 Property

`MailProperties.Throttle` gets `teacherMax` (`@DefaultValue("3")`, the compact constructor default 3). No line in `application.properties` (the codebase gives `max` and `window` no line either). Values above `max` behave as `max`; `teacher-max=5` restores today's behaviour (undo).

### D-4 Existing scenarios, checked

- `student-enrolment/R1-S24` and `R12-S13`: the THEN does not change. Their GIVEN says an address "has used its 5 mails" (mail R3); with the sub-limit, five teacher-origin mails can no longer be used up, so the fixtures (`useUpTheThrottle`) must fill the address with admin-origin mails; the scenario text stays. No MODIFIED requirement.
- `student-enrolment/R16`: the budget per teacher (30 an hour) is unchanged. A scenario in which one teacher mails the same address more than 3 times an hour would now be 429 from mail R3; R16 scenarios use different addresses or stay under 3 (to be confirmed by running the suite in pass 1, a fixture fix only).
- `accounts/R23`: the correction mails a new address; its THEN is unchanged.
- `accounts/R18-S12`, `S21` (self-service, no slot): unchanged.

### D-5 Mail R3 shortened

The requirement text is cut below 500 characters (the strict validation limit): the list of refused inputs moves out of the text (S3 and S7 already list every case). No behaviour change; S1-S8 are kept as they are, with S9-S13 new.

## Risks

- A teacher's legitimate 4th mail to one address in an hour (for example a third reset link after two earlier mails) is refused; the answer is a 429 with `Retry-After`, and `teacher-max=5` undoes it.
- State is per process, as before; a restart empties the windows.
