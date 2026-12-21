# Design: vocabulary-entries

## Context

See `proposal.md` for the motivation, the decisions and D1-D14. A student's dictionary is a new feature package `com.teachdash.vocabulary` (`api`, `domain`, `persistence`, constitution section 3) over a new table. The existing code it reuses: `/api/student/**` needs `STUDENT` in `SecurityConfig`; `AnswerRepository.lockAssignment` and `lockOpenLesson` (the open-lesson rule of `student-content` R4, locks FOR KEY SHARE and FOR SHARE until the commit); `users.findActiveByIdForUpdate`; `common/search/LikePattern`; `PagedResponse<T>`; the `TITLE_TAKEN` pattern (unique index plus `DuplicateKeyException`); `CacheControl.noStore()` as in `ProgressController`. Teacher scoping (constitution section 8): the student is the owner and every query filters on the logged-in student's id; `teacher_id` is stored for #434 and tested.

## Goals / Non-Goals

- Goal: the three requirements of `specs/vocabulary/spec.md`, race-safe, with no entry text in logs, traces or metrics (constitution section 5).
- Non-goals: teacher access (#434), translate-selection (#436), import (#591), practice (#576), a frontend, a new dependency.

## Decisions

### D-1 Migration `V34__vocabulary_entries.sql`

Added by this change, with `V35__teacher_students_cascade.sql` (C5); renumber at merge if another migration lands first:

```sql
create table vocabulary_entries (
    id                   uuid         primary key,
    student_id           uuid         not null references users (id) on delete cascade,
    teacher_id           uuid         not null references users (id) on delete cascade,
    course_id            uuid         references courses (id) on delete set null,
    lesson_id            uuid         references lessons (id) on delete set null,
    item_id              uuid         references items (id) on delete set null,
    text                 text         not null,
    translation          text         not null,
    context              text,
    source_language      varchar(2)   not null references languages (code),
    translation_language varchar(2)   not null references languages (code),
    added_by             text         not null check (added_by in ('STUDENT', 'TEACHER')),
    created_at           timestamptz  not null,
    updated_at           timestamptz  not null
);
create unique index vocabulary_entries_dedup_uq
    on vocabulary_entries (student_id, source_language, translation_language, translate(lower(text), 'ё', 'е'));
create index vocabulary_entries_student_idx on vocabulary_entries (student_id, created_at desc, id);
create index vocabulary_entries_teacher_idx on vocabulary_entries (teacher_id);
create index vocabulary_entries_course_idx on vocabulary_entries (course_id);
create index vocabulary_entries_lesson_idx on vocabulary_entries (lesson_id);
create index vocabulary_entries_item_idx on vocabulary_entries (item_id);
```

`teacher_id` is `courses.teacher_id` at create (D13 pair and owner fixed); a teacher's deletion cascades from it and from the course (`courses.teacher_id` cascades too). The `added_by` check allows `TEACHER` already so #434 needs no migration change; this change writes only `STUDENT`. The dedup index uses a `translate(lower(...))` expression, which is immutable, so it is allowed in an index; the same expression is used by the search. Length rules are in the request records (D3), not in the table, as for items.

The four indexes serve the foreign-key actions (set null on item, lesson and course delete; cascade on teacher delete) so they do not scan the table (C4). V35 makes the `teacher_students` foreign keys to `users` cascade (C5, #800), so deleting a user no longer needs the `teacher_students` rows removed first.

### D-2 Create flow (one transaction)

1. Body validation (`@NotBlank @Size`, `lessonId` required when `itemId` is sent, a blank `context` becomes null).
2. Read the course through the student's assignment without a lock (`courses join course_assignments on course_id and student_id = the caller`; 404 when the course is missing or not assigned), so a student cannot lock another teacher's row with a known course id; then lock that teacher's user row `FOR SHARE`, as the teacher flows lock the teacher before the assignment (the order stays teacher, student, assignment, and `lockAssignment` re-checks under the lock); then lock the student's user row (`findActiveByIdForUpdate`; a deactivated student is 401 `UNAUTHENTICATED`) so the limit count and the insert of one student are serialised; a parallel insert of a duplicate is stopped by the unique index in any case (D4).
3. `lockAssignment(student, course)`; false is 404. When `lessonId` is sent, `lockOpenLesson(student, course, lessonId)`; false is 404. When `itemId` is sent, the item must be in a part of that lesson (`items.part_id` to `parts.lesson_id`), read `FOR KEY SHARE`; else 404.
4. Languages: the course's `target_language` (null gives `TRANSLATION_NOT_APPLICABLE`) and the student's `native_language` (never null, V10); equal gives `TRANSLATION_NOT_APPLICABLE`. The code is an inline `new ApiException(HttpStatus.CONFLICT, "TRANSLATION_NOT_APPLICABLE")` in the vocabulary service (D1); #436 reuses it.
5. Count the student's entries; at or over `teachdash.vocabulary.max-per-student` is `VOCABULARY_LIMIT_REACHED`.
6. Insert; `DuplicateKeyException` on the dedup index is `DUPLICATE_ENTRY`.
7. Return 201 and the entry read back with its `course`/`lesson` objects (D-4).

The check order is the proposal's D5, so a missing course is 404 before the language 409, and the limit comes before the duplicate. A deactivated student's old session is already 401 in the session filter before the controller (R1's auth scenario); only a student deactivated while the request runs can see the 404 of an unassigned course before the 401 of the lock (C10), which leaks nothing. The three 409s are plain problems with only the code (D6); no response carries the submitted text.

### D-3 Edit and delete

`PATCH` binds a plain request record with nullable `text`, `translation` and `context` (D9): absent and null both mean keep, so no absent-versus-null mechanism is used; a blank `text` or `translation` is 400 `REQUIRED` and an empty or blank `context` clears it. Unknown properties are ignored exactly as on main (Spring Boot does not fail on unknown properties of a typed body; no `UNKNOWN_FIELD`, no name echoed); a wrong type is `INVALID_TYPE` and NUL or a lone surrogate is `INVALID_FORMAT` through the existing handler and `NulRejectingJsonConfig`, the same for the create body. The entry is found by `id and student_id` (another student's or unknown id is 404 before the body is validated, D5; a body that cannot be parsed, a wrong type, NUL or a lone surrogate, is 400 before the lookup because Jackson parses it before the controller runs, and the 400 is the same whether or not the id exists; a missing or `null` body counts as a body that cannot be parsed, because the required `@RequestBody` rejects it before the controller runs), locked `FOR UPDATE`, changed, and saved with `updated_at = greatest(:now, updated_at + interval '1 millisecond')`, so it moves on every change even when the millisecond clock has not moved; the duplicate check is the same index and exception translation as create. `DELETE` is `delete ... where id and student_id`, 404 when no row. A malformed path id is 404 through the existing handler (api-errors R3).

### D-4 List query

One SQL statement through `JdbcClient`, parameters bound, filtering `e.student_id = :studentId`. The shown course is `courses c join course_assignments ca on ca.course_id = c.id and ca.student_id = e.student_id` (left join: null when deleted or not assigned); the shown item id is `case when l.id is not null then e.item_id end`, so `itemId` is null whenever the shown lesson is null; the shown lesson is `lessons l on l.id = e.lesson_id and l.course_id = e.course_id` joined only when the assignment row exists. Sort key: `shown_lesson_id is null`, then `max(e.created_at) over (partition by shown_lesson_id)` descending for groups, then `shown_lesson_id` (stable between groups with equal newest time), then `e.created_at desc, e.id`. The no-lesson group is not partitioned (its order is `created_at desc, e.id`). `q` uses `LikePattern` over `translate(lower(x), 'ё', 'е')` of `text`, `translation` and `context` with `escape '\'`; `total` is a count with the same filters; `courseId` and `lessonId` filters compare `e.course_id` and `e.lesson_id` (the stored ids, D12); `page`, `size` and `q` validation reuses the list-paging R1 checks (`VALIDATION_FAILED` codes, `TOO_LONG` for `q`). A malformed `courseId` or `lessonId` is a binding type error giving `INVALID_TYPE` on that field.

### D-5 Responses and headers

One response record `VocabularyEntryResponse` (`id`, `text`, `translation`, `context`, `sourceLanguage`, `translationLanguage`, `course {id, title}`, `lesson {id, title}`, `itemId`, `addedBy`, `createdAt`, `updatedAt`) is used by POST, PATCH and the list. `SecurityConfig` has no header customisation, so Spring Security's default `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` is already on 401, 403 and on every thrown `ApiException` problem (404 and 409 included); the controller sets `CacheControl.noStore()` explicitly only on 2xx answers and adds no error-header code.

### D-6 Configuration and logging

`teachdash.vocabulary.max-per-student=2000` in `application.properties` (D14); tests override it with `@TestPropertySource`. No log line, span attribute or metric tag carries `text`, `translation` or `context`; logs carry the entry id, the student id and the outcome code only. Request records hide their texts in `toString`.

### D-7 Scenario coverage notes

The lifecycle scenarios (R3-S7 to R3-S9) prove the foreign-key actions of the migration through the existing endpoints (close lesson, remove the student from the course, delete item, lesson and course); the user deletions of R3-S8 and the native-language change of R1-S8 have no endpoint on main and are done by direct SQL in the test fixture, and the R3-S8 user deletes also prove the V35 cascade (C6); no test only proves that the migration ran. The teacher-scoping scenarios (R2-S7, R3-S5) cover students of two teachers. Texts are stored as sent and the dedup index does not trim (proposal D3), so " apple" and "apple" are two entries.

## Risks / Trade-offs

- [`application.properties` conflicts with #797 and #798] one-line add; resolve at merge.
- [The migration number may collide] renumber at merge (#98 reports duplicates).
- [The list order query is a window function over the student's entries] at most 2000 rows per student, so the cost is small; the student index covers the filter.
- [`TRANSLATION_NOT_APPLICABLE` duplicated if #436 lands first] whichever lands second reuses the literal; the rule and order are the same.
- [Deleting a teacher deletes the students' entries made in that teacher's courses] accepted by the engineer (issue Decisions).

## Migration Plan

Flyway runs `V34__vocabulary_entries.sql` on start; the table is new, nothing is backfilled. Rollback: drop the table in a new migration (migrations are forward-only).

## Dependencies

None added.
