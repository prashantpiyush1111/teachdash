# Design

## Context

See proposal.md for the decisions (T1 to T13 and the spec critique round 1 decisions F1 to F8, decided by the main agent on the engineer's delegation). On `main` the test entry (`frontend/src/items/test/entry.tsx`) has a `View` with local picks keyed by question and option index that ignores `answer`, `onAnswer`, `disabled` and `errors`, and no `AnswerResult`, `answerBody` or `check`. The backend contract is built (#541): `PUT .../items/<itemId>/answer` with `{answer: [[option index] per question]}` in the stored option order (the student projection keeps it and drops only `correct`); 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) and at `answer[i]` (INVALID_TYPE; INVALID_FORMAT for an out-of-range or repeated index or two picks of a single-choice question); the result is `correct` or `wrong`; `marks` one per question; `acceptedAnswers[i]` the texts of the correct options in the stored order, `[]` for a question with no correct option, independent of the answer; with `itemChanged` both come from the snapshot. A `null` or `[]` element: null is always wrong, `[]` is right only for a question with no correct option.

**PR #845 (#825).** This change is written to the contract of PR #845, and its code phase starts after #845 is merged (T1, tasks 0.1). The code uses these pieces of #845: `ui/ResultRows` (`label`, `layout: 'line' | 'stacked'`), `ResultRow` (`mark: 'correct' | 'wrong'`, `label`, `sent?`, `rightAnswer?`), `ui/UnitMessages` (`messages: {id, text}[]`, `inset?`) and `items/resultUnits.ts` (`isMarkList(value, count)`, `isAcceptedList(value, count)`). `AnswerResultProps` has no `itemChanged` prop: the frame draws no `AnswerResult` for a changed item. No row or message CSS is added in `frontend/src/items/test/`; only the fieldset's disabled and marked look is.

## Goals / Non-Goals

- Goals: a student picks options and presses the existing "Send", reads the result per question, and after a reload finds the stored picks and the result; the 400 of one question is shown at that question.
- Non-goals: see proposal.md "Out of scope". No backend, API, frame or token change.

## Decisions

1. **The answer value is `number[][]`** by question index: the picked option indexes of that question in ascending order, `[]` for none. No `answerBody`: the default body `{answer: value}` carries it. No `check` (T5).
2. **The controlled View.** With `onAnswer` the picks are derived from `answer` (indexes out of range and repeated indexes are dropped, and a single-choice question keeps only its last pick; a missing question counts as `[]`), the View keeps no picks of its own, and reports the fitted array through `onAnswer` on mount and when the question count changes, only when `answer` does not already fit (the dropdown's `fitted` and `lastPick` guard is the model: a stored answer that fits causes no call, so the first Send never posts `{answer: undefined}` and a press made before the report effect is not overwritten). A press reports the whole array, the picks of a question sorted. Each single-choice question (`multiple` not true) has a muted "Clear choice" word button, only in this controlled mode (T3): `type="button"`, natively `disabled` while that question has no pick, a press reports the array with `[]` for that question and moves focus to the question's first radio. Without `onAnswer` it keeps its own picks exactly as R3 says (previews, the lesson preview page; T2).
3. **Busy and held (T11).** Each question is `<fieldset disabled={disabled}>`; the rows dim with `--opacity-disabled`, `cursor: not-allowed` and no hover change, the checked look stays. `ui/Choice` is not changed, and the fieldset's `disabled` also disables "Clear choice". Focus returns by the frame (R5-S4).
4. **The 400 (T7, T8).** A question with an error code gets `aria-invalid="true"`, `tabindex="-1"` and `aria-describedby` naming the hint and its message on its fieldset; the message stands inside the fieldset under the options through `UnitMessages inset`, with no number. Every code at `answer[i]` gives `items.test.unitErrors.invalid` (the backend gives only INVALID_TYPE and INVALID_FORMAT there; there is no per-code branch, section 7 of the constitution). The View keeps a record of the questions whose picks changed since `errors` last changed and hides their mark and message; it resets the record in the render that receives a new `errors` value (its identity), derived during render and never in an effect, since the frame's layout effect reads `[aria-invalid="true"]` in the commit that applies the errors. The option rows get no border change; the message is the visible cue (F3): the frame's script focus shows no `:focus-visible` ring after a mouse press, so no ring is relied on or asserted. A 400 at `answer` is the frame's banner.
5. **Enter (T10).** The options are native radios and checkboxes; Enter submits the form as "Send" does. No key handler.
6. **The result (T9, T12).** `AnswerResult` renders `ResultRows layout="stacked"` named by `items.test.result.perQuestion` with a `ResultRow` per question from `content`, `answer`, `marks`, `acceptedAnswers` and `lang`; it returns `null` when `marks` and `acceptedAnswers` do not line up with the current question count (`isMarkList`, `isAcceptedList`) or `answer` is not an array of that length; an `answer[i]` that is not an array reads "No answer". `label` is the question text; `sent` is "Your answer: <options>" or "No answer"; for a wrong mark `rightAnswer` is "Right answer: <texts of acceptedAnswers[i]>", or "Right answer: no option" when that list is empty. The lists are joined by a local helper with `Intl.ListFormat(lang, {type: 'conjunction'})` (the UI language when `lang` is `''` or a `RangeError` is thrown); every text goes through `PlainText` with the content `lang`. An option index that no longer exists in the content, or an element that is not an integer, is no pick; a question with no valid pick left reads "No answer".
7. **itemChanged (T12).** The frame shows the neutral note and draws no rows (#845); the View drops stored indexes that no longer exist, silently. The teacher's results page shows the rows through `AnswerResultItem`, no page change; it passes the course language, and `lang` `''` (no `lang` attribute) only when the course read failed (`StudentResultsPage.tsx`).
8. **Parallel work.** PR #845 changes `registry.ts` (a comment), `AnswerFrame.tsx`, the dropdown, matching and gap-fill entries and the `en` and `ru` bundles; it does not touch `frontend/src/items/test/`. A merge conflict in the bundles is possible and trivial.

## Risks / Trade-offs

- **R-a (T2, the preview pick shift).** In the editor's preview the picks are keyed by question and option index, so after a question moves a pick stays on its index and lands on another question (R4-S1). The issue comment of 2026-12-16 asked for stable ids; none exist in the payload or projection. Kept as the agreed uncontrolled contract; commented on issue #753.
- **R-b (T3, a radio cannot be unchecked).** A native radio cannot be unchecked, and a single-choice question may have no correct option (R1-S9), whose only right answer is none; a sent pick is stored and restored on a reload (R6-S6), so without a way out that student is wrong for good. Solved by the "Clear choice" button of the answer form (R5-S10). The residual cost: one more button per single-choice question and a copy key; the preview modes have none.
- **R-c (T7, aria-invalid on a fieldset).** ARIA 1.2 lists `aria-invalid` for other roles, not `group`; some screen readers may ignore it. The message is reachable through `aria-describedby` and the state is never colour alone (icon and text); live check LC6.
- **R-d (itemChanged edge).** The frame hides the rows of a changed item, so the old marks are not shown against new texts. The View's picks that still exist stay as stored, but an index can now point to a reworded option. Only the note warns.
- **R-e (Enter sends).** Enter on an option sends a half-made answer; the frame's re-send overwrites it, so harm is bounded.
- **R-f (joined texts).** An option text with a comma or "and" makes "Your answer: a, b and c" ambiguous; accepted.
- **R-g (25 questions).** 25 wrong rows and 25 messages are long; R5-S9 and R6-S8 prove they wrap at 360.
- **R-h (the dependency).** The code uses #845's components as merged; a later change of them by another PR is followed by a merge of `origin/main`.

## Migration Plan

None: no migration, no data change.

## Tests

The existing test files this change may edit, each only as a run decision checked by a fresh test-diff `reviewer` in the code phase (they are run decisions of the code phase, not decided here), and each edit keeps or strengthens its THEN, never weakens it:
- `frontend/src/items/test/entry.test.tsx`: R1-S1 (the assertion that the entry has no `AnswerResult` becomes an `AnswerResult` function, no `answerBody`, no `check`) and the ignored-props test (about lines 507-525, which asserts that `onAnswer` is not called and `disabled` disables nothing: it moves to the mode without `onAnswer`, and the controlled behaviour gets its own tests); new cases for the `View` (R5-S10 "Clear choice" included) and the `AnswerResult` may go here or in new files `ControlledView.test.tsx` and `AnswerResult.test.tsx` next to it.
- `frontend/src/items/test/StudentPage.test.tsx`: the R4-S6 test (title kept, "no Send button") is rewritten to the new scenario: one form holding the fieldsets in the received order and exactly one "Send"; the assertion is replaced, not dropped.
- `frontend/src/items/registry.test.tsx`: only if it asserts that the test entry has no `AnswerResult`.
- `frontend/src/pages/StudentLessonPage.test.tsx`, `frontend/src/ui/AnswerResultItem.test.tsx` and `frontend/src/pages/StudentResultsPage.test.tsx`: new cases for the test item, only if the existing ones do not cover it.
- `frontend/e2e/itemTest.spec.ts`: R3-S7 and R4-S5 are on the preview and stay; run them first and edit only what the new structure forces. The new real-backend tests go in `frontend/e2e/itemTestAnswer.spec.ts` (titles `[web-item-test/R5-S<n>]` and `[web-item-test/R6-S<n>]`, taking the seeding helpers of `itemMatchingAnswer.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts`).

The files that must not change: `frontend/src/ui/AnswerFrame.tsx`, `frontend/src/ui/ResultRows.tsx`, `frontend/src/ui/UnitMessages.tsx`, `frontend/src/items/resultUnits.ts`, `frontend/src/items/registry.ts`, `frontend/src/ui/Choice.tsx` (all #845's or the frame's), `openspec/specs/web-student-content/spec.md` and no delta of it, the gap-fill, dropdown and matching code and tests, `.agents/design/`. A gap-fill, dropdown or matching test that fails after the change is a bug in the change, not in the test. Every scenario of the delta has one test, with `[<scenario ID>]` at the start of its title.

## UI design

### Screens touched

- The student lesson page `/student/courses/<courseId>/lessons/<lessonId>`: the test item becomes an answer form (the `View` with its fieldsets, "Clear choice" under each single-choice question, the per-question messages, the banner, "Send", the item result line, the rows and the itemChanged note).
- The teacher's results page (`/courses/<courseId>/students/<studentId>/lessons/<lessonId>`): the test item's rows appear through `AnswerResultItem`; no page code changes.
- Not changed: the editor, the previews, the lesson preview page (local `View`, no Send), the course and lesson lists.

### Layout (desktop and 360 px)

Unchanged page: one reading column (`--reading-width`), `--text-reading` on `--line-height-reading`. Order inside the item: title (h3, if any), the fieldsets (legend, hint, rows, message, and in a single-choice one "Clear choice"), the banner, the send row, the result block (note, item result, rows). Questions `--space-section` apart as today; the gap from the View to the banner or "Send" is the frame's `.actions` block of #845, and the send row to the result is `--space-block`. A message stands inside its fieldset, `--space-inline` below the options, inset by `--space-group`; "Clear choice" (muted word button, at least `--control-height` high) stands `--space-inline` below the last of the options and the message, at the start of the line, so it never touches the rows or the next question (`--space-section`). "Send" is natural width at 1280 and full width below 64rem. Rows stand `--space-group` apart, with the lines of a row at most `--space-adjacent` apart.

```
 wide (1280)                                   narrow (360)
+---------------------------------------+   +---------------------------+
| Which word is a verb?                 |   | Which word is a verb?     |
| Choose one.                           |   | Choose one.               |
| (o) run   ( ) table   ( ) blue        |   | (o) run                   |
| Clear choice                          |   | ( ) table                 |
| Pick the colours                      |   | Clear choice              |
| Choose all that apply.                |   | Pick the colours          |
| [x] red   [ ] dog     [x] blue        |   | [x] red                   |
|   (!) This answer is not valid. ...   |   |   (!) This answer is ...  |
| [ Send ]                              |   | [ Send (full width)     ] |
| (x) Not correct                       |   | (x) Not correct           |
| (ok) Which word is a verb?            |   | (ok) Which word ...       |
|      Your answer: run                 |   |      Your answer: run     |
| (x)  Pick the colours                 |   | (x)  Pick the colours     |
|      Your answer: red                 |   |      Your answer: red     |
|      Right answer: red and blue       |   |      Right answer: ...    |
+---------------------------------------+   +---------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Unanswered: no option picked, "Clear choice" natively disabled, "Send" enabled, no result block. Send is always possible and sends `[]` for every question.
- Picked: radios and checkboxes checked, the look of R3-S5; "Clear choice" enabled in a question with a pick; Send does not change it.
- 400 at a question: that fieldset has `aria-invalid`, `aria-describedby`, the message under its options (alert icon, danger text); the option rows keep their look; focus on the first marked fieldset (the message is the cue, no ring is asserted); the picks stay; no banner. 400 at `answer`: the frame's danger banner with "Reload" and no marked question.
- Busy: every fieldset natively disabled ("Clear choice" too), rows `--opacity-disabled`, `cursor: not-allowed`; "Send" disabled, "Sending…" at its kept width; the old result block `aria-busy` and not dimmed.
- Held (answers read failed): fieldsets ("Clear choice" too) and "Send" natively disabled, no busy label.
- Success: the result block under "Send": the note when `itemChanged` (and then no rows), the item result line (icon and word), the stacked rows; the fieldsets stay editable and hold the stored picks; the rows do not change until the next send is read back.
- Re-read failed, the other banners and the not-available state: as web-student-content R4-S9, R4-S12, R4-S13 say.

### Copy (i18n keys and text)

See the "Copy" section below. Neutral tone, sentence case; Russian is a draft the engineer has not read.

### A11y (focus order, keyboard, aria-*)

- Tab order: each radio group is one stop followed by its "Clear choice" when enabled, each checkbox one stop, then "Send"; messages, rows and the live regions are no tab stops. Space and arrows are native (Space and Enter press "Clear choice", a native button); Enter on an option submits the form natively (T10); Escape does nothing of the page's.
- A marked question has `aria-invalid="true"`, `tabindex="-1"` and `aria-describedby` naming its hint and message on the fieldset; the messages have no `role="alert"` (the group reads its description once on focus). Focus goes to the first marked fieldset by the frame's unit focus (a ring shows only after a keyboard press, so it is not relied on); after "Clear choice" focus goes to the question's first radio (never `<body>`, though the button is disabled by then); after a request it returns to the control that had it, else "Send".
- Rows: the mark icon `aria-hidden` with the hidden word; the question text, the answers and the right answer carry the content `lang`; the visible word of the item result line is announced by the frame's live region. The `View` has no live region of its own.

### Components and tokens (reused or new)

Reused: `ui/ResultRows`, `ResultRow` and `ui/UnitMessages` (#845), `ChoiceInput`, `ResultLine`, `StatusMessage` (the note), `Button` (the muted word button of "Clear choice"), `LiveStatus`, the icons `alert`, `right`, `wrong`, `info`. New components: none. New tokens: none. Changed: `frontend/src/items/test/entry.module.css` (`.question:disabled .row`, the marked fieldset's description spacing, the "Clear choice" spacing).

### Visual plan per screen and state

Hierarchy in every state: primary the questions and their options (the task); secondary "Send" and the item result line; tertiary the hint, messages and the muted lines of the rows. Tokens: all existing; new tokens: none. Density: the View's reading density as today; no card, divider or shadow added.
1. Idle / picked: fieldset per question, legend `--text-reading` 600, hint `--text-small` muted, rows as `entry.module.css` (`--space-inline` apart, checked = `--color-accent-subtle` + `--border-width-strong` accent); "Clear choice" (muted word button, `--text-base`, `--opacity-disabled` while nothing is picked) `--space-inline` below the radio options; questions `--space-section` apart; "Send" `--space-block` below (the frame's).
2. Busy and held: every fieldset natively disabled, rows `--opacity-disabled`, `cursor: not-allowed`, hover border off, checked look kept; "Send" "Sending…" at its reserved width; the old result block `aria-busy`, not dimmed; focus returns to the control that had it, else "Send".
3. 400 at a question: under the options of that question `UnitMessages inset` (alert icon `--icon-size-small`, `--text-small` danger text, `--space-inline` below the list, inset `--space-group`); the next question stays `--space-section` away; focus on the marked fieldset (a ring appears only after a keyboard press and is not asserted); no banner; picks stay. The message clears when that question's picks change, "Clear choice" included.
4. Result correct: `--space-block` under Send, item line "Correct" (success text), `ResultRows stacked`: per question a `right` mark (hidden word), the question (600), "Your answer: ..." (regular).
5. Result wrong: as 4 plus `wrong` marks (danger text) and, only for a wrong question, "Right answer: ..." muted at `--text-base` in the `rightAnswer` slot; "No answer" for an empty list; a no-correct question: correct with "No answer", wrong with "Right answer: no option". Rows `--space-group` apart, wrapping anywhere, never clamped.
6. Reload with a stored answer: picks drawn checked, no message, no announcement; result block as stored; the View stays editable.
7. `itemChanged`: the note and the item line only, no rows (frame, #845); the View drops picks of vanished options silently.
8. Teacher's results page: rows through `AnswerResultItem`, the same look as the student's; `lang` is the course language, and `''` (no `lang` attribute) only when the course read failed.
9. Preview pages (editor preview, lesson preview page): no Send, no form, no marks, no "Clear choice"; unchanged look (local state, `onAnswer` absent).
360 px: one column, rows full width, "Send" full width below 64rem, row text starts under the result word; Russian wraps, nothing truncated.

### Live-check items

Route `L` = `/student/courses/<c>/lessons/<l>` as Student A unless noted; a test item of 3 questions (radio, checkbox, a question with no correct option) with a 100-letter option, and a second of 25 questions; real backend; `en` and `ru` unless noted.
- LC1. `L`, 360, en and ru: idle, one column, "Send" full width, no horizontal scroll (phone; not a shot).
- LC2. `L`, 360, a wrong result: three-line rows, "Right answer" wrapping, the 100-letter option whole, row text under the result word (width and locale).
- LC3. `L`, 360, a 400 at a question (the teacher switches "Several answers" off after the load; the student sends two picks): the message under the options, focus not hidden by the tab bar (phone, focus).
- LC4. `L`, 1280, keyboard: Tab order (each radio group one stop, its "Clear choice" when enabled, each checkbox one stop, Send); Space on "Clear choice"; Enter on an option sends; focus after Send returns to the control that had it (keyboard).
- LC5. `L`, VoiceOver: the result word once after a send, and a reload speaks nothing about picks (assistive technology).
- LC6. `L`, VoiceOver and NVDA: the marked fieldset reads its legend, hint and message on focus, and whether `aria-invalid` on a group is announced (R-c; assistive technology).
- LC7. `L`, 1280 and 360: a question with no correct option: nothing picked then Send (correct), a pick then Send (wrong, "no option"), a pick then "Clear choice" then Send (correct) (a state not in the shot set).
- LC8. `L`, en and ru, 1280 and 360, after the teacher rewords or removes an option: the note and the item line, no rows (two sessions).
- LC9. `L`, 25 questions wrong, 360: rows and messages wrap, no overflow (extreme content).
- LC10. Teacher results `/teacher/courses/<c>/students/<s>/lessons/<l>`, en and ru, 1280 and 360: rows read as on the student's page (width and locale); the texts carry the course `lang`, and none only when the course read failed.
- LC11. `L`, reduced motion, Windows high contrast, 200% zoom and a touch device: checked, disabled and marked cues stay, no sticky hover border, rows and "Clear choice" at least `--control-height` (system settings, input device).
- LC12. The editor preview (an item selected) and `/teacher/courses/<c>/lessons/<l>/preview`, Teacher, en, 1280 and 360: no Send, no "Clear choice", picks local (unchanged screens).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word." "One accent ... never for status."
- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`." "Disabled: see Space and shape" (`--opacity-disabled`, `cursor: not-allowed`, native `disabled`). "Loading: the button is disabled, its label becomes the progressive form ('Sending…'), `aria-busy="true"`, and its minimum width is kept." "Hover is applied only under `@media (hover: hover)`." "`:focus-visible` shows a `--border-width-strong` outline ... at `--focus-offset`; `outline: none` is never used."
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything." "Parents lay children out with `gap`; components do not carry outer margins." "Buttons never touch fields, cards or each other."
- `design-code.md#Components/Lesson and homework (student)`: "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)." Student text is `--text-reading`; "never below `--text-small`" (`#Type`).
- `design-code.md#Buttons, icons and tooltips`: "`right`, `wrong`, `clock` are answer results"; decorative icons `aria-hidden="true"` and `focusable="false"`; one set in `src/ui/`, never emoji (C16); "Do not append arrows to button text."
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never `<body>`"; "a field error keeps the focus on that field"; "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." Error banners `role="alert"`, neutral `role="status"`.
- `design-code.md#Copy and languages`: UI copy is neutral, sentence case, second person, no apologies; ru: formal «вы», `…` single, busy label a noun («Отправка…»), no «пожалуйста», always ё, U+00A0 between a number and its unit; labels wrap, are never shortened.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ... not by truncating."
- `project-rules.md`: tokens only, no raw px/rem, pages set no `className`, no inline style; C3 reuse a token first; C5 changing an existing token is an engineer decision; C7 "Never add key handlers to a `<button>`", native elements first; C9 24 px floor, `--control-height`; C10 "A message says what happened and how to fix it"; C12 focus on error follows web-client R14-S12/R17-S3; C16 no icon set added.
- `checklist.md`: "Checkboxes/radios: label + control share single hit target (no dead zones)"; "Submit button stays enabled until request starts"; "Errors inline next to fields"; "Honor `prefers-reduced-motion` ... keep state feedback (C6)"; "Text containers handle long content ... `overflow-wrap: anywhere`"; "Never `outline: none` without focus replacement".
- `accessibility-wcag22.md#Error states`: "Focus moves to the field as the specs say (C12), and the field reads its description; a `role="alert"` on the message as well would announce it twice." `accessibility.md#Error handling`: "Show each error under its field, set `aria-invalid="true"` ... link the message with `aria-describedby`"; 2.4.11 focus not obscured; 2.5.8 target size.
- `accessibility-patterns.md#Live regions and notifications`: "Clear the container before writing to ensure the same message triggers a new announcement."
- `refactoring-ui.md#2. Spacing and sizing`: "Spacing between groups must exceed spacing within groups". `refactoring-ui-patterns.md#Text wrapping and truncation`: "Don't truncate: body text, important information, search results, error messages."
- `critique-rubric.md#Nielsen's 10 heuristics` 5 ("work kept when something fails") and 9 ("the error shown next to its source, with focus as web-client R14-S12 and R17-S3 say").
- `visual-criteria.md` 1, 2, 4, 6: one primary per screen; space inside a group smaller than between groups; every colour a role token, never colour alone; "Do empty, loading and error states keep the layout steady, with no jumps?"
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow"; "Say what went wrong and how to fix it."
- `index.md#Visual sources`: only desktop is shot (1280x800 and crops); phone and ru are the phone Playwright projects and the live check.
- Departure from `design-code.md#States` (T8, an engineer-visible decision in proposal.md): a marked question shows the message and no danger border, since a fieldset has no edge; it is recorded under "Engineer must look" so that the departure is a visible decision and not a miss; no other rule of this list is departed from.
- Sibling decisions to follow (#531, #532 as merged): no `check` hook here; a mark clears when its unit's value changes (View-local); `AnswerResult` returns nothing unless the arrays line up; "Right answer: ..." only for a wrong unit; rows and messages through `ui/ResultRows` and `ui/UnitMessages` after #845, no copied CSS.

### Copy

New keys under `items.test` (en and ru; Russian is a draft the engineer has not read): `unitErrors.invalid` (for every code at `answer[i]`) "This answer is not valid. Reload the lesson and answer this question again." / «Этот ответ недопустим. Загрузите урок заново и снова ответьте на этот вопрос.»; `result.perQuestion` "Result per question" / «Результат по вопросам»; `result.yourAnswer` "Your answer: {{answer}}" / «Ваш ответ: {{answer}}»; `result.noAnswer` "No answer" / «Нет ответа»; `result.rightAnswer` "Right answer: {{answer}}" / «Правильный ответ: {{answer}}»; `result.rightAnswerNone` "Right answer: no option" / «Правильный ответ: ни один вариант»; `view.clear` "Clear choice" / «Сбросить выбор». Reused by reference: `items.test.view.*` (hints), `studentLesson.*` (send, sending, result words, the banners, the itemChanged note); no `fieldErrors.*` text is read at a question.

### Shot list

Desktop 1280x800, en, `scale: css`, route `L` as Student A, into `frontend/screenshots/ui-item-test-answer/`. Full screens (4), crops (5), 9 shots in all:
1. `lesson-idle.png`: a radio question with a pick ("Clear choice" enabled), a checkbox question with two picks, a no-correct question, "Send" (the item changes from a live list to an answer form). Before: `before/lesson-idle.png` from `main` ("Send" and "Clear choice" are added).
2. `lesson-wrong-result.png`: after a wrong send: item line, rows with right and wrong marks, "No answer", the no-correct question, "Right answer" lines, picks still editable.
3. `lesson-question-error.png`: a 400 at a question (a real backend, "Send" pressed with the mouse so no ring shows) with the message under the options.
4. `teacher-results.png`: the teacher's results page rows.
Crops (`locator.screenshot()`):
5. `send-busy.png`: the item while the `PUT` is held: disabled rows, "Sending…".
6. `result-correct.png`: the result block, all right (no right-answer lines).
7. `result-changed.png`: the note and the item line without rows (the frame's changed-item look, #845).
8. `clear-choice.png`: a radio question in two states stacked, "Clear choice" enabled with a pick and disabled with none (the new button states).
9. `question-error-clear.png`: a marked single-choice question with its message and "Clear choice" together (R5-S10, Layout: "Clear choice" `--space-inline` below the options and the message).
More shots: none; ru, 360 and the 25-question case are in the live check and the phone Playwright assertions.
