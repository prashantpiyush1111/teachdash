# Proposal: vocabulary-entries

## Clarifications

Issue #433. The run is unattended; every gate and question is delegated to the main agent (the orchestrator acts for the main agent). Items B and A below are research conclusions; items 1-5 are the engineer's decisions given in the brief; D1-D14 were decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo. The issue's Scope and Decisions are the engineer's written decisions and the main source of this change: entries need a course, duplicates are refused, entries stay with the student, cascade and set-null rules, teacher scoping, privacy (entry texts never go to logs, traces or metrics, constitution section 5; responses never echo a rejected value).

Engineer's decisions:

1. Unattended run, one of five PRs merged together; stay in scope and touch shared files only where needed.
2. The migration is `V34__vocabulary_entries.sql` (main's latest is `V33__jobs.sql`; the issue's `V26` is stale). Renumber at merge if another migration lands first.
3. `TRANSLATION_NOT_APPLICABLE` does not exist on main. This change adds it, inline as the codebase does (`new ApiException(HttpStatus.CONFLICT, "TRANSLATION_NOT_APPLICABLE")`), with the rule and order planned in #436 translate-selection: the access 404 comes before the language 409. No shared helper. **#436 must reuse this code and rule.** A student's native language is never null (V10), so there is no null branch.
4. D3-D14 below, exactly as listed.
5. Out of scope: teacher access (#434), import of pasted lines (#591), practice (#576), export.

Research (two angles, done; unattended, agreed by the orchestrator):

- **B, the translation feature.** `TRANSLATION_NOT_APPLICABLE` is only planned in #436 (open, needs-spec): a course with no target language, or a reader whose native language equals the target, gives 409. No error-code registry exists; codes are inline `ApiException` literals. A student's `native_language` is never null (V10 check). #436's check order is 401, 403, 404 malformed, 400 body, 404 access, 409 language rule, then limits.
- **A, backend code and specs.** Auth comes from `SecurityConfig` (`/api/student/**` needs `STUDENT`, so 401 and 403 come before any 404); a malformed path id is 404 through `ApiExceptionHandler` (api-errors R3); `ProgressController` sets `CacheControl.noStore()` explicitly. An open lesson is a `lesson_access` row (`AnswerRepository.lockOpenLesson`, FOR SHARE, taken after `lockAssignment`); an item is in a lesson through `items.part_id` to `parts.lesson_id`. `courses.target_language` is nullable. `LikePattern` and SQL `translate(lower(x),'ё','е')` give the search; `PagedResponse<T>(items, total)` is the page shape. `TITLE_TAKEN` is the pattern for a unique index plus `DuplicateKeyException` translation. Limits are `@Value` properties `teachdash.x.max-per-y` in `application.properties`; a count-then-insert is serialised by locking the user row (`findActiveByIdForUpdate`). No index folds ё yet. Text fields use `@NotBlank @Size(max=n)` (UTF-16 characters).

Decided by the main agent on the engineer's delegation (unattended run):

- **D1 Code placement.** `TRANSLATION_NOT_APPLICABLE` is an inline `ApiException` literal in the vocabulary service, with #436's order (access 404, then language 409, then limit and duplicate 409). No shared helper; easiest to undo. #436 reuses the code and the rule.
- **D2 Property default.** `teachdash.vocabulary.max-per-student=2000` goes into `application.properties` as one line (the codebase pattern; see D14). Open PRs #797 and #798 edit the same file, so a one-line merge conflict is possible and trivial.
- **D3 Lengths.** `@NotBlank @Size` like item texts, UTF-16 characters: `text` 1-200, `translation` 1-500, `context` at most 1000. Strings are stored as sent (no trim beyond the not-blank rule, the issue's written decision). A duplicate is the same text ignoring case and ё = е only, so a padded text (" apple") is a different word from "apple"; the index does not trim. A body text with NUL or a lone surrogate is `INVALID_FORMAT` and a wrong JSON type is `INVALID_TYPE`, as main gives them.
- **D4 Race-safe duplicates.** A unique expression index on `(student_id, source_language, translation_language, translate(lower(text), 'ё', 'е'))`, with `DuplicateKeyException` translated to 409 `DUPLICATE_ENTRY`; the limit check runs under a lock of the student's user row (count then insert). Two parallel requests cannot both pass.
- **D5 Check order.** POST: 401/403, 400 body, 404 course not assigned, 404 lesson or item, 409 `TRANSLATION_NOT_APPLICABLE`, 409 `VOCABULARY_LIMIT_REACHED`, 409 `DUPLICATE_ENTRY`. PATCH: 401/403, 400 for a body that cannot be parsed (wrong type, NUL; same answer whether or not the id exists), 404 id (malformed, unknown or another student's), 400 body validation, 409 `DUPLICATE_ENTRY` (code-gate-reviewer F2). Engineer must look (API behaviour).
- **D6 Plain 409 problems.** `DUPLICATE_ENTRY`, `VOCABULARY_LIMIT_REACHED` and `TRANSLATION_NOT_APPLICABLE` are a plain 409 problem with the code and no `errors` list. Engineer must look (API behaviour).
- **D7 No-store.** Spring Security's default headers (`SecurityConfig` has no header customisation) already give `Cache-Control: no-store` on 401, 403 and every thrown `ApiException` problem; the controller sets `CacheControl.noStore()` explicitly on 2xx answers only, as `ProgressController` does.
- **D8 `course` and `lesson` in responses.** `course` is null when the course is deleted or is not assigned to the student now (joined through `course_assignments`); `lesson` is null when the lesson is deleted or the course is not assigned; a closed lesson still shows its title (the student wrote the entry while it was open).
- **D9 PATCH semantics.** `text` or `translation` absent or null keeps the value, blank is 400 `REQUIRED`; `context` absent or null keeps the value, "" or blank clears it (so no absent-versus-null mechanism is needed: a plain request record with nullable fields). Unknown properties (`courseId`, `lessonId`, `itemId`, the languages, `foo`) follow main's existing behaviour exactly: Spring Boot ignores unknown properties of a typed body (as `RenameCourseTest` proves for extra fields on a course PATCH), so they are ignored and never echoed; there is no `UNKNOWN_FIELD` on this body. A wrong type (`text` 5, `context` true) is `INVALID_TYPE` and NUL or a lone surrogate is `INVALID_FORMAT`, on the field. The answer is 200 with the entry; `{}` is 200 with the entry unchanged. Engineer must look (API behaviour).
- **D10 Blank context.** A blank or empty `context` on POST is stored as null.
- **D11 Responses.** POST answers 201 with the entry (the shape of a list item); PATCH answers 200 with the entry.
- **D12 List filters.** `courseId` and `lessonId` match the stored ids (own data, no title leaks); a malformed filter is 400 `VALIDATION_FAILED` with `INVALID_TYPE` on that field.
- **D13 Pair fixed at create.** Later changes of the course or of the native language do not alter entries. The limit counts all of the student's entries.
- **D14 Migration and property.** Migration `V34__vocabulary_entries.sql`; property `teachdash.vocabulary.max-per-student=2000` in `application.properties`.

Spec-critic round 1 (decided by the main agent on the engineer's delegation, unattended):

- **Q1 No trim.** `text`, `translation` and `context` are stored as sent; a duplicate ignores case and ё = е only; a padded text is a different word (D3). Engineer must look (API behaviour).
- **F2 Setup without an API.** GIVEN steps with no endpoint on main (a student's native-language change, a user deletion) are set up by direct SQL in the test fixtures, said in the scenarios (R1-S8, R3-S8) and in tasks; "the teacher removes the student" is the existing unassign endpoint, one scenario (R3-S7).
- **F3 PATCH.** D9 revised as above.
- **F4 Scenario count.** Scenarios merged: R1 12, R2 8, R3 9 (29, from 35); access, parallel, limit and lifecycle scenarios kept.
- **F5 No-store wording.** D7 corrected as above.
- **F6 Body texts.** NUL, lone surrogate and wrong-type texts are covered in R1-S5 and R3-S2 (D3).
- **F7 Shared files.** Accepted, no follow-up issue: the one-line `application.properties` conflict and the V34 number are handled at merge.

Spec-critic round 2 (decided by the main agent on the engineer's delegation, unattended):

- **F8 Source ids.** `itemId` needs `lessonId` (400 `REQUIRED` on `lessonId`), stated in the R1 text; a `lessonId` alone is allowed (an entry from a lesson with no item, R1-S2).

Pass 1 test interpretation (decided by the main agent on the engineer's delegation, unattended; report `.agents/reports/vocabulary-entries/reviewer-1.md`):

- **T1 R1-S4.** "Each of these lessonId values" is four posts (closed lesson, another course's lesson, unknown lesson, open lesson with another lesson's item), covering every case in the scenario text.
- **T2 R1-S2.** The three posts use different texts so they cannot collide as duplicates.
- **T3 R1-S10.** The second pre-existing entry (ru to en) has `course_id` null, so it needs no course.
- **T4 R3-S8.** The fixture deletes the user's `teacher_students` rows before the user row, because those foreign keys on main do not cascade.
- **T5 R3-S6.** The test follows the spec exactly; an extra assertion not in the spec ("an active student reaches the entry") was left out.

Pass 2 (decided by the main agent on the engineer's delegation, unattended):

- **T6 R2-S4 expected order.** The approved test compared `sorted(...)` of the `q` "ЁЛ" result with `["ЕЛЬ", "Ёлка"]`, but Java's natural order puts "Ё" (U+0401) before "Е" (U+0415), so it could never pass. The expected list is now `["Ёлка", "ЕЛЬ"]`: same two items, same assertion, nothing weakened. A changed approved test; the tests gate is requested again. To undo, revert the one line.
- **C1 Lock order of create (code review, reviewer-3 F1, code-gate-reviewer-1 F1).** Create reads the course (through the student's assignment, without a lock, C10), takes the course's teacher user row `FOR SHARE`, then the student row `FOR UPDATE`, the assignment, the open lesson and the item `for key share`, the teacher-first order of `AnswerMediaService.lockTeacherAndStudent`, so it cannot deadlock with a teacher's lesson close, unassign, course or item delete. A deactivated student found at the lock gets 401 `UNAUTHENTICATED` like the other callers (code-gate-reviewer-1 F3). An insert that still hits a foreign-key violation (SQLState 23503) is 404 with no cause kept; other integrity errors are rethrown (reviewer-3 F2, reviewer-4 F3). No parallel test pins the deadlock: such a test is timing-dependent, and adding one would change the approved tests. Decided by the orchestrator in the unattended run. To undo, revert 9342d307 and 53f492da.
- **C2 PATCH parse errors (code-gate-reviewer-1 F2).** A PATCH body that cannot be parsed (wrong type, NUL) is 400 before the id lookup, because Jackson parses it before the controller runs; the 400 is the same whether or not the id exists, so nothing leaks. D5 and design D-3 now say so; no code change. API behaviour, so the engineer should look. To undo, revert d290a87a.
- **C3 R3-S8 fixture.** The `teacher_students` foreign keys on main did not cascade on user deletion; main has no user deletion. Issue #800 is now fixed in this PR by C5.
- **C4 Indexes for the foreign keys** (engineer's decision, final review 2026-12-21). V34 gets plain btree indexes `vocabulary_entries_teacher_idx (teacher_id)`, `vocabulary_entries_course_idx (course_id)`, `vocabulary_entries_lesson_idx (lesson_id)` and `vocabulary_entries_item_idx (item_id)`. Without them each item, lesson or course delete (on delete set null) and each teacher delete (cascade) scans the whole table while the teacher's row is held, and the teacher's students wait. `teacher_id` is not a prefix of an existing index (the dedup and student indexes start with `student_id`). V34 is not merged, so it is edited in place.
- **C5 teacher_students cascade** (engineer's decision, final review 2026-12-21, issue #800). A new migration `V35__teacher_students_cascade.sql` replaces the two `teacher_students` foreign keys to `users` (V3, `teacher_students_teacher_id_fkey` and `teacher_students_student_id_fkey`) with `on delete cascade` versions. A separate V35 rather than V34, decided by the orchestrator in the unattended run: it changes another table, so V34 stays about vocabulary; no other open PR of the set adds a migration, so V35 is free. To undo, delete V35 before the merge.
- **C6 R3-S8 fixture** (run decision, an approved test changed; engineer must look). The two manual `delete from teacher_students` lines in the R3-S8 test fixture are removed; the user deletes now go through the cascade of C5. The THEN and every assertion are unchanged; the fixture now also exercises the C5 cascade. Checked by a fresh reviewer on the test diff.
- **C7 No new scenario** (decided by the orchestrator in the unattended run). No endpoint on main deletes a user, and R3-S8's WHEN already says the deletions are direct deletes in the test fixture, so the scenario text stays; the cascade is a constraint and R3-S8 tests it (no migration-only test, engineer's rule). Design note only.
- **C8 `itemId` follows `lesson`** (engineer's final-review finding, accepted; engineer must look, API behaviour). In every entry response `itemId` is null whenever `lesson` is null, for example after the course is unassigned (the stored `item_id` stays set, like `lesson_id`). R2 and R2-S6 say so; D-4 shows `e.item_id` only when the lesson row is joined. To undo, revert the commit that adds it.
- **C9 PATCH with no body or `null` stays 400** (engineer's final-review finding, rejected, no change; engineer must look, API behaviour). A missing body or the JSON literal `null` is 400 for every id: the required `@RequestBody` rejects it through `HttpMessageNotReadableException` before the controller runs, the "body that cannot be parsed" case of D5 and C2, with the same answer whether or not the id exists, so nothing leaks. R3-S5's "invalid body" is a parseable body that fails validation, which stays 404. Only design D-3 gets a sentence. To undo, revert the commit that adds it.
- **C10 Create reads the course through the assignment first** (finding accepted; routine). Create reads the course with `course_assignments` on the caller (404 when missing or not assigned) without a lock, then takes the teacher's user row `FOR SHARE`; the lock order stays teacher, student, assignment and `lockAssignment` re-checks under the lock, so a student cannot lock another teacher's row with a known course id. Design create steps 2-3 and C1 are amended. A deactivated student's old session is already 401 in the session filter, so only a student deactivated while the request runs can see the 404 of an unassigned course before the 401 of the lock; that leaks nothing (design D-2). No new scenario and no automated test: a test would have to hold a lock in a parallel transaction, as for C1. To undo, revert the commit that adds it.
- **C11 `updated_at` always moves** (finding accepted in part; routine). An edit sets `updated_at = greatest(:now, updated_at + interval '1 millisecond')`, so `updatedAt` moves on each change even when the clock, truncated to milliseconds, has not moved since the create or the last edit. R3-S1 already says it moves on each change, so the spec is unchanged; a new test pins it with a clock that does not advance. The claim that the R3-S1 test can fail at random is rejected: it advances its test clock by one minute before each patch. Design D-3 is updated. To undo, revert the commit that adds it.

## Why

A student reading a course in a language they learn wants to keep the words they meet, with a translation in their own language and a sentence of context, and to find them again. The dictionary is the base of the translation, practice and teacher-view features that follow (#434, #436, #576, #591).

## What changes

- New table `vocabulary_entries` (migration V34) and a feature package `com.teachdash.vocabulary` (`api`, `domain`, `persistence`).
- `POST /api/student/vocabulary` creates an entry in an assigned course; the pair (source language = the course's target language, translation language = the student's native language) is fixed by the server and refused with 409 `TRANSLATION_NOT_APPLICABLE` when there is none (R1). Duplicates (ignoring case, ё = е) and entries over 2000 per student are 409.
- `GET /api/student/vocabulary` lists the student's own entries, paged and searchable, lesson groups kept together (R2).
- `PATCH` and `DELETE /api/student/vocabulary/{id}` edit and delete the student's own entries; entries stay when a lesson is closed, a course is unassigned or the teacher removes the student, are deleted with the student or the owning teacher, and lose their source ids when the source is deleted (R3).
- Entries carry `teacher_id` (the course's owner) for the teacher view of #434; a student never reads another student's entries (constitution section 8).

## Out of scope

- Any teacher or admin access to entries (#434); student data is never readable by admin.
- Adding many entries from pasted lines (#591), the trainer and the `practice` field (#576), the translation endpoint (#436), an export.
- Any frontend.
- Changing list-paging R1 (its rules are restated as vocabulary R2) and student-content.

## Capabilities

- New: `vocabulary` (R1 create, R2 list, R3 edit and delete; the reserved range, unused numbers stay unused). Backend only, one layer, 3 requirements (the limit is 3).
- Modified: none.

## Impact

- Backend: new package `vocabulary`; two migrations (V34 vocabulary_entries; V35 teacher_students cascade, C5); one line in `application.properties`; the exception code `TRANSLATION_NOT_APPLICABLE` (new, inline); no new dependency.
- API: new endpoints under `/api/student/vocabulary`.
- Docs: none beyond the artifacts. Logs, traces and metrics carry ids, sizes and outcomes only, never entry texts.
