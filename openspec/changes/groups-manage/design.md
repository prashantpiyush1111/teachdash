# Design: groups-manage

## Context

See proposal.md. Current state:

- `teacher_students` has primary key `(teacher_id, student_id)` and unique `student_id`; its rows are deleted only through `AssignmentEnding`, whose callers hold the teacher's user row lock.
- `course_assignments` (`V18`) is the pattern for a teacher-to-student link table with composite foreign keys.
- `TeacherAdminService.deactivateTeacher` updates (and so locks) the teacher row, then publishes `TeacherDeactivated` in the same transaction.
- Teacher-owned data carries `teacher_id`, and every query is scoped by it (constitution section 8).

## Goals / Non-Goals

**Goals:** the `groups` behaviour, with cleanup that no code path can forget.

**Non-Goals:** courses of a group (#455), UI, pagination, other changes to the shared exception handler than the one for a blank path id (D4).

## Decisions

### D1. Tables, migration `V41__student_groups.sql`

```sql
create table student_groups (
    id         uuid         primary key,
    teacher_id uuid         not null references users (id) on delete cascade,
    name       varchar(200) not null,
    created_at timestamptz  not null,
    unique (id, teacher_id)
);
create unique index student_groups_teacher_name_uq on student_groups (teacher_id, lower(name));

create table student_group_members (
    group_id   uuid        not null,
    student_id uuid        not null,
    teacher_id uuid        not null,
    created_at timestamptz not null,
    primary key (group_id, student_id),
    foreign key (group_id, teacher_id)
        references student_groups (id, teacher_id) on delete cascade,
    foreign key (teacher_id, student_id)
        references teacher_students (teacher_id, student_id) on delete cascade
);
create index student_group_members_teacher_student_idx
    on student_group_members (teacher_id, student_id);
```

- Both composite keys carry `teacher_id`, so a membership can exist only when the group and the student belong to one teacher, whatever code inserts it.
- Deleting a group deletes its memberships; removing a student deletes that student's memberships. Neither needs Java code (`AssignmentEnding` is unchanged).
- The primary key serves the count and the member list; the second index serves the cascade from `teacher_students`.
- The unique index also serves the list and the count by teacher. It is the only duplicate check: no pre-select.
- `V41` is the next free number on `origin/main`. PR #913 (`class-create`) also has `V41`; whichever merges second renumbers. Compare again before the code gate.

### D2. Package and endpoints

New package `com.teachdash.groups`, no `SecurityConfig` change (`/api/teacher/**` is TEACHER):

- `api/GroupController`, and in `api/dto` the request records (`@Title String name`, normalised by `Normalize.name` in the compact constructor) and the responses `GroupResponse(id, name, createdAt, memberCount)` and `GroupDetailResponse(id, name, createdAt, memberCount, members)`.
- `domain/GroupService`, the records it returns, and `GroupDeactivationListener`.
- `persistence/GroupRepository` on `JdbcClient`.

Path ids are `UUID` and the first controller parameters, so a malformed id, a blank encoded one included (D4), is 404 before the body is read. Properties in `application.properties`: `teachdash.groups.max-per-teacher=50`, `teachdash.groups.max-members=30`; a value below 1 stops the application at start. `createdAt` comes from the `Clock`, truncated to milliseconds.

The student check reuses `TeacherStudentRepository.exists(teacherId, studentId)`.

### D3. Lock order and flows

Every write is one transaction that first calls `users.findActiveByIdForUpdate(teacherId)` (none gives 401). Then:

| Write | Steps after the lock |
|---|---|
| create | count >= limit: 409 `GROUP_LIMIT_REACHED`; insert; duplicate index: 409 `TITLE_TAKEN` |
| rename | update `where id and teacher_id` (no row: 404; duplicate index: 409 `TITLE_TAKEN`); read back with the count |
| delete | delete `where id and teacher_id` (no row: 404) |
| add | group of the teacher (404); own student (404); already a member (204); count >= limit (409 `GROUP_FULL`); insert |
| remove | delete `where group_id, student_id, teacher_id` (no row: 404, which covers every not-found case) |

The teacher row is the only explicit lock and is always first, the same row that student removal and deactivation lock, so the limits are exact and each race has one of two orders. No separate group row lock: every writer of a group holds the teacher row.

Reads take no lock. Under read committed a group deleted between the two statements of "read one" gives the group with an empty member list; accepted.

### D4. Errors

A `DuplicateKeyException` whose constraint is `student_groups_teacher_name_uq` becomes `ApiException.field(CONFLICT, "TITLE_TAKEN", "name")`, as `CourseService.translateDuplicate` does; any other duplicate is rethrown. All other codes come from existing handling: `ApiExceptionHandler` (`VALIDATION_FAILED`, `MALFORMED_REQUEST`, `UNSUPPORTED_MEDIA_TYPE`, 404 for a path id), `StrictStringJsonConfig` and `NulRejectingJsonConfig`. `api-errors` R2 is modified because it named the field `title` for every `TITLE_TAKEN`.

One change to shared code: a blank encoded path id (`%20`) converts to a null `UUID`, so Spring raises `MissingPathVariableException` (400), not a type mismatch. `ApiExceptionHandler` overrides `handleMissingPathVariable`: when `ex.isMissingAfterConversion()` it answers 404 `NOT_FOUND` without `errors`; otherwise the framework's answer is kept. This makes every `UUID` path id keep `api-errors` R3, not only those of groups; security still answers 401 or 403 first.

### D5. Order and counts, without N+1

- List: one statement, `student_groups left join student_group_members` with `count(m.student_id)`, `group by g.id`, `where g.teacher_id`, `order by g.name collate "und-x-icu", g.id`.
- One group: the group row, then the members joined to `users`, `order by u.name collate "und-x-icu", u.id`; `memberCount` is the size of that list.

The `id` tie-break is kept for the same order rule as student-enrolment R2. It decides between members with equal names. Between groups it cannot be reached: two groups of one teacher never have identical names, and the collation is deterministic, so no scenario tests it for groups.

### D6. Deactivation listener

A package-private component with a synchronous `@EventListener` on `TeacherDeactivated`, as `ShareLinkDeactivationListener`, deletes the teacher's groups. Memberships go by cascade, both from the groups and from the enrolment listener's delete of `teacher_students`, so the listener order does not matter. A failure rolls the deactivation back.

### D7. What #455 builds on

`unique (id, teacher_id)` is the target for a later group-to-course table with a composite foreign key. "A member was added" is one place, the insert in the add flow under the teacher lock, where #455 can grant access to the new member. #455 needs no change to these tables.

### D8. Tests and helpers

Tests extend `support.ApiTest` in `groups/api/`: `CreateGroupTest`, `ReadGroupsTest`, `RenameGroupTest`, `DeleteGroupTest`, `GroupMembersTest`, `GroupMembersCleanupTest`; the start check of the limits is a unit test, `groups/domain/GroupServiceTest`; `api-errors/R3-S3` goes into the existing `common/MalformedIdTest`. A `%20` request is sent with the path as written, not encoded a second time. GIVEN creates groups and memberships by direct inserts (new helpers), never through the endpoints under test. `cleanDatabase` truncates every public table, so the new ones need nothing. Race scenarios use `Parallel`.

## Dependencies

None added.

## Risks / Trade-offs

- [Cascades are invisible in code] → R2-S6, R3-S9 and R3-S10 prove them; review the `V41` foreign keys.
- [The frontend maps `TITLE_TAKEN` to the course message] → no UI here; the groups UI issue needs its own text.
- [`V41` clash with #913] → renumber; Flyway fails on a duplicate.
- [The handler override changes every endpoint with a path id] → it acts only on a value missing after conversion, was 400 before, and is one method to remove.
- Logs hold ids only, never group or student names (constitution section 5).

## Migration Plan

`V41` only adds two tables, so a rollback to the previous image leaves them unused.

## Migrations

`V41__student_groups.sql`: `student_groups`, `student_group_members` and their indexes (D1).
