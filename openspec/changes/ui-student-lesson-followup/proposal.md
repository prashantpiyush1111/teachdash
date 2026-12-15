# Recover from a removed item after a 404 answer submission

## Clarifications

The engineer agreed to trace the current implementation and propose the equivalent fix. No unanswered behaviour questions remain.

## Research angles

- **Student answer recovery flow:** traced the 404 handling, lesson re-read, reload callback, localized copy and existing tests. The current implementation is on the unmerged `ui-student-lesson` branch from PR #698, which this change is stacked on. `AnswerFrame.handleFailure` currently maps a 404 followed by a successful lesson re-read to `sendFailed`; `StudentLessonPage.reload` already reloads the lesson and answers and remounts the item frames. The existing `answerInvalid` copy and Reload control are already localized in English and Russian.

## Why

When a teacher removes an item while a student has the lesson open, submitting that item returns 404. The lesson itself still exists, so the current re-read succeeds, but the generic send-failed banner offers no recovery action. The existing `answerInvalid` banner and Reload action provide the correct recovery path: reload the lesson and answers so the removed item disappears.

## What Changes

- Modify `web-student-content` R4-S12: when a 404 submit is followed by a successful lesson re-read, show the existing `answerInvalid` danger banner and secondary Reload action; keep the typed answer until Reload is pressed.
- Keep the not-available state when the lesson re-read is 404, and keep the generic send-failed banner when the re-read fails for another reason.
- Reuse the existing English and Russian `studentLesson.answerInvalid` and `studentLesson.reload` strings; no new copy keys or dependencies.

## Capabilities

### Modified Capabilities
- `web-student-content`: R4-S12 only.

## Out of scope

- Backend/API changes.
- Changes to 400, 409, 413, 500 or network handling outside the 404 re-read path.
- Changes to the existing Reload operation or answer persistence.

## Impact

- Frontend: `frontend/src/ui/AnswerFrame.tsx`.
- Tests: `frontend/src/pages/StudentLessonPage.test.tsx`.
- Specs: one modified requirement, R4; no new requirement or scenario ID.
- i18n: reuse the existing English and Russian `answerInvalid` and `reload` copy.
