# groups Specification

## Purpose
Lets a teacher keep their own students in named groups: create, list, read, rename and delete groups, and add or remove members.

## Requirements

### Requirement: R1 A teacher creates, lists and reads own groups
`POST /api/teacher/groups` `{name}` SHALL create the caller's group: 201 `{id, name, createdAt, memberCount}`. `GET` there lists own groups unpaginated; `GET .../{id}` adds `members` `{id, name}`. Both order by name as student-enrolment R2, then id. `name` follows the course title rule, unique per teacher ignoring case; at most 50 groups. Another's, unknown or malformed id: 404. Checks: CSRF, session, role, malformed id, input, group, limit, duplicate.

#### Scenario: groups/R1-S1 Create a group in English
- **GIVEN** a logged-in teacher A, a teacher B, and the clock fixed at a time T
- **WHEN** teacher A creates a group with the name "Beginners A1" and the extra body field `teacherId` set to teacher B's id
- **THEN** the response is 201 with exactly the properties `id`, `name`, `createdAt` and `memberCount`, with `name` "Beginners A1", `createdAt` T and `memberCount` 0, and exactly one group is stored, with that id and name, created at T and owned by teacher A; teacher B has none

#### Scenario: groups/R1-S2 A Cyrillic name is trimmed
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates a group with the name "  Начинающие\u200B  " (ending in a zero-width space)
- **THEN** the response is 201 with `name` "Начинающие", and the stored name is "Начинающие"

