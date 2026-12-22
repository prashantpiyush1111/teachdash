# Design: vocabulary-teacher

## Context

See `proposal.md` for the decisions D1-D16. The `vocabulary` package (`api`, `domain`, `persistence`, constitution section 3) already serves the student side over `vocabulary_entries` (V34, columns `student_id`, `teacher_id`, `added_by`, `course_id`, `lesson_id`, `item_id`). The teacher side is added to the same package. Reused: `/api/teacher/**` needs `TEACHER` in `SecurityConfig`, so 401 and 403 come before any 404; `EnrolmentQueryService.studentOfTeacher` for the student 404; `CourseRepository.findByIdAndTeacher` for an own course; `course_assignments` for the assignment; `LikePattern`, `PagedResponse<T>` and the list query of #433; the `TITLE_TAKEN`-style duplicate translation already in `VocabularyService`; `CacheControl.noStore()` on 2xx answers. Teacher scoping (constitution section 8): the teacher reaches a student through `teacher_students` and an entry through `teacher_id`; admin never reads dictionaries (the filter chain gives 403).

## Goals / Non-Goals

- Goal: the three requirements of `specs/vocabulary/spec.md`, with scoping at student, course and entry level, no entry text in logs, traces or metrics (constitution section 5).
- Non-goals: practice (#576), import (#591), translation (#436), a frontend, a migration, a new dependency.

## Decisions

### D-1 No migration

V34 already has `teacher_id` (the course's teacher at create, frozen) and `added_by`. The dedup index is per student and pair, so an entry of the same student with another `teacher_id` blocks a duplicate and counts toward the cap while staying invisible (D2). No migration, no property.

### D-2 Controller and scoping

A new `TeacherVocabularyController` under `/api/teacher/students/{studentId}/vocabulary` with `GET` (list), `POST`, `GET /courses`, `PATCH /{id}` and `DELETE /{id}` (204), `no-store` on 2xx answers; errors carry `no-store` from the default security headers as on the student side. Each call first resolves the student with `EnrolmentQueryService.studentOfTeacher(teacherId, studentId)` (404 for another teacher's, unknown, removed or malformed id) before body validation (D3). That query has no `active` filter, so a deactivated student of the teacher is listed, edited and cleaned as an active one (D12). The list item and the response are the #433 `VocabularyEntryResponse`; no new response record. `addedBy` is included, so #576 can add `practice` to R4 items without a second shape.

### D-3 Service and repository: teacher-scoped variants

`VocabularyService` gets teacher-scoped methods that reuse the existing helpers (validation, `LikePattern`, duplicate translation, limit check); `VocabularyRepository` gets variants of the list, find-by-id, update and delete that add `and e.teacher_id = :teacherId` to the student filter. The list query is the one of #433 (D-4 there) with that extra condition, so order, groups, `q`, `courseId` and `lessonId` filters, paging errors and the null `course`, `lesson` and `itemId` of an unassigned course (D6) are the same code. PATCH and DELETE look the entry up by `id`, `student_id` and `teacher_id` (404 when none). Order: student 404; a missing or `null` body 400 (any id); then the entry 404; then field 400 and 409 (R3 rules). PATCH and DELETE read `teacher_students` only in the controller (`studentOfTeacher`), so an edit racing a student removal is possible; the impact is the edit of a removed student's entry, accepted (the removal does not change entries); the edit rules and the `updated_at` rule are those of R3. An entry added by the student is edited and deleted through the same path (D1). The POST/PATCH body is read as raw bytes and parsed after the student check, so any content type is accepted as JSON (no 415); the CSRF header and the 1 MB Caddy cap still apply. The PATCH body is parsed for syntax before the entry lookup and converted to the request type (where type errors arise) only after it, so an unknown entry is 404 even for `{"text": 5}`.

### D-4 Create path (shared with #591)

One transaction, one method with the teacher, the student and the course as inputs and `added_by` = `TEACHER`; #591's bulk import calls it per line. Steps: the student is resolved (D-2) and a deactivated student is 404 `NOT_FOUND` (D12); a missing body or an invalid body is 400; the course is read with `findByIdAndTeacher` and the assignment checked (404 for a foreign, unknown or unassigned course, no title in the body); the teacher's user row is locked first (`FOR SHARE`, the order of `CourseAssignmentService`), then the student row `FOR UPDATE`, so it cannot deadlock with the teacher's unassign, close or delete calls and serialises the cap; then, under the locks and as `VocabularyService.create` does with `lockAssignment`, the `teacher_students` row, the student's `active` flag and the course assignment are checked again (404 when gone), so a racing remove-student or unassign (they take the teacher row `FOR UPDATE`) cannot leave an entry (R5-S14). The student row lock must not call `users.findActiveByIdForUpdate`, which gives 401 `UNAUTHENTICATED` for an inactive user (right only for the caller, wrong for a third party); the teacher path uses a lock by id that returns empty, mapped to 404; the teacher's own share lock checks `active` and a deactivated teacher is 401 `UNAUTHENTICATED`, as in the other teacher writes; PATCH and DELETE take no teacher lock and rely on the session check (accepted race, as on the student side); the pair rule gives `TRANSLATION_NOT_APPLICABLE`; the cap counts all of the student's entries; the insert (`teacher_id` = the teacher, `lesson_id`, `item_id` null) maps `DuplicateKeyException` to `DUPLICATE_ENTRY`. `lessonId` and `itemId` are not in the request record, so they are ignored. A foreign-key violation on insert (course deleted in the meantime) is 404, as on the student side.

### D-5 Courses query (R9)

One query over `courses` joined with `course_assignments` for the student, `c.teacher_id = :teacherId`, `c.target_language is not null and c.target_language <> :nativeLanguage`, `order by c.title collate "und-x-icu", c.id` (the collation of the other teacher lists: case does not decide before the letters do, and Cyrillic after Latin; `id` is a deterministic second key never reached for one teacher, since `courses_teacher_title_uq` makes titles unique ignoring case); `nativeLanguage` is the student's. No paging, no cap filter (D4).

### D-6 Logging

No log line, span attribute or metric tag carries `text`, `translation` or `context`; logs carry ids and outcome codes. Request records hide their texts in `toString`.

### D-7 Purpose sentence

The Purpose of `openspec/specs/vocabulary/spec.md` says the dictionary is "listed, searched, edited and deleted by the student only". The archive sync updates that sentence to include the teacher of the student (this delta does not carry a Purpose); a task checkbox covers it. The same step corrects the R1-S8 sentence "no endpoint on main changes a student's native language" (D13), since `PATCH /api/teacher/students/{id}` does; there is no MODIFIED R1.

### D-8 Scenario coverage notes

Another teacher's access is tested at each level: R4-S3 (another teacher's student and an entry with another `teacher_id`), R5-S2 (a foreign course and one not assigned), R5-S9 (entries of another teacher, student and unknown ids, and B on A's student), R9-S3. R5-S13 covers a deactivated student, R5-S14 the race of a removal or unassignment with an add. Entries with another `teacher_id` are stored directly in the fixtures, since no endpoint creates them for a student who now has another teacher. The "student removed from the teacher" fixture uses the existing remove endpoint. R5-S12 proves the student side is unchanged.

## Risks / Trade-offs

- A teacher meets 409 `DUPLICATE_ENTRY` or `VOCABULARY_LIMIT_REACHED` caused by an entry they cannot see (D2), so a teacher can probe whether a word or a full dictionary exists under another `teacher_id`. Accepted (D11): the 409 carries only the code. The alternative, a per-teacher index and cap, needs a migration and would change the student side; it is left to the engineer's look.
- The create path takes locks in the order teacher, student; a new caller must keep it.

## Migration Plan

None. Deploy as usual; no data change.

## Dependencies

#433 vocabulary-entries (merged). Consumers: #576, #591, #499, #592.
