# Proposal: vocabulary-teacher

## Clarifications

Issue #434. The run is unattended; every gate and question is delegated to the main agent (the orchestrator acts for the main agent). The issue's Scope and Decisions are the engineer's written decisions and the main source of this change: teacher scoping at student, course and entry level, admin never reads dictionaries (constitution section 8), no entry text in logs (constitution section 5), the teacher may edit and delete every entry visible to them, `en` and `ru` content in scenarios, only the reserved requirement numbers R4, R5 and R9 (R6-R8 belong to #576, R10-R11 to #591; unused numbers stay unused). Items A and B are research conclusions; D1-D16 were decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo; D11-D13 after spec-critic round 1; D14-D16 after pass 1.

Engineer's run notes: all review and critic findings are fixed in the same PR with no follow-up issue; no migration in this batch; no merge of main unless GitHub reports a conflict; a CI failure in an untouched job may be rerun once.

Research (two angles, done; unattended, agreed by the orchestrator):

- **A, vocabulary code and spec R1-R3.** No migration: V34 has `teacher_id` NOT NULL (the course's teacher at create, frozen) and `added_by` STUDENT or TEACHER. The dedup unique index is per student and pair, not per teacher; the cap counts all of the student's entries. The student side filters by `student_id` only, so it already lists, edits and deletes teacher-added entries: no R2 or R3 behaviour changes. The Purpose line says "by the student only". The service and the repository need teacher-scoped variants (a `teacher_id` filter) and a create with an `added_by` parameter.
- **B, scoping patterns and consumers.** `/api/teacher/**` is TEACHER only in the filter chain (403 `FORBIDDEN`, 401 `UNAUTHENTICATED` before the controller). The student check is `EnrolmentQueryService.studentOfTeacher` (404); a malformed path id is 404. An own course is `CourseRepository.findByIdAndTeacher`; assignment is in `course_assignments`. `Cache-Control: no-store` is set per controller. Lock order is the teacher's user row first (`CourseAssignmentService`). A student's `native_language` is never null; a course's `target_language` may be. Consumers: #576 adds `practice` to the R4 items; #591 reuses the R5 create path; #499 and #592 use the R9 answer.

Decided by the main agent on the engineer's delegation (unattended run):

- **D1 Edit and delete.** The teacher may edit and delete every entry visible to them, including the student's own (the issue's decision).
- **D2 Visibility.** An entry is visible to a teacher when the student is theirs (`teacher_students`) and the entry's `teacher_id` is theirs. An entry of the same student with another `teacher_id` is not listed and is 404 on PATCH and DELETE. Such entries still count toward the per-student cap and the duplicate rule (the existing per-student index; no schema change). Easiest to undo. Engineer must look (access, API behaviour).
- **D3 Check order.** 401/403 (role), then student 404 (another teacher's, unknown, malformed), then for PATCH a missing or `null` body 400, entry 404, then field 400, 409; for DELETE entry 404; for POST body 400, then course 404 (foreign, unknown or not assigned), then 409 `TRANSLATION_NOT_APPLICABLE`, `VOCABULARY_LIMIT_REACHED`, `DUPLICATE_ENTRY` in R1's order. Student scoping comes before validation so a foreign student id never gets a field error. Routine.
- **D4 Course filter.** R9 filters by the pair rule only (target language set and not equal to the student's native language); no cap filter; an empty list is allowed.
- **D5 Teacher-added entry.** `teacher_id` is the current teacher, `addedBy` `TEACHER`, the course is set, lesson and item are null; `lessonId` and `itemId` in the body are ignored like any unknown property. Routine.
- **D6 Unassigned course.** An entry whose course was unassigned stays listed (`course` null as in R2) and editable and deletable. Routine.
- **D7 Removed student.** A student removed from the teacher is 404 on every teacher endpoint. Routine.
- **D8 Student side unchanged.** The student's endpoints do not change; one scenario shows the student listing, editing and deleting a teacher-added entry. R4 items share the student entry shape so #576 can add `practice`. Routine.
- **D9 Shared create path.** The teacher create is one service method with the `added_by` and course-ownership inputs, so #591 bulk import reuses it; lock order teacher row first. Routine.
- **D10 Languages and migration.** `en` and `ru` content in the scenarios (constitution section 9); no migration.
- **D11 Hidden-entry 409 accepted (decided on the engineer's delegation).** A teacher's 409 `DUPLICATE_ENTRY` or `VOCABULARY_LIMIT_REACHED` may be caused by the student's entries under another `teacher_id` (the per-student index and cap of #433). Accepted and recorded: the 409 carries only the code, no entry data; closing it needs a per-teacher index and cap (a migration, and a change of the student side). Easiest to undo. Engineer must look (access).
- **D12 Deactivated student (decided on the engineer's delegation).** For a deactivated student of the teacher, list, courses, `PATCH` and `DELETE` work as for an active student; `POST` is 404 `NOT_FOUND` (no new data for a deactivated account), never 401. Easiest to undo. Engineer must look (API behaviour).
- **D13 Stale main-spec sentence (decided on the engineer's delegation).** The `vocabulary` R1-S8 sentence "no endpoint on main changes a student's native language" is stale (`PATCH /api/teacher/students/{id}` does). It is fixed in this PR, not in an issue: the archive sync corrects it, like the Purpose sentence; no MODIFIED R1 (R1 is shared with #576 and #591). Routine.
- **D14 R9-S1 fixture (decided by the orchestrator in the unattended run).** `courses_teacher_title_uq` is unique on `(teacher_id, lower(title))`, so R9-S1 uses "Beta", "Alpha a", "alpha b" and "Ёж" and no exact tie; `id` stays only as a deterministic second key. Routine.
- **D15 R9-S1 foreign course (decided by the orchestrator in the unattended run).** A course of teacher B can only be assigned to a student of B (FK `course_assignments_teacher_id_student_id_fkey`), so the fixture says so. Routine.
- **D16 Body `courseId` format (decided by the orchestrator in the unattended run).** A malformed body `courseId` ("abc") is `INVALID_FORMAT` in R5-S3 (`@CanonicalUuid`, one rule per field); the query parameter `courseId` of R4 stays `INVALID_TYPE`. Routine.
- **D17 R5-S13 test fixed after approval (decided by the orchestrator in the unattended run, pass 2).** The approved R5-S13 test counted the entries after the delete had run, so it asserted 1 where any implementation gives 0. The count is now taken after the add and before the delete; no assertion is removed and the THEN is unchanged. Further assertions were added after approval (R4-S3, R5-S3, R5-S9: a foreign student with a malformed page, size or body is 404; a missing or null body is 400; an unknown entry with a wrong field type is 404), and a service test pins null lesson and item for teacher entries. Checked by `reviewer` rounds 4 and 5; tests gate re-requested. Engineer must look.
- **D18 No 415 on the teacher POST and PATCH (decided by the orchestrator in the unattended run, pass 2).** To keep D3 (student 404 before any 400) the body is read as raw bytes and parsed after the student check, so any content type is parsed as JSON (design D-2). Undo: `consumes = application/json` on the mappings. Engineer must look.
- **D19 Deactivated teacher on create (decided by the orchestrator in the unattended run, pass 2).** The create path re-checks under the teacher share lock that the teacher is active and answers 401 otherwise; PATCH and DELETE take no teacher lock and rely on the session check, as the student side does (design D-4). Routine.

## Why

A teacher who sees a student's difficulties wants to read the student's dictionary and to add, correct and remove words for them, in the pair the student learns. This is the teacher side of the dictionary of #433, and the base of the practice (#576), add dialog (#499) and import (#591, #592) features.

## What changes

- `GET /api/teacher/students/{studentId}/vocabulary` lists the entries of an own student visible to the teacher, with the paging, search, filters and order of R2 (R4).
- `POST` adds an entry in the teacher's own course assigned to the student, `addedBy` `TEACHER`; `PATCH` and `DELETE` on `.../vocabulary/{id}` edit and delete any visible entry (R5).
- `GET .../vocabulary/courses` gives `{nativeLanguage, courses}` for the add dialog (R9).
- Scoping at student, course and entry level, tested with another teacher at each level; a deactivated student of the teacher is read and edited but gets no new entry (D12); admin and student get 403, no session 401, `Cache-Control: no-store`.
- The student's endpoints are unchanged; the archive sync updates the Purpose sentence of the `vocabulary` spec (see design).

## Out of scope

- Notifications to the student; adding many words from pasted lines (#591); the trainer and the `practice` field (#576); the translation endpoint (#436); any frontend; a teacher reading entries of another teacher's student or of another teacher's course.

## Capabilities

- New requirements in `vocabulary`: R4 list, R5 add, edit and delete, R9 courses. Backend only, one layer, 3 requirements (the limit is 3). Modified: none.

## Impact

- Backend: the `vocabulary` package (teacher controller, teacher-scoped service and repository methods); no migration, no new dependency, no new property.
- API: new endpoints under `/api/teacher/students/{studentId}/vocabulary`.
- Docs: none beyond the artifacts. Logs, traces and metrics carry ids, sizes and outcomes only, never entry texts.
