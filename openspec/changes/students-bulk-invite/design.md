# Design

## Context

See proposal.md. `POST /api/teacher/students` (`TeacherStudentController.registerStudent`) switches on the delivery mode: `smtp` calls `StudentRegistrationService.registerMailed` (takes a slot of the R16 budget, then queues the link mail), any other mode calls `register` (link in the answer). Both are public and `@Transactional`. They lock the teacher row first (401 if inactive), then check email, `EMAIL_TAKEN`, `ALREADY_ENROLLED`, `STUDENT_EXISTS` in that order. The per-recipient throttle (#416) and the R16 limiter both answer 429 `RATE_LIMITED`. Field rules are annotations on `RegisterStudentRequest`.

## Goals / Non-Goals

**Goals:** one line = the single-student path, so the R1, R13 and R16 rules are not copied; a failed line changes nothing; one bad line never rejects the others.

**Non-Goals:** the plan limit (#460), parsing pasted text (#585), a new limit or configuration, a change to `StudentRegistrationService` or `TeacherMailLimiter`.

## Decisions

**D1. A new bean, one transaction per line.** A new `StudentBulkService` in `enrolment/domain` is not `@Transactional` itself. For each line it calls `register` or `registerMailed` by delivery mode, as the controller does, so each call is its own transaction and a failed line rolls back alone. The existing service is unchanged. Alternatives: a loop inside `StudentRegistrationService` (one transaction for all, or a `TransactionTemplate` that duplicates what `@Transactional` already gives); calling the controller method (api calling api).

**D2. Line validation with `Validator`.** Each line is built as a `RegisterStudentRequest` with the batch `timeZone` and `nativeLanguage` and validated through `jakarta.validation.Validator`; violations map to `errors` entries (`field` `name`, `email`, with the codes of `FieldErrorCodes`, as the single endpoint). The email in `results` is the stripped value, taken from the normalised record. The batch `timeZone` and `nativeLanguage` are validated on the request record (R1, R13 rules) so a bad value rejects the whole request before any line runs. `students` is `@NotNull @Size(min=1, max=50)` and its elements are not annotated with `@Valid`, so one bad line cannot reject the request. A JSON type error on `students` or a line gives `INVALID_TYPE` through the existing Jackson error mapping.

**D3. Per-line error mapping.** `ApiException` codes `EMAIL_TAKEN`, `ALREADY_ENROLLED`, `STUDENT_EXISTS`, `RATE_LIMITED` (with `retryAfterSeconds` from the R16 limiter or the throttle) and `EMAIL_NOT_DELIVERABLE` become `failed` entries. 401 `UNAUTHENTICATED` is rethrown: the teacher is deactivated, the request answers 401, committed lines stay (R18-S9). Any other exception becomes `INTERNAL_ERROR` for that line; the exception is logged without the address, link or student id (constitution §5), and the loop goes on.

**D4. Mail budget.** No code of its own: each mailed line spends one slot because it goes through `registerMailed` (proposal, decision 3). R16's text only names the bulk line. At the default 30 per hour a fresh budget covers 30 lines of one batch; the others fail `RATE_LIMITED`.

**D5. Endpoint and DTOs.** A new method in `TeacherStudentController` (`POST /api/teacher/students/bulk`, teacher role and CSRF come from the existing security rules for `/api/teacher/**`). New records in `enrolment/api/dto`: `BulkRegisterRequest`, `BulkStudentLine`, `BulkRegisterResponse`, `BulkLineResult`. A created result has `id` and `mailedTo` or `setPasswordLink`; a failed one has `code`, and `errors` or `retryAfterSeconds` when set; absent fields are not serialised.

**D6. Sequential lines.** Lines run in request order on the request thread: the first of two equal emails wins, the second fails `ALREADY_ENROLLED`. Parallel requests are serialised by the teacher row lock and the unique email (as R1-S13).

No Flyway migration. No new dependency. No new configuration.

## Risks / Trade-offs

- A batch over the mail budget partly fails with `RATE_LIMITED` → the dialog (#585) shows the per-line codes and `retryAfterSeconds`; the limit is the existing R16 one and unchanged.
- A request of 50 lines holds the request thread for 50 short transactions and, in `smtp` mode, 50 queue inserts, not 50 sends (the worker sends) → acceptable at the cap of 50.
- A teacher deactivated mid-request leaves a partial batch → the 401 is the signal, committed lines are valid students (R18-S9).
