# Design

## Context

This change is stacked on PR #698 (`ui-student-lesson`). The student lesson page already has a reload callback that reads the lesson and answers together, increments the page generation, remounts item frames and moves focus to the page heading. The answer frame already renders the `answerInvalid` banner with a secondary Reload action for a 400 validation error. Only the 404-after-successful-recheck branch changes.

## Goals / Non-Goals

**Goals:** give the student a recovery action when the submitted item has disappeared but the lesson remains available; preserve the typed answer until Reload; retain the existing closed-lesson and failed-re-read outcomes.

**Non-Goals:** new UI components, new copy keys, API changes, backend changes, or changes to other submit errors.

## Decisions

1. **Reuse the existing invalid-item banner.** A successful lesson re-read after the submit 404 means the lesson remains available but the item may have been removed. Show the existing `answerInvalid` banner and Reload action rather than the generic `sendFailed` status. This matches the existing recovery for an item whose answer shape changed.
2. **Keep the re-read distinction.** A 404 from the lesson re-read still moves the page to the not-available state. A server or network failure during the re-read remains a generic send failure; it must not be interpreted as a closed lesson.
3. **Reload through the page callback.** The existing `onReload` reads the lesson and answers together. The deleted item is absent from the refreshed lesson, and the existing page generation remounts frames. No bespoke removal logic is added to the answer frame.
4. **Copy and accessibility.** Reuse `studentLesson.answerInvalid` and `studentLesson.reload` in English and Russian. Keep the existing danger alert, secondary button, busy state and focus behaviour.

## UI design

UI design: none, the change reuses the existing `answerInvalid` banner and Reload control without introducing a new visual state or layout.

## Migration Plan

No database migration. No new dependency.
