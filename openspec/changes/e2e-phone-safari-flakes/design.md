# Design

## Context

Test-only fixes (`skip_specs: true`). Decisions: proposal Clarifications. Nothing under `frontend/src` changes; if a fix needs it, the implementer stops and reports. Line numbers are at 4703469d; find each test by its ID.

## 1. Draft autofocus (`itemTest`, `itemTrueFalse`, `itemWordBox` and siblings)

Cause: `LessonPage.tsx:1474-1487` focuses Title in a passive effect after `openDraft` (`:1077`). The pick helpers wait only for `?item=new`, so the focus can move while the test fills another field, and on WebKit the inserted text lands in Title.

Change: one helper in `e2e/itemSetup.ts` that asserts the Title textbox is focused (accessible name in the given language, exact match). The helpers of Clarifications 3 call it last, after their URL check. `pickFreeText` has no URL check: its item is created by a `POST` and then focuses Title (R2-S14). `pickDraft` asserts what the stub draft focuses, which is Title today. No other pick needs it: the URL checks at `itemTrueFalse.spec.ts:364`, `itemWordBox.spec.ts:448`, `itemSort.spec.ts:551` and `itemReorder.spec.ts:616` come after a `pick*` call, and the inline picks do not type afterwards.

Same late focus by another route: below 64rem a row tap focuses the editor heading in the same effect (`LessonPage.tsx:1418`), so `openSecond` (`itemsPhone`) and the row taps of `itemGapFill` R11-S1 and R11-S4 and `itemFreeText` (phone branch) wait for that heading to be focused. From 64rem the row is focused at once.

Rejected: waiting in the three failing tests only (the same race stays in every other caller); clicking the target field before `fill` (the late effect can still take focus back).

## 2. `online` listener (`russianFit`, `publicFrame`)

Cause: `useReachability.ts:70-72` adds the `online` listener in a passive effect; `russianFit.spec.ts:104-106` dispatches the event as soon as the email field is visible, so it can be lost.

Change: one shared e2e helper. An init script, added before the navigation, wraps `window.addEventListener` and `removeEventListener` and tracks the live `online` listeners; the test waits until one is live, then dispatches. Used at `russianFit.spec.ts:105` and `publicFrame.spec.ts:259, :382, :410`. At `:410` the login page is mounted again without a reload, so a flag set on the first add would be stale: removal must be tracked.

Rejected: a flag set on add only (the tested version, not safe at `:410`); dispatching again until the alert shows (a retry).

## 3. Dialog focus return (`parts`, `courseAssign`)

Cause: `ui/Dialog.tsx:66-80` returns focus to the opener in a passive cleanup, which can run after the dialog left the DOM. The test's next `focus()` is then taken back to "Rename: Vocabulary", and `focusByKeyboard` (`parts.spec.ts:692`) fails.

Change: after `toHaveCount(0)` on the dialog, wait for "Rename: Vocabulary" to be focused.

Siblings, the same wait after `toHaveCount(0)`: `parts.spec.ts:757` (R9-S40) and `:852` (R9-S41), the pressed "Rename: Dialogues" or "Delete: Dialogues" button, before the focus moves to "Add part" (a late return keeps the "Dialogues" head shown by focus, so the next check passes for the wrong reason); `courseAssign.spec.ts:151` (R1-S18) before `lesson.focus()` (here a late focus move fails the test). There the wait is for "Try again", not the opener: the failed re-read removes "Assign student" and the page moves the focus to "Try again". Rejected: retrying the keyboard focus (hides the order, and is a retry).

## 4. h1 autofocus (`profile` R5-S6)

Cause: `ui/AppFrame.tsx:58-69` focuses the h1 in a passive effect; `goToProfile` waits only for visibility, so the test's `blur()` can run first and the failure is at `profile.spec.ts:452`.

Change: `goToProfile` waits for the h1 to be focused, so every caller has it (several fill or focus right after it); R5-S6 gets it from there.

## 5. 401 before the address check (`studentResults` R5-S10, first load)

Cause: at `studentResults.spec.ts:1312` the mocked 401 can be answered, and the app sent to `/login`, before `openResults` (`:92-112`) checks the results address.

Change: in the first-load case, hold the 401 until `openResults` has checked the address. The "Try again" case is unchanged. Rejected: dropping the address check in `openResults` (a weaker assertion).

## 6. Tooltip under the pointer (`partsPhone` R12-S9)

Cause (`partsPhone.spec.ts:331`, fails at `:368`): after the click on "Delete" the pointer rests on the dialog's Close button; after 400 ms its tooltip shows and the first Escape only dismisses it (`ui/Tooltip.tsx`; web-client R32-S7).

Change: after the dialog is visible, `page.mouse.move(0, 0)`; before Escape, assert the Close tooltip is hidden. The pointer move is the fix. The assertion only states the premise and is no guard: the tooltip shows after 400 ms, so it passes at once even without the move. Rejected: pressing Escape twice (depends on timing, and hides the dialog's behaviour); changing the tooltip (the behaviour is specified).

## 7. New tab outside the mock (`studentCourses` R1-S2)

Cause (`studentCourses.spec.ts:145`): `page.route` does not cover the tab opened by the modified click. The tab asks the real backend as the teacher and goes to `/teacher`, which can happen before the URL check.

Change: register the student mocks for the tab with `context.route`, and check the course h1 in the tab, so the check proves the page and not only the first address. Rejected: closing the tab without a URL check (a dropped assertion).

## Proofs

As in Clarifications 6, recorded in the PR block "Proofs". Sibling places have no forced failure of their own, except the removal tracking at `publicFrame.spec.ts:410` and `courseAssign.spec.ts:151` (a forced order as for `parts` R9-S41; if it does not fail, record that and keep the wait). The two `parts` siblings can only be shown to stay green. The waits of the row taps and of `goToProfile` have a forced order on one caller each (`itemsPhone` R3-S23, `profile` R2-S1). For the others the targeted and full suites show only that they did not regress.

## UI design

None. No UI change.
