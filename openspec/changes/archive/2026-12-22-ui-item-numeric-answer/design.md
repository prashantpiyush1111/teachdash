# Design

## Context

See proposal.md for the decisions (D1 to D14, decided by the main agent on the engineer's delegation). On `main` the numeric entry (`frontend/src/items/numeric/entry.tsx`) has a `View` that keeps the typed text in its own state by the projected question index and ignores `answer`, `onAnswer`, `disabled` and `errors`, a `project` that leaves out questions with a blank or non-string text (so the projected index is not always the stored index), and no `AnswerResult`, `answerBody` or `check`. The field is the shared `ui/InlineAnswerInput` (`inputMode="text"`, props `disabled`, `invalid`, `describedBy`). The backend contract is built (#542, item-numeric R3): `PUT .../items/<itemId>/answer` with `{answer: [string|null per question]}`, an array of the stored question count in the stored order (the student projection keeps every question and drops only the answer and the tolerance); 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) and at `answer[i]` (INVALID_TYPE for a non-string, TOO_LONG over 32 UTF-16 units counted before strip, INVALID_FORMAT when, after strip, the text is not `-?[0-9]+([.,][0-9]+)?` with ASCII digits); a blank or `null` is accepted and marked wrong; the result is `correct` or `wrong`; `marks` one per question; `acceptedAnswers[i]` one text per question, `"<answer>"` or `"<answer> ± <tolerance>"`, with no unit and independent of the answer; with `itemChanged` both come from the snapshot.

The change uses pieces that are on `main`: `ui/ResultRows` (`label`, `layout: 'line' | 'stacked'`), `ResultRow` (`mark`, `label`, `sent?`, `rightAnswer?`), `ui/UnitMessages` (`messages: {id, text}[]`, `inset?`), `items/resultUnits.ts` (`isMarkList(value, count)`, `isAcceptedList(value, count)`), the frame's optional `check(value, content)` hook (web-student-content R4-S18) and the frame's focus on the first `[aria-invalid="true"]`. `AnswerResultProps` has no `itemChanged` prop: the frame draws no `AnswerResult` for a changed item.

## Goals / Non-Goals

- Goals: a student types a number per question and presses the existing "Send", reads the result per question, and after a reload finds the typed texts and the result; a field that is not a number is stopped before the request, and the 400 of one field is shown at that field.
- Non-goals: see proposal.md "Out of scope". No backend, API, frame or token change.

## Decisions

1. **The answer value is `(string | null)[]`** keyed by the stored question index, of length `count`: the typed text of each question, `null` for a question never typed into and for a question `project` left out. No `answerBody`: the default body `{answer: value}` carries it (D8: the text as typed).
2. **Stored index (D5).** `project` returns `{questions: [{text, unit?, at}], count}`: `at` the index in the stored array, `count` its length. The `NumericContent` type grows by `at?` and `count?`. The View, `check` and `AnswerResult` read `at` and `count` from the content they are given; when they are absent (the backend's own student shape, which keeps every question) the position in the array is the index and the array length is the count. The uncontrolled preview ignores `at` and keeps its typed text by projected index as R3-S3 and R4-S1 say.
3. **The controlled View (R5-S1, R5-S2).** With `onAnswer` the texts are derived from `answer` (a non-string is `null`, shown empty; the array is read by `at`), the View keeps no text of its own, and it reports the fitted array through `onAnswer` on mount and when the question count changes, only when `answer` does not already fit (the dropdown's `fitted` guard is the model), so the first Send never posts `{answer: undefined}` and a keystroke made before the report effect is not overwritten. A keystroke reports the whole array with the text as typed (no trim, no comma conversion, D1, D8). Without `onAnswer` it keeps its own text exactly as R3 says (previews, lesson preview page).
4. **The client check (D6, D7).** `check(value, content)` returns the unit errors by stored index for every kept question, all at once: `REQUIRED` for a blank, empty or `null` text, `TOO_LONG` when `text.length` (UTF-16 units, before the trim) is over 32, `INVALID_FORMAT` when the trimmed text does not match `^-?[0-9]+([.,][0-9]+)?$`. It does not use the editor's `number.ts` pattern. The frame runs `check` before the request and, on errors, marks and focuses the first.
5. **Busy and held.** `disabled` goes to every input natively (`--opacity-disabled`, `cursor: not-allowed`, no hover change); the unit text keeps its colour. Focus returns by the frame (R5-S7).
6. **The 400 and the marked field (D9).** A field with an error code gets the `invalid` look of `InlineAnswerInput` (the strong danger border, the padding compensated), `aria-invalid="true"` and `aria-describedby` naming its message; the message stands under the question's row through `UnitMessages inset`, with no number. Codes: INVALID_FORMAT, INVALID_TYPE and REQUIRED read `items.numeric.unitErrors.number`; TOO_LONG reads `items.numeric.unitErrors.tooLong`; a code that has a `fieldErrors.<code>` text of its own reads that text alone, and a code that has none reads `items.numeric.unitErrors.number` ("Enter a number."), so the field is always marked and the frame shows no banner (D14). The View keeps a record of the fields edited since `errors` last changed and hides their mark and message; it resets the record in the render that receives a new `errors` value (its identity), derived during render and never in an effect, since the frame's layout effect reads `[aria-invalid="true"]` in the commit that applies the errors. A WebKit layout read on `errors` (as matching and test have) keeps the focused field in view; the live check L6 covers it. A 400 at `answer` is the frame's banner. The row and its message sit in one wrapper so the gap is `--space-inline` once (the question's `gap` plus the message's own margin would double it).
7. **Enter.** The field is a native text input in the frame's form; Enter submits as "Send" does, and the check stops a blank. No key handler.
8. **The result (D10).** `AnswerResult` renders `ResultRows layout="stacked"` named by `items.numeric.result.perQuestion` with a `ResultRow` per kept question from `content`, `answer`, `marks`, `acceptedAnswers` and `lang`, all read by `at`; it returns `null` when `marks` and `acceptedAnswers` do not line up with `count` (`isMarkList`, `isAcceptedList`) or `answer` is not an array of that length; an `answer[at]` that is blank or not a string reads "No answer". `label` is the question text; `sent` is "Your answer: <typed> <unit>" or "No answer"; for a wrong mark `rightAnswer` is "Right answer: <acceptedAnswers[at][0]> <unit>" (an empty list gives no line). The number and the unit are joined by U+00A0 and sit in one `<span lang>` with the content language (no `lang` attribute when `lang` is `''`); every text goes through `PlainText`. No mark on the fields (D10).
9. **itemChanged (D11).** The frame shows the neutral note and draws no rows; the View fills each field from the stored slot of its stored index, with an empty field for a question added at the end and the extra slots dropped, silently. The teacher's results page shows the rows through `AnswerResultItem` with `entry.project(snapshot payload)`, no page change; it passes the course language, and `lang` `''` (no `lang` attribute) only when the course read failed.
10. **Copy.** Keys in `en` and `ru` (see "Copy" below); the existing `fieldErrors.*` and `studentLesson.*` keys are reused.

## Risks / Trade-offs

- **R-a (itemChanged edge).** The frame hides the rows of a changed item, so old marks are not shown against new texts. The fields are filled by stored index, so a question removed or inserted in the middle of the list shifts the stored texts onto other questions; only the note warns. Same as the siblings.
- **R-b (D7, the client and the backend differ at the edges).** The backend strips U+00A0, U+2007 and U+202F as well (`AnswerText.isWhitespace` is `Character.isWhitespace || Character.isSpaceChar`), so those never give a 400. JS `trim()` strips U+FEFF and Java's strip does not (it is category Cf): a number wrapped in U+FEFF passes the client and gets a 400 `INVALID_FORMAT` at its field, which shows "Enter a number." R5-S8 uses it as the real-backend way to a 400 at a field. In the other direction U+001C to U+001F are stripped by Java and not by `trim()`, so the client refuses a text the backend would accept (harmless). A Unicode digit is refused by both. The code phase confirms that Playwright `fill` keeps a typed U+FEFF; if it does not, the implementer reaches the real 400 another way that does not weaken R5-S8.
- **R-c (D1, no hint, text keyboard).** A student may not know that "1,000" is read as 1.000 in every language, and the text keyboard is the full one. Kept as #467 left it; the live check covers the phone keyboards (L3).
- **R-d (D6).** The backend would accept a blank as unanswered; the client blocks it, so a student cannot send a partly answered item. Per the issue.
- **R-e (a long number).** A 10ch field shows about 10 digits; a 27-character answer scrolls inside it. Not a layout break (L4).
- **R-f (25 questions).** 25 wrong rows and 25 messages are long; R5-S12 and R6-S8 prove they wrap at 360.
- **R-g (Russian copy).** A draft the engineer has not read.

## Migration Plan

None: no migration, no data change.

## Tests

The existing test files this change may edit, each only as a run decision of the code phase checked by a fresh test-diff `reviewer`, and each edit keeps or strengthens its THEN, never weakens it:
- `frontend/src/items/numeric/entry.test.tsx`: R1-S1 (the assertion that the entry has no `AnswerResult` becomes an `AnswerResult` function and a `check`, still no `answerBody`); R3-S3's ignored-props block (it asserts that `onAnswer` is not called, `disabled` disables nothing and `errors` marks nothing: it moves to the mode without `onAnswer`, with every assertion kept, and the controlled behaviour gets its own tests); R3-S4 (the expected `project` results gain `at` and `count`; every old assertion stays); new cases for the `View`, `check` and the `AnswerResult` may go here or in new files `ControlledView.test.tsx` and `AnswerResult.test.tsx` next to it.
- `frontend/src/items/numeric/StudentPage.test.tsx`: the R4-S6 test (title kept, "no Send button") is rewritten to the new scenario: one form holding the inputs in the received order and exactly one "Send"; the assertion is replaced, not dropped, and the no-request assertions are kept.
- `frontend/src/items/registry.test.tsx`: only if it asserts that the numeric entry has no `AnswerResult`.
- `frontend/src/pages/StudentLessonPage.test.tsx`, `frontend/src/ui/AnswerResultItem.test.tsx` and `frontend/src/pages/StudentResultsPage.test.tsx`: new cases for the numeric item, only if the existing ones do not cover it.
- `frontend/e2e/itemNumeric.spec.ts`: its student-page tests stay; run them first and edit only what the new structure forces. The new real-backend tests go in `frontend/e2e/itemNumericAnswer.spec.ts` (titles `[web-item-numeric/R5-S<n>]` and `[web-item-numeric/R6-S<n>]`, taking the seeding helpers of `itemTestAnswer.spec.ts`, `itemMatchingAnswer.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts`).

The files that must not change: `frontend/src/ui/AnswerFrame.tsx`, `frontend/src/ui/ResultRows.tsx`, `frontend/src/ui/UnitMessages.tsx`, `frontend/src/ui/InlineAnswerInput.tsx`, `frontend/src/items/resultUnits.ts`, `frontend/src/items/registry.ts`, `openspec/specs/web-student-content/spec.md` and no delta of it, the gap-fill, dropdown, matching, word-box and test code and tests, `.agents/design/`. A sibling test that fails after the change is a bug in the change, not in the test. Every scenario of the delta has one test, with `[<scenario ID>]` at the start of its title.

## UI design

### Screens touched

- The student lesson page `/student/courses/<courseId>/lessons/<lessonId>`: the numeric item becomes an answer form (the `View` with its inputs, the per-field messages, the banner, "Send", the item result line, the rows and the itemChanged note).
- The teacher's results page (`/courses/<courseId>/students/<studentId>/lessons/<lessonId>`): the numeric item's rows appear through `AnswerResultItem`; no page code changes.
- Not changed: the editor, the previews, the lesson preview page (local `View`, no Send), the course and lesson lists.

### Layout (desktop and 360 px)

Unchanged page: one reading column (`--reading-width`), `--text-reading` on `--line-height-reading`. Order inside the item: title (h3, if any), the questions (label, the row of the input and the unit, the message), the banner, the send row, the result block (note, item result, rows). Questions `--space-section` apart as today; the label `--space-inline` above its row; the message `--space-inline` below its row, inset by `--space-group`; the gap from the View to the banner or "Send" is the frame's. "Send" is natural width at 1280 and full width below 64rem. Rows stand `--space-group` apart, with the lines of a row at most `--space-adjacent` apart.

```
 wide (1280)                                    narrow (360)
+----------------------------------------+   +----------------------------+
| A train covers 120 km in 2 hours...    |   | A train covers 120 km in   |
| [ 58         ] km/h                    |   | 2 hours. How fast is it?   |
| Freezing point of the solution?        |   | [ 58         ] km/h        |
| [            ]                         |   | Freezing point of the      |
|   (!) Enter a number.                  |   | solution?                  |
| [ Send ]                               |   | [            ]             |
| (x) Not correct                        |   |   (!) Enter a number.      |
| (x)  A train covers 120 km ...         |   | [ Send (full width)      ] |
|      Your answer: 58 km/h              |   | (x) Not correct            |
|      Right answer: 60 ± 0.5 km/h       |   | (x)  A train covers ...    |
| (ok) Freezing point of the solution?   |   |      Your answer: 58 km/h  |
|      Your answer: -0,5                 |   |      Right answer: 60 ...  |
+----------------------------------------+   +----------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Unanswered: every field empty, "Send" enabled, no result block.
- Typed: the text in `--text-reading`, tabular figures; hover border `--color-text-muted` under `@media (hover: hover)`; the global focus ring.
- Check error or 400 at a field: that field has the strong danger border, `aria-invalid`, `aria-describedby`, the message under its row (alert icon, danger text); focus on the first marked field; the typed texts stay; no banner. 400 at `answer`: the frame's danger banner with "Reload" and no marked field. The mark clears when that field is edited.
- Busy: every input natively disabled, "Send" disabled "Sending…" at its kept width; the old result block `aria-busy` and not dimmed. Held (answers read failed): inputs and "Send" natively disabled, no busy label.
- Success: the result block under "Send": the note when `itemChanged` (and then no rows), the item result line (icon and word), the stacked rows; the fields stay editable and hold the stored texts; the rows do not change until the next send is read back.
- Empty item (no usable question): the muted line of #467; no form change here.
- Re-read failed, the other banners and the not-available state: as web-student-content R4-S9, R4-S12 and R4-S13 say.

### Copy (i18n keys and text)

New keys under `items.numeric` (en and ru; Russian is a draft the engineer has not read): `unitErrors.number` "Enter a number." / «Введите число.»; `unitErrors.tooLong` "Enter a number of at most 32 characters." / «Введите число не длиннее 32 символов.» (U+00A0 before «символов»); `result.perQuestion` "Result per question" / «Результат по вопросам»; `result.yourAnswer` "Your answer: {{answer}}" / «Ваш ответ: {{answer}}»; `result.noAnswer` "No answer" / «Нет ответа»; `result.rightAnswer` "Right answer: {{answer}}" / «Правильный ответ: {{answer}}». The result shows the backend's `acceptedAnswers` text as given, with a dot as the decimal separator, also in `ru`, next to the student's typed text, which may use a comma (D13). Reused by reference: `fieldErrors.*` (a code with no key of ours), `studentLesson.*` (send, sending, result words, the banners, the itemChanged note). The existing `fieldErrors.REQUIRED` "Please fill this in." is not used for a blank field (the check gives `unitErrors.number`).

### A11y (focus order, keyboard, aria-*)

- Tab order: each input one stop in the stored order (the unit is no stop), then "Send"; messages, rows and the live regions are no tab stops. Enter in a field submits the form natively; Escape does nothing of the page's.
- A marked field has `aria-invalid="true"` and `aria-describedby` naming its message (and keeps its labelling by `aria-labelledby` of the question text and the unit); the messages have no `role="alert"`. Focus goes to the first marked field by the frame; after a request it returns to the control that had it, else "Send".
- Rows: the mark icon `aria-hidden` with the hidden word; the question text, the answers and the right answer carry the content `lang`; the visible word of the item result line is announced by the frame's live region. The `View` has no live region of its own.

### Components and tokens (reused or new)

Reused: `ui/InlineAnswerInput`, `ui/ResultRows`, `ResultRow` and `ui/UnitMessages`, `ResultLine`, `StatusMessage` (the note), `LiveStatus`, the icons `alert`, `right`, `wrong`, `clock`. New components: none. New tokens: none. Changed: `frontend/src/items/numeric/entry.module.css` only for the wrapper that keeps the row-to-message gap single.

### Visual plan per screen and state

Screen: student lesson page, numeric item (View is now a form with Send). Desktop 1280 and 360, en and ru.
- Unanswered / typed (hierarchy: question text 600 `--text-reading` primary; field secondary; unit and Send follow; Send the one primary).
  Tokens: existing `.view/.question/.text/.row/.unit` (`--space-section` between questions, `--space-inline` label-to-row and field-to-unit, `--space-group` frame gaps). Layout: one column at every width; input `--answer-width`, unit after it, wraps under it at 360; Send full width below `64rem`. Density: as #467.
- Typed: value in `--text-reading`, `tabular-nums`; hover border `--color-text-muted` (`hover: hover` only); focus ring global.
- Invalid ("Enter a number." / 33+ chars / 400 text): strong `--color-danger-text` border (padding compensated), `aria-invalid`, `aria-describedby`; message `FieldError` (alert icon `--icon-size-small`, `--text-small`, danger text) under the row, inset `--space-group`, `--space-inline` below the row (not doubled). Marks clear on edit. Focus on the first marked field; no layout jump other than the message height.
- Disabled while sending: native `disabled`, `--opacity-disabled`, `not-allowed`; unit text stays full colour; Send "Sending…" with reserved width; focus returns to the control that had it or Send.
- Result block (under Send, `--space-group` gaps, frame): item line (`ResultLine`, icon + word) primary; rows secondary: `<ol aria-label="Result per question">`, `stacked`, rows `--space-group` apart; per row mark icon `--icon-size-small` (success/danger text) + hidden word, question text 600, "Your answer: 59,5 km/h" regular, tertiary "Right answer: 60 ± 0.5 km/h" muted (wrong only). Wraps, never clips (`overflow-wrap: anywhere`).
- Result correct: rows without the right-answer line; all marks success.
- After reload: fields prefilled by stored index (comma kept as typed), rows shown, View editable.
- itemChanged: neutral banner "The teacher changed this item after your answer." (icon + word, `role="status"`), item line, no rows; fields prefilled where the question still exists.
- Teacher's results page (`AnswerResultItem`): heading, item line, the same rows with no View above; no page change.
- Empty item (no usable question): the muted line of #467 `.empty`; no form change here (the frame mounts only for items with questions in practice).
New tokens: none (C3). New components: none; new CSS: none expected beyond a wrapper for row+messages spacing in `entry.module.css`. Radius, shadow, dependency: none (C5, C16).
Excluded from this plan, by name: the Send button and banners (frame #135), the editor, the preview box.

### Live-check items

- L1. `/student/courses/<c>/lessons/<l>` as student, en and ru, 360 px: unanswered, error, wrong result, reloaded; no horizontal scroll, unit wraps under the field, messages and rows wrap (not a shot: phone widths are not shot).
- L2. Same page, ru, 360: question text 500 chars and unit 20 letters; row labels and "Right answer" with a long tolerance; "Введите число не длиннее 32 символов." wrap.
- L3. `/student/courses/<c>/lessons/<l>` as student, unanswered state, on a phone. Phone keyboards, iOS Safari and Chrome Android: `inputMode="text"` opens the full keyboard; minus and comma can be typed (carried from the #467 live check).
- L4. `/student/courses/<c>/lessons/<l>` as student, unanswered state, 1280 and 360: 27-character answer in the 10ch field: scrolls inside, no layout shift; and a 32/33-character paste (33 gives the length message).
- L5. `/student/courses/<c>/lessons/<l>` as student, in the check-error state and then the wrong-result state. Screen reader (VoiceOver and NVDA, en and ru): invalid field reads label + unit + message; after Send the result word and rows ("Correct"/"Not correct") are read; focus after a 400 and after "Enter a number.".
- L6. Safari/WebKit on Linux and macOS: scroll position after the frame focuses the first invalid field in a long lesson (matching needed a layout effect for it).
- L7. Teacher `/teacher/courses/<c>/students/<s>/lessons/<l>` (results), en and ru, 360 and 1280: rows of a numeric answer, including a changed item (rows from the snapshot).
- L8. `/student/courses/<c>/lessons/<l>` as student, send-busy state (the request held): a lesson with two numeric items and 25 questions: send-busy with all fields disabled, tab order Send last, no sticky/overlay covers the focused field (WCAG 2.4.11).
- L9. `/student/courses/<c>/lessons/<l>` as student, check-error state, 200% zoom and reduced motion on the error state (state change stays visible).
- L10. Two accounts: the teacher edits the item in the editor `/teacher/courses/<c>/lessons/<l>` after the student has answered (question added or removed); then `/student/courses/<c>/lessons/<l>` as the student, with the page opened before the edit (send gives the 400 at `answer` -> "Reload" banner) and after a reload (the note path, the result state).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- design-code.md#States: "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."
- design-code.md#States: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ("Saving…", "Sending…"...), `aria-busy="true"`, and its minimum width is kept so the layout does not jump."
- design-code.md#States: "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never used." "Hover is applied only under `@media (hover: hover)`." "Input borders go to `--color-text-muted`."
- design-code.md#Space and shape: "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute." "Parents lay children out with `gap`; components do not carry outer margins." "Shadow only on overlays."
- design-code.md#Direction: "Status is never colour alone: success, neutral and danger always carry an icon and a word."
- design-code.md#Components/Lesson and homework (student): "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)." "inline answers are ... a short input (`--answer-width`)".
- design-code.md#Components/Fields: "A field is a label (600), the control, an optional hint and an error, with `--space-adjacent` between them."
- design-code.md#Buttons, icons and tooltips/Button roles: "Primary: accent fill ... one primary per group." Icons `right`, `wrong`, `clock` are answer results (Icons, "Meanings are fixed").
- design-code.md#Components/Banner: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- design-code.md#Type: "Student reading text ... `--text-reading` with `--line-height-reading`." "Never below `--text-small`." "Numbers in columns and counters use `font-variant-numeric: tabular-nums`."
- design-code.md#Layout and screens: "At 360 every page fits without horizontal scroll"; Russian "absorbed by wrapping ... not by truncating".
- design-code.md#Copy and languages: "UI copy is neutral, sentence case, second person, no apologies." ru: formal «вы», «» quotes, `…`, "a non-breaking space (U+00A0) between a number and its unit", always ё, messages in the imperative.
- design-code.md#Accessibility: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." "Target size: controls are `--control-height`."
- project-rules.md: tokens only, no raw px/rem (base rules); C3 reuse a token first; C5 `--radius`, `--shadow-overlay` and other existing tokens are not changed; C7 native elements, no key handlers on a button; C10 messages say what happened and how to fix it; C16 no new icon set or dependency.
- accessibility.md#Error handling (3.3.1, 3.3.3): "Show each error under its field, set `aria-invalid="true"` on the field and link the message with `aria-describedby`; the message says what happened and how to fix it"; focus per C12 (the frame focuses the first invalid field, no summary).
- checklist.md#Forms: "Errors inline next to fields"; "Submit button stays enabled until request starts; spinner during request"; (ui-ux-pro-max and checklist advise `inputmode`/type number: overridden here by the engineer's decision 1 and #467 R1-S7).
- refactoring-ui.md#2. Spacing and sizing: "Spacing between groups must exceed spacing within groups."
- visual-criteria.md#5 Alignment: "Is any element off by a few pixels, or is text not optically aligned with icons and controls?" #6 Density: "Do empty, loading and error states keep the layout steady, with no jumps?"

### Shot list

Desktop 1280x800, en, student account, folder `frontend/screenshots/ui-item-numeric-answer/`. Phone widths and ru are not shot (Playwright phone assertions and the live check).
Full screens (4):
1. `lesson-unanswered.png`: item with 3 questions (km/h unit; no unit; negative-answer question), "Send". Reason: the main screen, View now a form.
2. `lesson-check-error.png`: one field valid, one blank, one "abc"; Send by keyboard; messages, borders, ring on the first bad. Reason: whole-item error state and focus.
3. `lesson-wrong-result.png`: after send: item line, rows mixed (correct; wrong with "Right answer: 60 ± 0.5 km/h"; wrong with no unit and a "Right answer: 4"; and one unanswered "No answer" row, a wrong row with no "Your answer" value and the muted "Right answer" line, so the item has four questions and the stored `null` is seeded through the API), fields prefilled and editable. Reason: result hierarchy under Send, every row shape; also proves the reload look.
4. `lesson-item-changed.png`: note, prefilled fields, no rows. Reason: the one state with a note and no rows.
Crops:
5. `field-states.png` set: idle empty, typed, hover, focus, invalid, invalid focused, disabled (separate crops where one pointer or focus is needed). Reason: new states of the field in a form.
6. `send-busy.png`: held PUT, all fields disabled, "Sending…". Reason: disabled look in this View.
7. `result-correct.png`: all rows right, no right-answer line. Reason: row look without the muted line.
8. `unit-errors-400.png`: the client check marks one field `INVALID_FORMAT` ("abc") and another `TOO_LONG` (33 digits), the same `errors` path as a 400 (the real 400 is proven by R5-S8 in Playwright); the crop is padded by 8px so the focus ring is whole. Reason: the two message texts under a filled field.
9. `teacher-results.png`: rows on the teacher's page. Reason: the rows stand with no View above.
Before: `before/lesson-unanswered.png` from `main` (no Send, no form; look changes).