#### Scenario: groups/R1-S3 A name has 1-200 characters and a letter or digit
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates groups with, in turn, the name ""; "   "; no `name` property; `null`; 201 Cyrillic letters "Я"; "!!!"; and 200 Cyrillic letters "Я"
- **THEN** the first six responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "name", code: "REQUIRED"}]` for the first four, `[{field: "name", code: "TOO_LONG"}]` for the fifth and `[{field: "name", code: "INVALID_FORMAT"}]` for the sixth, the seventh is 201, and teacher A has exactly that one group

#### Scenario: groups/R1-S4 A name of a wrong type or with invalid characters is rejected
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A creates groups with, in turn, the `name` `123`; `true`; `["x"]`; `{"a": "x"}`; "Груп\u0000па" (a NUL inside); and "Group\ud800" (a lone surrogate)
- **THEN** each response is 400 with code `VALIDATION_FAILED`, `errors` is exactly `[{field: "name", code: "INVALID_TYPE"}]` for the first four and `[{field: "name", code: "INVALID_FORMAT"}]` for the last two, and teacher A has no group

#### Scenario: groups/R1-S5 A malformed request creates nothing
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A posts, in turn, the body `{"name":`; no body; the body `[{"name": "Group A"}]`; and the body `{"name": "Group A"}` with the content type `text/plain`
- **THEN** the first three responses are 400 with code `MALFORMED_REQUEST` and the fourth is 415 with code `UNSUPPORTED_MEDIA_TYPE`, none has an `errors` property, and teacher A has no group

#### Scenario: groups/R1-S6 A name is unique per teacher, ignoring case
- **GIVEN** logged-in teachers A and B, where teacher A has the groups "Group A" and "Йога" (with a composed "Й")
- **WHEN** teacher A creates the groups "GROUP A", "йОГА", "Group  A" (two inner spaces) and "Йога" written with a decomposed "Й" (U+0418 U+0306), and teacher B creates "Group A" and "Йога"
- **THEN** teacher A's first two responses are 409 with code `TITLE_TAKEN` and `errors` exactly `[{field: "name", code: "TITLE_TAKEN"}]`, the other four responses are 201, teacher A has exactly four groups with the names as sent for the two new ones, and teacher B has two

#### Scenario: groups/R1-S7 At most 50 groups per teacher
- **GIVEN** logged-in teacher A with 50 groups, one of them "Group 1", and logged-in teacher B with 49 groups
- **WHEN** teacher A creates the groups "Group 51", "Group 1" and "   ", and teacher B creates the group "Group 1 of B"
- **THEN** teacher A's first two responses are 409 with code `GROUP_LIMIT_REACHED` and no `errors` property, the third is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "name", code: "REQUIRED"}]`, teacher B's is 201, and teachers A and B each have 50 groups

#### Scenario: groups/R1-S8 Parallel creates respect the limit
- **GIVEN** a logged-in teacher A with 49 groups
- **WHEN** teacher A sends 5 create requests at the same time, with the names "New 1" to "New 5"
- **THEN** exactly one response is 201, the other four are 409 with code `GROUP_LIMIT_REACHED`, and teacher A has exactly 50 groups

#### Scenario: groups/R1-S9 Parallel creates of one name give one group
- **GIVEN** a logged-in teacher A with no group
- **WHEN** teacher A sends 6 create requests at the same time, with the names "Same", "same", "SAME", "Группа", "группа" and "ГРУППА"
- **THEN** exactly one of the three "Same" responses and exactly one of the three "Группа" responses are 201, the other four are 409 with code `TITLE_TAKEN` and `errors` exactly `[{field: "name", code: "TITLE_TAKEN"}]`, none is a 500, and exactly two groups are stored

#### Scenario: groups/R1-S10 The list is ordered by name, in English and Russian, with member counts
- **GIVEN** a logged-in teacher A with the groups "Zebra", "alpha", "Beta", "яблоко", "Ёлки" and "арбуз", created in that order, where "alpha" has the members "Anna" and "Борис", "Ёлки" has the member "Anna" and the others have none, and a teacher B with the group "Секрет" with a member
- **WHEN** teacher A lists the groups
- **THEN** the response is 200 with exactly six items named "alpha", "Beta", "Zebra", "арбуз", "Ёлки", "яблоко" in that order, each with exactly the properties `id`, `name`, `createdAt` and `memberCount` holding the stored values, `memberCount` 2 for "alpha", 1 for "Ёлки" and 0 for the others, and no item for "Секрет"

#### Scenario: groups/R1-S11 A teacher without groups gets an empty list
- **GIVEN** a logged-in teacher A with no group, and a teacher B with a group
- **WHEN** teacher A lists the groups
- **THEN** the response is 200 with an empty array

#### Scenario: groups/R1-S12 A group is read with its members in order
- **GIVEN** a logged-in teacher A with the group "Разговорный клуб" and the members "Boris", "anna", "Ёлка", "Анна", "яна" and two students both named "Zed" (the one added first has the greater id), added in that order, each with an email, and an own student who is not a member
- **WHEN** teacher A reads the group
- **THEN** the response is 200 with exactly the properties `id`, `name`, `createdAt`, `memberCount` and `members`, `memberCount` 7, the member names "anna", "Boris", "Zed", "Zed", "Анна", "Ёлка", "яна" in that order with the two "Zed" items ordered by id, each item with exactly `id` and `name`, and no email anywhere in the body

#### Scenario: groups/R1-S13 A group without members
- **GIVEN** a logged-in teacher A with the group "Beginners" without members
- **WHEN** teacher A reads the group
- **THEN** the response is 200 with `name` "Beginners", `memberCount` 0 and `members` an empty array

#### Scenario: groups/R1-S14 Another teacher's, unknown and malformed ids are not found
- **GIVEN** a logged-in teacher A with a group, and a teacher B with the group "Секрет" whose member is "Глеб"
- **WHEN** teacher A reads teacher B's group, a group with an unknown id, the group "not-a-uuid" and a group with the blank encoded id `%20`
- **THEN** all four responses are 404 with code `NOT_FOUND` and no `errors` property, and none contains "Секрет" or "Глеб"

#### Scenario: groups/R1-S15 Only active teachers create, list and read groups
- **GIVEN** a group of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A whose account is then marked inactive directly in the database (so the group stays), a client with a CSRF cookie and no session, a client with neither session nor CSRF token, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client with the CSRF cookie each create the group "New", list the groups, and read teacher A's group and the group "not-a-uuid"; and teacher B and the client with neither each create the group "New" without a CSRF token, and teacher B then creates the group "Control" with the token
- **THEN** all of the admin's and the student's responses are 403 with code `FORBIDDEN`, all of the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED` (for "not-a-uuid" too, never 404), the two creates without a CSRF token are 403 with code `CSRF_INVALID`, the create of "Control" is 201, no group named "New" is stored, and exactly teacher A's group and teacher B's "Control" are stored

### Requirement: R2 A teacher renames and deletes an own group
`PATCH /api/teacher/groups/{id}` `{name}` SHALL rename the caller's group under R1's name rules and return 200 `{id, name, createdAt, memberCount}`; the own name, also in another case, is allowed. `DELETE` there returns 204 and deletes only the group and its memberships. Another teacher's, unknown or malformed id, and a second delete, give 404 `NOT_FOUND`. Checks run as in R1, without the group limit.

#### Scenario: groups/R2-S1 Rename to a Cyrillic name keeps the group and its members
- **GIVEN** a logged-in teacher A with the group "Beginners", created at a time T, with two members, and the clock advanced by one hour
- **WHEN** teacher A renames it to "  Начинающие  " with the extra body fields `createdAt`, `id` and `memberCount`
- **THEN** the response is 200 with exactly the properties `id`, `name`, `createdAt` and `memberCount`: the unchanged id, "Начинающие", T and 2; the stored group has that id and name, `created_at` T and owner teacher A, and both memberships are unchanged

#### Scenario: groups/R2-S2 The own name and a change of case are allowed, also at the group limit
- **GIVEN** a logged-in teacher A with 50 groups, among them "Beginners" and "Начинающие"
- **WHEN** teacher A renames "Beginners" to "Beginners", then to "BEGINNERS", and "Начинающие" to "начинающие"
- **THEN** all three responses are 200 with the names "Beginners", "BEGINNERS" and "начинающие", the stored names are "BEGINNERS" and "начинающие", and teacher A has 50 groups

#### Scenario: groups/R2-S3 An invalid rename changes nothing
- **GIVEN** a logged-in teacher A with the group "Группа"
- **WHEN** teacher A renames it with, in turn, the name ""; "   "; no `name` property; `null`; 201 Cyrillic letters "Я"; "!!!"; `123`; `true`; `["x"]`; `{"a": "x"}`; a name with a NUL inside; a name with a lone surrogate; the body `{"name":`; no body; the body `[{"name": "New"}]`; and `{"name": "New"}` as `text/plain`
- **THEN** the first twelve responses are 400 with code `VALIDATION_FAILED` and `errors` exactly one entry for `name`: `REQUIRED` for the first four, then `TOO_LONG`, `INVALID_FORMAT`, `INVALID_TYPE` four times and `INVALID_FORMAT` twice; the next three are 400 `MALFORMED_REQUEST` and the last 415 `UNSUPPORTED_MEDIA_TYPE`, those four without `errors`; and the stored name is still "Группа"

#### Scenario: groups/R2-S4 A taken name is refused, and another teacher's group stays hidden
- **GIVEN** a logged-in teacher A with the groups "Grammar", "Грамматика" and "Speaking", and a teacher B with the group "Секрет"
- **WHEN** teacher A renames "Speaking" to "GRAMMAR" and to "грамматика", and renames teacher B's group to "Grammar"
- **THEN** the first two responses are 409 with code `TITLE_TAKEN` and `errors` exactly `[{field: "name", code: "TITLE_TAKEN"}]`, the third is 404 with code `NOT_FOUND` and no `errors` property and does not contain "Секрет", and all four stored names are unchanged

#### Scenario: groups/R2-S5 Parallel renames to one name have one winner
- **GIVEN** a logged-in teacher A with the groups "One", "Two", "Three" and "Four"
- **WHEN** teacher A renames them at the same time to "Same", "same", "SAME" and "sAme"
- **THEN** exactly one response is 200, the other three are 409 with code `TITLE_TAKEN` and `errors` exactly `[{field: "name", code: "TITLE_TAKEN"}]`, none is a 500, and the three losing groups keep their names

#### Scenario: groups/R2-S6 Deleting a group deletes only the group and its memberships
- **GIVEN** a logged-in teacher A with the groups "Evening" and "Вечерняя", both with the member "Анна", who has an assigned course, an open lesson and a stored answer, and a teacher B with a group with a member
- **WHEN** teacher A deletes "Evening"
- **THEN** the response is 204 with an empty body; "Evening" and its memberships are not stored; "Анна" is still teacher A's student with the same course assignment, lesson access and answer; "Вечерняя" with its membership and teacher B's group and membership are unchanged

#### Scenario: groups/R2-S7 A deleted group frees its name and its slot
- **GIVEN** a logged-in teacher A with 50 groups, one of them "Вечерняя"
- **WHEN** teacher A deletes "Вечерняя", deletes the same id again, and then creates a group "Вечерняя"
- **THEN** the first response is 204, the second is 404 with code `NOT_FOUND` and no `errors` property, the create is 201 with a new id, and teacher A has 50 groups

#### Scenario: groups/R2-S8 Another teacher's, unknown and malformed ids are not found
- **GIVEN** a logged-in teacher A, and a teacher B with the group "Секрет" with a member
- **WHEN** teacher A renames to "New" and deletes teacher B's group, a group with an unknown id, the group "not-a-uuid" and a group with the blank encoded id `%20`; renames "not-a-uuid" with the name "" and with the body `{"name":`; and renames teacher B's group with the name ""
- **THEN** the first ten responses are 404 with code `NOT_FOUND` and no `errors` property, the last is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "name", code: "REQUIRED"}]`, no body contains "Секрет", and teacher B's group and membership are unchanged

#### Scenario: groups/R2-S9 Only active teachers rename and delete
- **GIVEN** a group "Beginners" of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A whose account is then marked inactive directly in the database (so the group stays), a client with a CSRF cookie and no session, a client with neither session nor CSRF token, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client with the CSRF cookie each rename and delete the group and the group "not-a-uuid", and teacher B and the client with neither each rename and delete the group without a CSRF token, and teacher B then renames and deletes the group with the token
- **THEN** all of the admin's and the student's responses are 403 with code `FORBIDDEN`, all of the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED` (never 404), teacher B's and the last client's requests without a token are 403 with code `CSRF_INVALID`, teacher B's rename and delete with the token are 404 with code `NOT_FOUND`, and the group is still stored with the name "Beginners"

### Requirement: R3 A teacher manages the members of an own group
`PUT` and `DELETE /api/teacher/groups/{id}/students/{studentId}` SHALL add and remove an own student, returning 204, at most 30 members a group. Adding a member again is 204 and keeps the first time. A group or student not the caller's, unknown or malformed, or removing a non-member, is 404. Checks: as R1, then group, student, membership, limit (409 `GROUP_FULL`). Removing the student deletes the memberships; deactivating the teacher deletes the groups.

#### Scenario: groups/R3-S1 Add students to groups
- **GIVEN** a logged-in teacher A with the groups "Morning" and "Утро", the students "Anna" and "Борис", each with an assigned course and an open lesson, and the clock fixed
- **WHEN** teacher A adds "Anna" to "Morning", "Борис" to "Утро" with the broken body `{` and the query `?x=1`, and "Anna" to "Утро"
- **THEN** all responses are 204 with an empty body, exactly those three memberships are stored, owned by teacher A with the fixed time, and both students' course assignments and lesson access are unchanged

#### Scenario: groups/R3-S2 Adding a member again keeps the first time
- **GIVEN** a logged-in teacher A with a group whose member "Анна" was added at a time T, and the clock advanced by one hour
- **WHEN** teacher A adds "Анна" again
- **THEN** the response is 204, exactly one membership is stored, and its time is still T

#### Scenario: groups/R3-S3 Remove one membership
- **GIVEN** a logged-in teacher A with the groups "Morning" and "Утро", both with the members "Anna" and "Борис", and an own student "Вера" in no group
- **WHEN** teacher A removes "Anna" from "Morning", removes "Anna" from "Morning" again, and removes "Вера" from "Morning"
- **THEN** the first response is 204 with an empty body, the other two are 404 with code `NOT_FOUND` and no `errors` property, "Anna" is still in "Утро" and teacher A's student, "Борис" is in both groups, and both groups are stored

#### Scenario: groups/R3-S4 At most 30 members per group
- **GIVEN** a logged-in teacher A with the group "Full" with 30 members, one of them "Анна" added at a time T, a second group "Other" without members, an own student "Boris" in no group, and a student of teacher B
- **WHEN** teacher A adds to "Full" in turn "Boris", "Анна" and teacher B's student, adds "Boris" to "Other", removes "Анна" from "Full" and then adds "Boris" to "Full"
- **THEN** the responses are 409 with code `GROUP_FULL` and no `errors` property; 204; 404 `NOT_FOUND`; 204; 204; and 204; "Full" has exactly 30 members, "Boris" among them and "Анна" not, and the time of "Анна" was still T before the removal

#### Scenario: groups/R3-S5 Parallel adds respect the limit
- **GIVEN** a logged-in teacher A with a group with 29 members and 5 more own students
- **WHEN** teacher A adds the 5 students to the group at the same time
- **THEN** exactly one response is 204, the other four are 409 with code `GROUP_FULL`, none is a 500, and the group has exactly 30 members

#### Scenario: groups/R3-S6 Only own students join own groups
- **GIVEN** a logged-in teacher A with the group "Morning" and the student "Anna", a teacher B with the group "Секрет" and the student "Глеб", a student "Вера" with no teacher, and an admin
- **WHEN** teacher A adds to "Morning" the ids of "Глеб", "Вера", the admin, teacher B, teacher A, an unknown id, "not-a-uuid" and the blank encoded id `%20`, and adds "Anna" to "Секрет", to a group with an unknown id, to the group "not-a-uuid" and to a group with the blank encoded id `%20`
- **THEN** all twelve responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Секрет", "Глеб" or "Вера", and no membership is stored

#### Scenario: groups/R3-S7 Removing from a foreign group or a foreign student is not found
- **GIVEN** a logged-in teacher A with the group "Morning" with the member "Anna", and a teacher B with the group "Секрет" with the member "Глеб"
- **WHEN** teacher A removes "Глеб" from "Секрет", "Глеб" from "Morning", "Anna" from "Секрет", "Anna" from a group with an unknown id, from the group "not-a-uuid" and from a group with the blank encoded id `%20`, and an unknown id, "not-a-uuid" and the blank encoded id `%20` from "Morning"
- **THEN** all nine responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Секрет" or "Глеб", and both memberships are still stored

#### Scenario: groups/R3-S8 Only active teachers change members
- **GIVEN** a group of teacher A with the member "Anna", a second student "Борис" of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A whose account is then marked inactive directly in the database (so the group and the membership stay), a client with a CSRF cookie and no session, a client with neither session nor CSRF token, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client with the CSRF cookie each add "Борис", remove "Anna", and add and remove the student "not-a-uuid" in the group "not-a-uuid", and teacher B and the client with neither each add "Борис" and remove "Anna" without a CSRF token, and teacher B then adds "Борис" and removes "Anna" with the token
- **THEN** all of the admin's and the student's responses are 403 with code `FORBIDDEN`, all of the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED` (never 404), teacher B's and the last client's requests without a token are 403 with code `CSRF_INVALID`, teacher B's add and removal with the token are 404 with code `NOT_FOUND`, and exactly the membership of "Anna" is stored

#### Scenario: groups/R3-S9 Removing a student ends the student's memberships
- **GIVEN** a logged-in teacher A with the groups "Morning" and "Утро", both with the members "Анна" and "Boris", and a teacher B with a group with a member
- **WHEN** teacher A removes the student "Анна", then registers "Анна" again with the same email
- **THEN** the removal is 204, no membership of "Анна" is stored, also after the registration, "Boris" is still in both groups, teacher B's membership is unchanged, and teacher A reads both groups with `memberCount` 1 and only "Boris"

#### Scenario: groups/R3-S10 Deactivating a teacher deletes the groups
- **GIVEN** teacher A with a password and the groups "Morning" and "Утро" with members, and a teacher B with the group "Morning" with a member
- **WHEN** the admin deactivates teacher A and reactivates teacher A, and teacher A then logs in, lists the groups and creates the group "Утро"
- **THEN** the deactivation is 204, no group or membership of teacher A is stored after it, teacher B's group and membership are unchanged, the list after the reactivation is empty, and the create is 201

#### Scenario: groups/R3-S11 Adds and removals racing the student's removal
- **GIVEN** a logged-in teacher A with 6 groups and the student "Анна", who is a member of 3 of them
- **WHEN** teacher A removes the student, adds the student to the 3 other groups and removes the student from the 3 groups she is in, all at the same time
- **THEN** the student's removal is 204, each other response is 204 or 404 `NOT_FOUND`, none is a 500, and no membership of "Анна" is stored

#### Scenario: groups/R3-S12 Creates and adds racing the teacher's deactivation
- **GIVEN** a logged-in teacher A with 3 groups without members and 3 students, and a logged-in admin
- **WHEN** the admin deactivates teacher A while teacher A creates 3 groups and adds one student to each of the 3 groups, all at the same time
- **THEN** the deactivation is 204, each create is 201 or 401, each add is 204, 401 or 404, none is a 500, and no group or membership of teacher A is stored

#### Scenario: groups/R3-S13 Adds and a rename racing the group's deletion
- **GIVEN** a logged-in teacher A with the group "Morning" and 4 students
- **WHEN** teacher A deletes the group, adds the 4 students to it and renames it to "Утро", all at the same time
- **THEN** the deletion is 204, each add is 204 or 404 `NOT_FOUND`, the rename is 200 or 404 `NOT_FOUND`, none is a 500, and neither the group nor any membership of it is stored
