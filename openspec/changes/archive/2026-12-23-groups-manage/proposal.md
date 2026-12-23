# Proposal

## Clarifications

Issue #454. The issue text is the scope. The engineer delegated all gates and questions of this run to the main agent. "Source" says where an answer comes from: "issue" is fixed by the issue; "MA" is decided by the main agent on the engineer's delegation.

| # | Question | Answer | Source |
|---|---|---|---|
| 1 | Scope? | Backend only, new capability `groups`: R1 create, list and read, R2 rename and delete, R3 members, cascades and scoping. Assigning courses to a group (#455) and any UI are out. | issue |
| 2 | Migration number? | The next number free on `origin/main`: `V41` now. The parked `class-create` (PR #913) also has `V41`; whichever merges second renumbers. | decided by the main agent on the engineer's delegation |
| 3 | Order of checks? | As the platform does it: CSRF (403 `CSRF_INVALID`) before session and role; role (403 `FORBIDDEN`) or deactivated or no session (401 `UNAUTHENTICATED`); malformed id (404); input (400); foreign or unknown group (404); then limits and duplicates (409). A GET has no CSRF check. | decided by the main agent on the engineer's delegation |
| 4 | Order of create checks? | Validation 400, then `GROUP_LIMIT_REACHED`, then `TITLE_TAKEN`, so a duplicate name at 50 groups answers `GROUP_LIMIT_REACHED`. `GROUP_LIMIT_REACHED` and `GROUP_FULL` carry no `errors`. | decided by the main agent on the engineer's delegation |
| 5 | Locks? | Every group write (create, rename, delete, add, remove) first takes the teacher's user row lock with `users.findActiveByIdForUpdate`; not found gives 401. Student removal and teacher deactivation lock the same row, so counts, duplicates, removal and deactivation are serialised. No separate group row lock. | decided by the main agent on the engineer's delegation |
| 6 | Name rule and uniqueness? | The course title rule in full: `Normalize.name` (outer whitespace, control and format characters trimmed) and `@Title`. Uniqueness compares `lower(name)` in PostgreSQL per teacher, Cyrillic included, backed by the unique index `student_groups_teacher_name_uq (teacher_id, lower(name))`; a violation of that index is 409 `TITLE_TAKEN` with field `name`, never a 500. As for courses there is no NFC normalisation, and inner spaces are kept and significant: "Group A" and "Group  A" are two names, and so are a composed and a decomposed "й". Stored as sent after trimming. | decided by the main agent on the engineer's delegation |
| 7 | Rename? | The own name unchanged and a case-only change are 200, and the new spelling is stored. Allowed at 50 groups. `PATCH` returns 200 `{id, name, createdAt, memberCount}`; other body fields are ignored; `createdAt` never changes; there is no `updatedAt`. A foreign or unknown id is 404 even when the name is taken by an own group. | decided by the main agent on the engineer's delegation |
| 8 | Read one group? | `{id, name, createdAt, memberCount, members: [{id, name}]}`; `memberCount` is the number of members returned. `POST` returns `memberCount` 0. | decided by the main agent on the engineer's delegation |
| 9 | Order? | By name `collate "und-x-icu"`, then id, for groups and members, as student-enrolment R2: case-insensitive first, Latin before Cyrillic. | issue; decided by the main agent on the engineer's delegation |
| 10 | Order of add checks? | Group 404, student 404, already a member 204 (time kept, also when full), 30 members 409 `GROUP_FULL`, insert 204. So a foreign student on a full group is 404. The request body and unknown query parameters are not read. Any row in `teacher_students` of the caller is an own student. | decided by the main agent on the engineer's delegation |
| 11 | Remove a member? | 404 for a foreign, unknown or malformed group or student and for a non-member, one identical answer. | decided by the main agent on the engineer's delegation |
| 12 | Membership time? | The first time is stored (`created_at`) and not exposed; tests read it from the table. | decided by the main agent on the engineer's delegation |
| 13 | Limits in configuration? | `teachdash.groups.max-per-teacher=50` and `teachdash.groups.max-members=30` in `application.properties`. | decided by the main agent on the engineer's delegation |
| 14 | Deactivation? | A synchronous `@EventListener` on `TeacherDeactivated` deletes the teacher's groups; memberships go by cascade. The result does not depend on the order of this listener and the enrolment listener. Reactivating restores nothing. | decided by the main agent on the engineer's delegation |
| 15 | Query strings? | The change reads no query parameters, so the `%zz` query-string problem found in #448 does not apply. | decided by the main agent on the engineer's delegation |
| 16 | A blank encoded path id (`%20`)? | Replaced by row 18. | decided by the main agent on the engineer's delegation |
| 17 | Research? | No research agent: the pattern exists in the code and the orchestrator read it (below). | decided by the main agent on the engineer's delegation |
| 18 | A blank encoded path id (`%20`), after the spec critique (replaces row 16)? | It is a malformed id and answers 404 `NOT_FOUND`. The main spec `api-errors` R3 already requires this on every endpoint and the code does not do it, so the shared `ApiExceptionHandler` gets one small override of `handleMissingPathVariable` (404 when the value is missing after conversion, otherwise the framework's answer as today). Easy to undo: one method. | decided by the main agent on the engineer's delegation |
| 19 | More scenarios than the issue's "about 20"? | Yes, because edge cases found later than the spec cost a new tests gate. The workflow does not limit scenarios. The three-requirement limit holds. | decided by the main agent on the engineer's delegation |
| 20 | Why is `api-errors` R2 modified? | `TITLE_TAKEN` has field `name` for a group (fixed by the issue), where the main spec knows only `title`. | decided by the main agent on the engineer's delegation |
| 21 | Tests stricter than the scenarios? | The pass-1 review found three cases the requirements demand and the scenarios do not spell out: an add to another teacher's group that already has that member or is full (404, R3), `memberCount` 0 in the rename answer of an empty group (R2), and a zero-width space trimmed at a rename (R2, "under R1's name rules"). They are tested under R3-S6, R2-S2 and R2-S1; the spec is unchanged. | decided by the main agent on the engineer's delegation |
| 22 | Tests added after the tests approval? | The slice review of the code found three behaviours of the design that no test proves: a failure of the group cleanup rolls the teacher's deactivation back (D6), `createdAt` is returned as stored, in whole milliseconds (D2), and a limit below 1 is refused at start. Tests are added, no approved test is changed or weakened, the code already behaves so and the spec is unchanged. The tests gate is requested again. | decided by the main agent on the engineer's delegation |

## Research angles

The main agent agreed, on the engineer's delegation, that no research agent was needed (row 17). Conclusions from the orchestrator's code read:

- `CourseAssignmentService` and its repository show the pattern: teacher row lock, ownership check, `insert ... on conflict do nothing`, composite foreign key `(teacher_id, student_id)` to `teacher_students` on delete cascade, index on `(teacher_id, student_id)`. A malformed `UUID` path id is 404 in `ApiExceptionHandler.handleTypeMismatch`; a blank one (`%20`) converts to null, is not handled there and answers 400 today.
- `CourseService` checks the limit and inserts under the teacher lock and translates the duplicate by the constraint name; the course request records normalise in the compact constructor.
- `ShareLinkDeactivationListener` is the model for the groups listener. `TeacherAdminService.deactivateTeacher` updates (locks) the teacher row before it publishes the event.
- `teacher_students` rows are deleted only through `AssignmentEnding`, with the teacher row locked; production code has no `delete from users`.
- NUL and lone surrogates are rejected at body binding (`INVALID_FORMAT`, api-errors R1-S6, R1-S13); non-string JSON is `INVALID_TYPE`; no or broken body is `MALFORMED_REQUEST`.
- Open PRs: the frontend ones add no `groups` spec; #913 is `class-create` (schedule).

## Why

A teacher with many students has to handle them one by one. Named groups let the teacher keep them together, and #455 will assign courses to a whole group.

## What Changes

- New tables `student_groups` and `student_group_members` (migration `V41`).
- `POST`, `GET` (list and one), `PATCH` and `DELETE` under `/api/teacher/groups` (R1, R2).
- `PUT` and `DELETE /api/teacher/groups/{id}/students/{studentId}`; memberships end with the student's removal, groups with the teacher's deactivation (R3).
- New error codes `GROUP_LIMIT_REACHED` and `GROUP_FULL`. `TITLE_TAKEN` is reused with the field `name`.
- A blank encoded path id (`%20`) answers 404 `NOT_FOUND` on every endpoint, where it answers 400 today.

## Capabilities

### New Capabilities
- `groups`: a teacher's named groups of students: create, list, read, rename, delete, members.

### Modified Capabilities
- `api-errors`: R2 says `TITLE_TAKEN` always names the field `title`; for a group the field is `name` (issue #454). Its text is also shortened below 500 characters; no other behaviour changes and every scenario is kept. R3 keeps its text and gains a scenario for a blank encoded id, which the code does not satisfy today (row 18).

## Out of scope

- Assigning courses to a group and what adding a member then grants (#455).
- Any UI, including the message a future screen shows for `TITLE_TAKEN` on a group.
- Changing a student's courses, lesson access or answers through a group.

## Impact

- Backend: new package `com.teachdash.groups`; two new properties. It reads `teacher_students` through the existing `TeacherStudentRepository.exists` and listens to `TeacherDeactivated`.
- Shared: `common/ApiExceptionHandler` overrides `handleMissingPathVariable` (row 18).
- Removing a student and deactivating a teacher now also delete memberships and groups (stated in `groups` R3, no `student-enrolment` change).
- No new dependency.
