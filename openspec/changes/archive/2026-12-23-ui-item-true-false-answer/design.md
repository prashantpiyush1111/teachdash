# Design

## Context

See proposal.md for the decisions (D1 to D15, decided by the main agent on the engineer's delegation). On `main` the true-false entry (`frontend/src/items/true-false/entry.tsx`) has a `View` with local picks keyed by statement index and text that ignores `answer`, `onAnswer`, `disabled` and `errors`, and no `AnswerResult`, `answerBody` or `check`. The backend contract is built (#541): `PUT .../items/<itemId>/answer` with `{answer: [ "true" | "false" | "not-stated" | null per statement ]}` in the stored order; 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) and at `answer[i]` (INVALID_TYPE for a non-string, INVALID_FORMAT for another string; `not-stated` only with `allowNotStated`); a `null` element is accepted; the result is `correct` only when every mark is `correct`, else `wrong`, never `unchecked`; `marks` one `correct` or `wrong` per statement (`null` is wrong); `acceptedAnswers` `[[right value]]` per statement, the codes and not the texts; the student's and the teacher's results share the shapes. The frame (`ui/AnswerFrame.tsx`) gives the View `answer`, `onAnswer`, `disabled` and `errors` by unit index, runs the entry's `check` before the request, and focuses the first `[aria-invalid="true"]` after a unit error. The merged pieces used: `ui/ResultRows` (`label`, `layout: 'line' | 'stacked'`), `ResultRow` (`mark`, `label`, `sent?`, `rightAnswer?`), `ui/UnitMessages` (`messages: {id, text}[]`, `inset?`) and `items/resultUnits.ts` (`isMarkList`, `isAcceptedList`). `AnswerResultProps` has no `itemChanged` prop: the frame draws no `AnswerResult` for a changed item.

## Goals / Non-Goals

- Goals: a student picks "True", "False" or "Not stated" for each statement and presses the existing "Send", reads the result per statement, and after a reload finds the stored picks and the result; an unanswered statement and the 400 of one statement are shown at that statement.
- Non-goals: see proposal.md "Out of scope". No backend, API, frame or token change.

## Decisions

1. **The answer value is `(string | null)[]`** by statement index: `"true"`, `"false"`, `"not-stated"` (only with `allowNotStated`), `null` for no pick. No `answerBody`: the default body `{answer: value}` carries it.
2. **The controlled View (D13).** With `onAnswer` the picks are derived from `answer` (a value that is not an offered code, a non-string and a `not-stated` with `allowNotStated` false are no pick, D11; a missing statement counts as `null`), the View keeps no picks of its own, and reports the fitted array through `onAnswer` on mount and when the statement count or `allowNotStated` changes (a stored `not-stated` then refits to `null`, D11), only when `answer` does not already fit (the dropdown's `fitted` and `lastPick` guard is the model: a stored answer that fits causes no call, so the first Send never posts `{answer: undefined}` and a press made before the report effect is not overwritten). A press reports the whole array. Without `onAnswer` it keeps its own picks exactly as R4 says (previews, the lesson preview page, D12). There is no "Clear choice" (D7).
3. **`check` (D1, D3, D11).** The entry's `check(value, content)` returns `REQUIRED` at the index of every statement whose value is not an offered code, and nothing else; the frame stops the send and gives the View `errors`. The View marks each such statement and the frame focuses the first marked fieldset.
4. **Busy and held (D8).** Each statement is `<fieldset disabled={disabled}>`; the boxes dim with `--opacity-disabled`, `cursor: not-allowed` and no hover change, the checked look stays (a rule `.statement:disabled .box`). `ChoiceInput` is not changed. Focus returns by the frame (R5-S6).
5. **The marks (D3, D4, D5).** A statement with an error code gets `aria-invalid="true"`, `tabindex="-1"` and `aria-describedby` naming its message on its fieldset; the message stands inside the fieldset under the boxes through `UnitMessages inset`, with no number (the legend is the statement). `REQUIRED` gives `items.trueFalse.unitErrors.REQUIRED`; every other code at `answer[i]` gives `items.trueFalse.unitErrors.invalid` (no per-code branch, constitution §7). The View keeps a record of the statements whose pick changed since `errors` last changed and hides their mark and message; it resets the record in the render that receives a new `errors` value (its identity), derived during render and never in an effect, since the frame's layout effect reads `[aria-invalid="true"]` in the commit that applies the errors. The boxes get no border change (D5); the message is the visible cue, and no focus ring is relied on or asserted (a script focus after a mouse press shows none). A 400 at `answer` is the frame's banner. As #533 does for WebKit, the View reads its layout once in an effect on `errors` so the focused fieldset is scrolled into view (code-phase detail).
6. **Enter (D10).** The boxes are native radios; Enter submits the form as "Send" does. No key handler.
7. **The result (D6, D9, D13).** `AnswerResult` renders `ResultRows layout="stacked"` named by `items.trueFalse.result.perStatement` with a `ResultRow` per statement from `content`, `answer`, `marks`, `acceptedAnswers` and `lang`; it returns `null` when `marks` or `acceptedAnswers` do not line up with the statement count (`isMarkList`, `isAcceptedList`) or `answer` is not an array of that length. `label` is the statement text through `PlainText` with the content `lang`; `sent` is "Your answer: <word>" for a code of the three, "No answer" for `null`, and nothing for any other value; for a wrong mark `rightAnswer` is "Right answer: <word>" from `acceptedAnswers[i][0]`, nothing when that is no known code. The word of a code is `items.trueFalse.answer.true|false|notStated` in the UI language (no `lang` attribute: the page is in it). The mark is `marks[i]`; the client compares nothing.
8. **itemChanged.** The frame shows the neutral note and draws no rows; the View drops stored picks that are no longer offered, silently. The teacher's results page shows the rows through `AnswerResultItem`, no page change; it passes the course language, and `lang` `''` (no `lang` attribute) only when the course read failed (D14).
9. **Parallel work.** Open PRs touch `registry.ts`, `en.json` and `ru.json` (#871, #878 and others); none touches `frontend/src/items/true-false/`. A merge conflict in the bundles is possible and trivial.

## Risks / Trade-offs

- **R-a (index drift).** The backend marks and answers by the STORED statement index, the client `project` drops blank or non-object statements. A payload that passed the editor's check has none, so only a corrupt payload is affected; then `isMarkList` fails and no rows are drawn (R6-S5).
- **R-b (a raw code).** `answer[i]` and `acceptedAnswers[i][0]` are codes. A code that is none of the three (a value the backend may add later) shows no line, never the raw code (R6-S3).
- **R-c (D4, aria-invalid on a fieldset).** ARIA 1.2 lists `aria-invalid` for other roles, not `group`; some screen readers may ignore it. The message is reachable through `aria-describedby` and the state is never colour alone (icon and text); live check LC6.
- **R-d (itemChanged edge).** The frame hides the rows of a changed item, so old marks are not shown against new texts. The picks that are still offered stay as stored, but index N may now be another statement; only the note warns. A stored `not-stated` that is no longer offered is dropped silently and the next Send is refused for it by `check` (D11).
- **R-e (Enter sends).** Enter on a radio sends a half-made answer only when every statement is answered (else `check` refuses it); the frame's re-send overwrites it, so harm is bounded.
- **R-f (25 statements).** 25 wrong rows and 25 messages are long; R5-S10 and R6-S8 prove they wrap at 360.
- **R-g (the Russian word case).** «Ваш ответ: Верно» keeps the capital to reuse one key per word (D9); the alternative is a second lower-cased key set.
- **R-h (D1 deviates from the issue).** Every unanswered statement is marked, not only the first; the engineer sees it under "Engineer must look".

## Migration Plan

None: no migration, no data change.

## Tests

The existing test files this change edits, each a run decision of the code phase checked by a fresh test-diff `reviewer` (D2); each edit keeps or strengthens its THEN, never weakens it:
- `frontend/src/items/true-false/entry.test.tsx`: R1-S1 (the lines about the missing `AnswerResult` and `check` become: `AnswerResult` and `check` are functions, no `answerBody`; about lines 110-112) and the R4-S6 test (about lines 409-436: its last block, which asserts that the controlled props are ignored, becomes the controlled behaviour of R5: the shown picks are `answer`, a press calls `onAnswer` with the whole array, `disabled` disables the boxes, `errors` marks; the local-picks blocks stay and run without `onAnswer`). New cases for the `View`, `check` and the `AnswerResult` may go here or in new files `ControlledView.test.tsx` and `AnswerResult.test.tsx` next to it.
- `frontend/src/items/true-false/StudentPage.test.tsx`: the R4-S10 test (about lines 154-208; title kept, D15): the "no Send button" assertion becomes one form holding all fieldsets in the received order and exactly one "Send"; the no-request assertion for a pick alone is kept.
- `frontend/e2e/itemTrueFalse.spec.ts`: the R4-S10 test (about lines 1811-1930): the same change in the browser; the preview tests (R4-S1 to R4-S5, R4-S7 to R4-S9) are run first and edited only where the new structure forces it.
- `frontend/src/items/registry.test.tsx` only if it asserts that the true-false entry has no `AnswerResult`; `frontend/src/ui/AnswerResultItem.test.tsx` gets a true-false entry in its local registry for the new R6-S9 test, no existing assertion changed. No edit of `StudentResultsPage` tests or `studentResults.spec.ts`.
- New real-backend tests go in `frontend/e2e/itemTrueFalseAnswer.spec.ts` (titles `[web-item-true-false/R5-S<n>]` and `[web-item-true-false/R6-S<n>]`, taking the seeding helpers of `itemTestAnswer.spec.ts`, `itemMatchingAnswer.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts`).

The files that must not change: `frontend/src/ui/AnswerFrame.tsx`, `ui/ResultRows.tsx`, `ui/UnitMessages.tsx`, `ui/Choice.tsx`, `items/resultUnits.ts`, `items/registry.ts`, `openspec/specs/web-student-content/spec.md` and `web-course-students` (no delta of them), the gap-fill, dropdown, matching and test code and tests, `.agents/design/`. A sibling test that fails after the change is a bug in the change, not in the test. Every scenario of the delta has one test, with `[<scenario ID>]` at the start of its title.

## UI design

### Screens touched

- The student lesson page `/student/courses/<courseId>/lessons/<lessonId>`: the true-false item becomes an answer form (the `View` with its fieldsets, the per-statement messages, the banner, "Send", the item result line, the rows and the itemChanged note).
- The teacher's results page (`/teacher/courses/<courseId>/students/<studentId>/lessons/<lessonId>`): the item's rows appear through `AnswerResultItem`; no page code changes.
- Not changed: the editor, the previews, the lesson preview page (local `View`, no Send), the course and lesson lists.

### Layout (desktop and 360 px)

Unchanged page: one reading column (`--reading-width`), `--text-reading` on `--line-height-reading`. Order inside the item: title (h3, if any), the fieldsets (legend = the statement, the wrapping boxes, the message), the banner, the send row, the result block (note, item result, rows). Statements `--space-section` apart as today; the boxes `--space-group` under the legend and `--space-inline` apart; a message stands inside its fieldset, `--space-inline` below the boxes, inset to the first box's radio column; the gap from the View to the banner or "Send" is the frame's `.actions` block and the send row to the result is `--space-block`. "Send" is natural width at 1280 and full width below 64rem. Rows stand `--space-group` apart, the lines of a row at most `--space-adjacent` apart. CSS changes only in `items/true-false/entry.module.css`.

```
 wide (1280)                                   narrow (360)
+---------------------------------------+   +---------------------------+
| London is the capital of France.      |   | London is the capital of  |
| [True] [False] [Not stated]           |   | France.                   |
| The guide speaks Italian.             |   | [True] [False]            |
| [True] [False] [Not stated]           |   | [Not stated]              |
|   (!) Choose an answer.               |   | The guide speaks Italian. |
| [ Send ]                              |   | [True] [False]            |
| (x) Not correct                       |   | [Not stated]              |
| (x)  London is the capital of France. |   |   (!) Choose an answer.   |
|      Your answer: True                |   | [ Send (full width)     ] |
|      Right answer: False              |   | (x) Not correct           |
| (ok) The guide speaks Italian.        |   | (x)  London is the ...    |
|      Your answer: Not stated          |   |      Your answer: True    |
+---------------------------------------+   +---------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Unanswered: nothing checked in a statement, "Send" enabled, no result block. A press of Send marks every unanswered statement (R5-S4).
- Picked: radios checked, the look of R4-S4; Send does not change it.
- Marked statement (check or 400 at `answer[i]`): that fieldset has `aria-invalid`, `aria-describedby`, the message under its boxes (alert icon, danger text); the boxes keep their look; focus on the first marked fieldset (the message is the cue, no ring is asserted); the picks stay; no banner. 400 at `answer`: the frame's danger banner with "Reload" and no marked statement. A mark clears when that statement's pick changes.
- Busy: every fieldset natively disabled, boxes `--opacity-disabled`, `cursor: not-allowed`; "Send" disabled, "Sending…" at its kept width; the old result block `aria-busy` and not dimmed.
- Held (answers read failed): fieldsets and "Send" natively disabled, no busy label.
- Success: the result block under "Send": the note when `itemChanged` (and then no rows), the item result line (icon and word), the stacked rows; the fieldsets stay editable and hold the stored picks; the rows do not change until the next send is read back.
- Re-read failed, the other banners and the not-available state: as web-student-content R4-S9, R4-S12 and R4-S13 say.

### Copy (i18n keys and text)

New keys under `items.trueFalse` in `frontend/src/i18n/en.json` and `ru.json` (the key names are the code phase's to confirm; Russian is a draft the engineer has not read): `unitErrors.REQUIRED` "Choose an answer." / «Выберите ответ.»; `unitErrors.invalid` (every other code at `answer[i]`) "This answer is no longer available. Reload the lesson and choose again." / «Этот ответ больше недоступен. Загрузите урок заново и выберите ответ снова.»; `result.perStatement` "Result per statement" / «Результат по утверждениям»; `result.yourAnswer` "Your answer: {{answer}}" / «Ваш ответ: {{answer}}»; `result.noAnswer` "No answer" / «Нет ответа»; `result.rightAnswer` "Right answer: {{answer}}" / «Правильный ответ: {{answer}}». Reused by reference: `items.trueFalse.answer.true|false|notStated` (the words, D9), `studentLesson.*` (send, sending, result words, the banners, the itemChanged note). The editor's `items.trueFalse.errors.answer.REQUIRED` is editor-only and not reused as a key.

### A11y (focus order, keyboard, aria-*)

- Tab order: each radio group is one stop, then "Send"; messages, rows and the live regions are no tab stops. Space and arrows are native; Enter on a radio submits the form natively (D10); Escape does nothing of the page's.
- A marked statement has `aria-invalid="true"`, `tabindex="-1"` and `aria-describedby` naming its message on the fieldset; the messages have no `role="alert"` (the group reads its description once on focus, so focus reads "statement text, group, Choose an answer."). Focus goes to the first marked fieldset by the frame's unit focus (a ring shows only after a keyboard press, so it is not relied on); after a request it returns to the control that had it, else "Send".
- Rows: the mark icon `aria-hidden` with the hidden word; the statement text carries the content `lang`; the visible word of the item result line is announced by the frame's live region. The `View` has no live region of its own.

### Components and tokens (reused or new)

Reused: `ui/ResultRows`, `ResultRow` and `ui/UnitMessages`, `ChoiceInput`, `ResultLine`, `StatusMessage` (the note), `LiveStatus`, the icons `alert`, `right`, `wrong`, `info`. New components: none. New tokens: none. Changed: `frontend/src/items/true-false/entry.module.css` (`.statement:disabled .box`, the marked fieldset's description spacing). No stop-list item of the workflow is hit.

### Visual plan per screen and state

Hierarchy in every state: primary the statements and their boxes (the task); secondary "Send" and the item result line; tertiary the messages and the muted lines of the rows. Tokens: all existing; new tokens: none. Density: the View's reading density as today; no card, divider or shadow added.
1. Idle / picked: a fieldset per statement, legend `--text-reading` 600 (unchanged), the wrapping content-sized boxes `--space-group` under it, `--space-inline` apart (checked = `--color-accent-subtle` + `--border-width-strong` accent), statements `--space-section` apart; "Send" `--space-block` below the View (the frame's `.actions`). Unanswered: nothing checked, Send enabled, no result block.
2. Statement not answered after Send (check): under that statement's boxes `UnitMessages inset` (alert icon `--icon-size-small`, "Choose an answer." danger `--text-small`, `--space-inline` below the boxes, inset to the first box's radio column); every unanswered statement marked; the boxes keep their look; focus on the first marked fieldset (a ring shows only after a keyboard press); no banner, no request; picks stay; a mark clears when that statement's pick changes.
3. 400 at `answer[i]`: the same place and look with the "no longer available" text; focus on the first marked fieldset; 400 at `answer` is the frame's banner with "Reload".
4. Busy and held: every fieldset natively disabled, boxes `--opacity-disabled`, `cursor: not-allowed`, hover border off, checked look kept; "Send" "Sending…" at its reserved width; the old result block `aria-busy`, not dimmed; focus returns to the control that had it, else "Send".
5. Result correct: `--space-block` under Send, item line "Correct" (success, icon and word), then `ResultRows stacked`: per statement a `right` mark (16 px icon in an `--icon-size` box and hidden word), the statement (600, content `lang`), "Your answer: True" (regular); rows `--space-group` apart, wrapping anywhere, never clamped.
6. Result wrong: as 5 plus `wrong` marks (danger text) and, only on a wrong statement, "Right answer: False" muted `--text-base` in the `rightAnswer` slot; a `null` statement reads "No answer" then its right answer; `not-stated` reads "Not stated" in both lines (the words of the boxes).
7. Reload with a stored answer: the boxes show the stored picks checked, no message, no announcement; the result block as stored; the View stays editable.
8. `itemChanged`: the neutral note and the item line, no rows (the frame draws no `AnswerResult`); the View drops a stored pick that is no longer offered silently.
9. Teacher's results page: `AnswerResultItem` heading, item line, the same stacked rows, read-only; `lang` is the course language, none when the course read failed.
10. Preview pages (editor preview, lesson preview page): unchanged look, no Send, no message, local picks (`onAnswer` absent).
360 px: one column, boxes wrap content-sized, rows full width, "Send" full width below 64rem, row text starts under the result word; Russian wraps, nothing truncated. Left out by name: the Send button, banners, itemChanged note and busy label (the frame); the editor.

### Live-check items

Route `L` = `/student/courses/<c>/lessons/<l>` as Student A, real backend, a true-false item of 3 statements (`allowNotStated` on, one 500-character statement, one with a 100-letter word) and a second of 25; `en` and `ru` unless noted.
- LC1. `L`, 360, en and ru: idle, boxes wrap, "Send" full width, no horizontal scroll (phone and locale; not a shot).
- LC2. `L`, 360, a wrong result: three-line rows, "Right answer" wrapping, the long statement whole, row text under the result word (width and locale).
- LC3. `L`, 360, Send with nothing picked: messages under every unanswered statement, the focus ring on the first fieldset not hidden by the tab bar (phone and focus).
- LC4. `L`, 1280, keyboard: Tab (each group one stop, then Send), arrows move the pick, Space checks, Enter sends; focus after Send returns to the control that had it (keyboard).
- LC5. `L`, VoiceOver and NVDA: the result word once after a send, and a reload speaks nothing about picks (assistive technology).
- LC6. `L`, VoiceOver and NVDA: a marked fieldset reads its legend (the statement), the group and the message on focus, and whether `aria-invalid` on a group is announced (R-c; assistive technology).
- LC7. `L`, 1280 and 360, two sessions: the teacher switches "not stated" off after the student loaded the page, the student sends "Not stated": 400 at `answer[i]`, the message at the statement (two sessions).
- LC8. `L`, en and ru, two sessions: the teacher rewords a statement after the answer: the note and the item line, no rows (two sessions).
- LC9. `L`, 25 statements all wrong, 1280 and 360: rows and messages wrap, no overflow (extreme content).
- LC10. Teacher results route, en and ru, 1280 and 360: rows read as on the student's page, statements carry the course `lang` (width and locale).
- LC11. The editor preview (an item selected) and `/teacher/courses/<c>/lessons/<l>/preview`, Teacher, en, 1280 and 360: no Send, no message, picks local (unchanged screens).
- LC12. `L`, reduced motion, Windows high contrast, 200% zoom and a touch device: checked, disabled and unanswered cues stay, no sticky hover border, boxes at least `--control-height` (system settings, input device).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word." "One accent ... never for status."
- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`." "Disabled: see Space and shape" (`--opacity-disabled`, `cursor: not-allowed`, native `disabled`). "Loading: the button is disabled, its label becomes the progressive form ('Sending…'), `aria-busy="true"`, and its width does not change." "Hover is applied only under `@media (hover: hover)`." "`:focus-visible` shows a `--border-width-strong` outline ... at `--focus-offset`; `outline: none` is never used."
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything." "Parents lay children out with `gap`; components do not carry outer margins." "Buttons never touch fields, cards or each other."
- `design-code.md#Components/Lesson and homework (student)`: "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)." Student text is `--text-reading`; "never below `--text-small`" (`#Type`).
- `design-code.md#Buttons, icons and tooltips/Icons`: "`right`, `wrong`, `clock` are answer results"; decorative icons `aria-hidden="true"` and `focusable="false"`; one set in `src/ui/`, never emoji (C16).
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never `<body>`"; "a field error keeps the focus on that field"; "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." Error banners `role="alert"`, neutral `role="status"`.
- `design-code.md#Copy and languages`: UI copy is neutral, sentence case, second person, no apologies; ru: formal «вы», messages in the imperative, `…` single, busy label a noun («Отправка…»), no «пожалуйста», always ё, U+00A0 between a number and its unit; labels wrap, are never shortened.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ... not by truncating."
- `project-rules.md`: tokens only, no raw px/rem, pages set no `className`, no inline style; C3 reuse a token first, a new one is role-named and listed; C5 changing an existing token is an engineer decision; C7 "Never add key handlers to a `<button>`", native elements first; C9 24 px floor, `--control-height`; C10 "A message says what happened and how to fix it"; C12 focus on error follows web-client R14-S12/R17-S3; C16 no icon set added; C18 44x44 does not apply; C21 one radius and the overlay-only shadow are not a violation.
- `checklist.md`: "Checkboxes/radios: label + control share single hit target (no dead zones)"; "Errors inline next to fields"; "Honor `prefers-reduced-motion` ... keep state feedback (C6)"; "Text containers handle long content ... `overflow-wrap: anywhere`"; "Never `outline: none` without focus replacement".
- `accessibility-wcag22.md#Error states`: "Focus moves to the field as the specs say (C12), and the field reads its description; a `role="alert"` on the message as well would announce it twice." `accessibility.md#Error handling`: "Show each error under its field, set `aria-invalid="true"` ... link the message with `aria-describedby`"; `#Focus not obscured (2.4.11)`; `#Target size (2.5.8)`.
- `accessibility-patterns.md#Live regions and notifications`: "Clear the container before writing to ensure the same message triggers a new announcement."
- `refactoring-ui.md#2. Spacing and sizing`: "Spacing between groups must exceed spacing within groups". `refactoring-ui-patterns.md#Text wrapping and truncation`: "Don't truncate: body text, important information, search results, error messages." `#Form design/Input states`: error text next to the field, never colour alone.
- `critique-rubric.md#Nielsen's 10 heuristics` 3 (a clear way out of unwanted states), 5 ("work kept when something fails"), 9 ("the error shown next to its source, with focus as web-client R14-S12 and R17-S3 say").
- `visual-criteria.md` 1, 2, 4, 6: one primary per screen; space inside a group smaller than between groups; every colour a role token, never colour alone; "Do empty, loading and error states keep the layout steady, with no jumps?"
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow"; "Say what went wrong and how to fix it." `frontend-design-principles.md`: no "'→' appended to link and button text", no numbered markers on a non-sequence.
- `visual-layout.md#Apply`: "Use `gap` for sibling rhythm". `visual-type.md#Apply`: prose 45-75ch, `text-wrap: pretty` on body text.
- `index.md#Visual sources`: only desktop is shot (1280x800 and crops); phone and ru are the phone Playwright projects and the live check.
- Departure from `design-code.md#States` (Error) for the marked statement (D5): the message and no danger border, since a fieldset has no edge and each box is a bordered control with a checked look; recorded in proposal.md as the routine decision D5, so the departure is visible and not a miss.
- Sibling decisions to follow (#531 dropdown, #532 matching, #533 test, as merged): a mark clears when its unit's value changes (View-local, from the `errors` identity); `AnswerResult` returns nothing unless the arrays line up; "Right answer: ..." only for a wrong unit; rows and messages through `ui/ResultRows` and `ui/UnitMessages`, no copied CSS; the View reads the layout once in an effect before the frame's focus (WebKit scroll).

### Shot list

Desktop 1280x800, en, `scale: css`, route `L` as Student A, into `frontend/screenshots/ui-item-true-false-answer/`. Full screens (4), crops (3), 7 shots in all:
1. `lesson-idle.png`: three statements with picks (one "Not stated"), one unanswered, "Send". Reason: the item changes from a live list to an answer form. Before: `before/lesson-idle.png`, a crop of the item from `main` ("Send" is added).
2. `lesson-wrong-result.png`: after a wrong send: item line, rows with right and wrong marks and the "Right answer" lines, picks still editable ("No answer" cannot be made through the UI because `check` refuses it, so it is a unit-test case only).
3. `lesson-statement-error.png`: "Send" pressed with the mouse with one statement unanswered: the message under it, no ring after a mouse press. Reason: the new message place.
4. `teacher-results.png`: the teacher's results page rows. Reason: the second host of `AnswerResult`.
Crops (`locator.screenshot()`):
5. `send-busy.png`: the item while the `PUT` is held: disabled boxes, "Sending…". Reason: the new disabled look.
6. `result-correct.png`: the result block, all right (no right-answer lines). Reason: the state without "Right answer".
7. `result-changed.png`: the note and the item line without rows. Reason: the frame's changed-item look for this type.
More shots: none. The 400 at `answer[i]` has the look of shot 3 with another text (a Playwright assertion); ru, 360 and the 25-statement case are in the live check and the phone Playwright assertions.
