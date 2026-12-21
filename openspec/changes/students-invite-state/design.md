# Design: students-invite-state

## Context

See `proposal.md` for the motivation and D1-D4. `UserSummary` (domain) and `UserSummaryResponse` (api) are shared by the teacher endpoints and by three admin endpoints. `TeacherStudentRepository` maps rows with one mapper (`USER_SUMMARY`) in `findStudents`, `findStudentsPage`, `findStudent`, `findTeachers` and `findStudentByEmail`. Teacher scoping (constitution section 8) stays as in R2: queries filter on the logged-in teacher's id and an unassigned id is 404.

## Goals / Non-Goals

- Goal: the teacher paths carry `hasPassword`; no other response changes; the hash is never read into Java.
- Non-goals: a state enum, the admin responses, the UI (#583), a migration, a new dependency.

## Decisions

### D-1 Nullable flag on the summary

`UserSummary` and `UserSummaryResponse` get a nullable `Boolean hasPassword`; the response field has `@JsonInclude(NON_NULL)` (as `nativeLanguage` already does), so a null flag is absent from the JSON. The existing `from` mapping passes the value through.

Alternative: a second DTO for the teacher. Rejected: it duplicates the record and the three endpoints and tests for no gain.

### D-2 Second row mapper, SQL computes the flag

`TeacherStudentRepository` gets a second mapper used only by `findStudentsPage` (the list) and `findStudent` (the details). Both queries select `u.password_hash is not null as has_password`; the hash column is never selected. `findStudents`, `findTeachers` and `findStudentByEmail` (admin paths) keep the old mapper, so the flag is null and absent there. Nothing logs the flag or the hash (constitution section 5).

### D-3 PATCH answer

`StudentLanguageService.change` reads the student with `findStudent` (which now has the flag) and passes it into the `UserSummary` it returns, so the answer of `PATCH` carries the same value as the details. The update changes only the native language.

### D-4 Meaning of the flag

`hasPassword` is `password_hash IS NOT NULL` and nothing else: an invite or a reset link never changes it, and `active` does not either (D4 of the proposal). A student assigned through registration (R1, `assignExisting`) has no password, so it is `false`; a student with a password who joins through a join link (R10) keeps it and shows `true` right after assignment (R2-S22).

## Risks / Trade-offs

- A new admin path that reuses the second mapper would leak the flag into the admin response: the admin scenario (R2-S20) fails then.
- The flag is a free guess for an attacker only for an id the teacher already owns; scoping and 404 stay as in R2.

## Migration Plan

No Flyway migration. No new dependency. Deploy and rollback are the ordinary ones.
