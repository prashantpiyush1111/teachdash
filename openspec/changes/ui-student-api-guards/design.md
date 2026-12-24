# Design

## Context

See proposal.md "Why". `toTeacherStudent` in `frontend/src/api/adminTeachers.ts` is the pattern. Four parsers cast without a check: `toStudent` (`teacherStudents.ts`), the maps in `listMyCourses` and `listMyLessons` (`studentCourses.ts`) and the map in `listMyTeachers` (`studentTeachers.ts`). Every caller already handles a rejection:

| Call | Caller | On rejection |
|---|---|---|
| `listStudents` | `StudentsPage` | load error; on a refresh the last list and count stay (R1-S5) |
| `listStudents` | `AssignStudentDialog` | dialog load error |
| `listMyCourses` | `CabinetPage` | courses load error |
| `listMyCourses` | `StudentCoursePage`, `StudentLessonPage` lookups | silent fallback (R2-S5, R3-S6) |
| `listMyLessons` | `StudentCoursePage` | lessons load error |
| `listMyTeachers` | `StudentTeachersPage` | teacher load error |

## Goals / Non-Goals

See proposal.md. No page or component code changes.

## Decisions

1. **Guard only the id and the displayed strings.** Each parser reads the raw entry as `Record<string, unknown> | null` and throws an `Error` when `toId(item?.id)` is undefined or a required field is not a string: `name`, `email`, `timeZone` (student); `title` (course, lesson); `name` (teacher). `open` stays `=== true`, `instructionLanguage` and `targetLanguage` stay `stringOrNull`, `nativeLanguage` stays optional. Alternative: also require `instructionLanguage` and `open`; rejected, a `null` target language is legal, neither field can show "undefined", and fixtures would have to change.
2. **The whole list fails.** The parser throws, so `fetchAllPages` and `map` reject. Alternative: drop the bad entry; rejected, the list and its count would be wrong with no sign of it.
3. **`toId` moves to `frontend/src/api/toId.ts`** and `adminTeachers.ts` imports it, with the same behaviour. Alternative: copy it into three more files. `toCourseStudent` keeps its own id check.

No new dependency and no Flyway migration.

## UI design

UI design: none, no rendered change: a malformed entry shows the screen's existing load-error state.

## Risks / Trade-offs

- [A guard stricter than the backend contract turns a legal answer into a load error] → Only fields the backend never sends as null are required (decision 1).
- [One malformed course also loses the title and content language of the course and lesson pages, even when the opened course is fine] → Accepted: the lookup is silent and already has a fallback.
- [A partial mock is now rejected] → Research found none by reading; task 1.5 found one (proposal Clarification 7). It checks this by a run and by a search of the Vitest mocks of `student/courses`, because the two lookups swallow a rejection and a passing run does not show it.
