# Design

## Context

See proposal.md for the decisions (D1 to D10, decided by the main agent on the engineer's delegation). On `main` the answer frame (`frontend/src/ui/AnswerFrame.tsx`, web-student-content R4 and R5) sends and shows the answer of every registry entry that has an `AnswerResult`; gap fill is its only user. The dropdown entry (`frontend/src/items/dropdown/entry.tsx`) has a `View` with local state over strings, no `AnswerResult`, no `answerBody`, and `ui/InlineSelect` has no `disabled`, `invalid` or `describedBy`. The backend contract is built and archived (item-dropdown R3; answers R2, R8, R9): `PUT .../items/<itemId>/answer` with `{answer: [int|null]}` (the 0-based option index of each gap, `null` for unanswered, accepted and checked wrong); a wrong length is 400 at `answer` (TOO_SHORT, TOO_LONG); an out-of-range index is 400 at `answer[i]` INVALID_FORMAT and a non-integer INVALID_TYPE; the result is only `correct` or `wrong`; the answers read has `answer`, `marks` (one `correct` or `wrong` per gap) and `acceptedAnswers` (`[[text of the correct option]]` for every gap), taken from the snapshot at the send, and `itemChanged`.

## Goals / Non-Goals

- Goals: a student picks one option per gap, presses the existing "Send", and reads the result per gap; after a reload the stored choices and the result are there; a gap left on "Choose" is caught before the request.
- Non-goals: see proposal.md "Out of scope". No backend, API or token change.

## Decisions

1. **The answer value is `(number | null)[]`.** The index is the option's position in the stored order (the `View` never shuffles, ui-item-dropdown D10). The entry has no `answerBody`: the default body `{answer: value}` carries the indexes. The `View` converts at the edge: the native select's value is the index as a string, "" for "Choose".
2. **The controlled `View`.** With `onAnswer` it shows `answer` fitted to the current gap count (extras dropped, missing as `null`, an index with no option or not an integer as "Choose"), keeps no value of its own and reports the fitted array through `onAnswer` on mount and when the gap count changes, so a send with nothing picked has `null` for each gap (as gap fill reports `""`). Without `onAnswer` it keeps its own state exactly as R3 says (the previews, the lesson preview page). `disabled` disables every select; `errors` (codes by gap index) marks the gaps.
3. **The client check.** The entry gets `check(value, content)`: it returns `{i: ["REQUIRED"]}` for every gap `i` whose value is `null` (or not an index of an option), else nothing. `AnswerFrame.submit` calls the entry's optional `check` after its busy guard and before the request; with errors it sets the unit errors (the path a 400 at units takes), marks the unit focus as a 400 does, and sends nothing; the busy state is never entered, so "Send" keeps its label. The registry type gets one optional field `check?(value: A, content: C): Readonly<Record<number, readonly string[]>> | undefined`. Entries without it take the old path. A hook of this shape is what #532 to #539 reuse (proposal D2).
4. **Messages.** The `View` maps the codes to texts under the paragraph, in the twin's `.messages` block: `REQUIRED` gives "Gap n: choose an option."; `INVALID_FORMAT` and `INVALID_TYPE` give the tailored "not valid, reload" text (D6); other codes give "Gap n: " and the text of `fieldErrors.<code>`, and a code with no `fieldErrors` key reads as the tailored not-valid text (never the raw key). A message has the alert icon, no `role="alert"`; the select has `aria-invalid="true"` and `aria-describedby`. D5: the `View` keeps a set of gap indexes whose choice changed since `errors` last changed and drops the mark and message of those gaps (View-local; the frame is unchanged). The `View` resets that set whenever it receives a new `errors` value (a new object identity, not different content), derived during render from the `errors` identity (the way the frame compares `stored !== seenStored`), never in an effect: the frame's layout effect reads `[aria-invalid="true"]` in the commit that applies the new errors, and a reset in an effect would leave the re-emptied gap hidden there and show the generic banner (R5-S4). So a gap emptied again after its mark was hidden is marked again at the next send, also when `check` or a 400 repeats the same codes. The frame clears the errors at the next send as before.
5. **The result.** `AnswerResult` renders an `<ol aria-label>` of one row per gap from `content`, `answer`, `marks`, `acceptedAnswers` and `lang`, copying `GapFillAnswerResult`; it returns `null` unless `marks`, `acceptedAnswers` and `answer` are arrays of the current gap count with valid elements (R6-S4). The sent text is `options[answer[i]]` of the current content (D7). "Right answer: <text>" is shown for a gap whose mark is `wrong`, from `acceptedAnswers[i][0]` in a span with the content `lang` (no `lang` attribute when `lang` is `''`, R6-S8).
6. **`InlineSelect`.** Gains `disabled` (native, `--opacity-disabled`, `cursor: not-allowed`, the chevron dimmed with it as `Field.module.css` does for `.select:disabled + .arrow`), `invalid` (`--border-width-strong` `--color-danger-text` border, the padding reduced by one border width so the text and the chevron do not move) and `describedBy`. The hover border (`--color-text-muted`) applies only to an enabled, unmarked select (`:hover:not(:disabled):not(.invalid)`, as the twin's input does): a marked select keeps its `--color-danger-text` border under hover and a disabled one does not react. Its width rules (ui-item-dropdown D5, D23, D26) are unchanged.
7. **Copied CSS (D9).** `.messages`, `.result`, `.row`, `.rightAnswer` and the visually hidden rule go into `frontend/src/items/dropdown/entry.module.css` with the token values of `frontend/src/items/gapFill/entry.module.css`.
8. **Parallel work.** PR #818 (ui-item-word-box, open) touches `frontend/src/items/registry.ts` and the `en` and `ru` json files; the overlap is textual (another entry and other keys), with no spec overlap (it modifies web-content-items R2, R7, R12, R13 and its own capability). Whoever merges second resolves the textual conflict.

## Risks / Trade-offs

- **R-a (D7 edge case).** A stored index that is still in range can point at a different option after the teacher rewords or reorders the options; with `itemChanged` true the `View` then shows the option now at that index, and the row shows that text, though the marks and the right answer come from the snapshot. The backend sends no old option texts and `AnswerResultProps` has no `itemChanged`, so only the note above the result warns. It is rare and not misleading about the result (the mark is the snapshot's). To be reported in the PR; the undo is in proposal D7.
- **R-b (focus on a disabled select).** A native select that has focus when it becomes disabled loses it. Enter in a select does not submit, so a send normally starts from "Send" (or a mouse click on it, which Safari does not focus); the frame restores focus to the control that had it only once that control is enabled (`busy` and `restore` change in one batch), else to "Send". R5-S5 proves the select case with a submit dispatched in code, and live check L6 the keyboard.
- **R-c (25 messages).** 25 empty gaps give 25 message lines (the twin shows 25 at a 400 too). Rare; R5-S8 proves they wrap at 360.
- **R-d (#818).** The textual overlap of decision 8.
- **R-e (native pickers).** iOS and Android open an OS picker and a long picked option is ellipsised in the closed select; the desktop shots cannot show it (live check L7).

## Migration Plan

None: no migration, no data change.

## Tests

The existing test files this change may edit, each only as a run decision checked by a fresh test-diff `reviewer` in the code phase, never a weaker THEN: `frontend/src/items/dropdown/entry.test.tsx` (the R1-S1 lines that assert no `AnswerResult` and no `answerBody` become "has an `AnswerResult` and a `check`, no `answerBody`"; new cases for the `View` and `AnswerResult` may go here or in new files `ControlledView.test.tsx` and `AnswerResult.test.tsx` next to it), `frontend/src/items/dropdown/StudentPage.test.tsx` (the R4-S6 test is rewritten to the new scenario: the form and "Send"), `frontend/src/items/dropdown/Preview.test.tsx` (only if a case reads the old `View`; none expected), `frontend/src/ui/InlineSelect.test.tsx` (new cases for the three props), `frontend/src/pages/StudentLessonPage.test.tsx` (new cases for R4-S18 and the dropdown over the frame; the frame has no test file of its own), `frontend/src/ui/AnswerResultItem.test.tsx` and `frontend/src/pages/StudentResultsPage.test.tsx` (a new case each for R6-S8, only if the existing ones do not cover a dropdown item), and the dropdown e2e spec `frontend/e2e/itemDropdown.spec.ts` or a new `frontend/e2e/itemDropdownAnswer.spec.ts` (new tests titled `[web-item-dropdown/R5-S<n>]` and `[web-item-dropdown/R6-S<n>]`, taking the seeding helpers of `itemDropdown.spec.ts` and `studentLesson.spec.ts`). The files that must not change: the gap-fill tests `frontend/src/items/gapFill/*.test.tsx` and `*.test.ts` (including `ControlledView.test.tsx`, `AnswerResult.test.tsx`, `View.test.tsx`, `entry.test.tsx`), `frontend/e2e/itemGapFill.spec.ts`, and the gap-fill cases of `frontend/e2e/studentLesson.spec.ts` (R4-S3 to R4-S17 and R5 tests there stay as they are; any new dropdown case goes in the other spec). A change to an existing test is a run decision, listed in the slice report and checked by a test-diff `reviewer` in the code phase; no assertion is dropped and no THEN is weakened, and a gap-fill test that fails after the change is a bug in the change, not in the test. Every scenario of the delta has one test, with `[<scenario ID>]` at the start of its title.

## UI design

### Screens touched

- The student lesson page `/student/courses/<courseId>/lessons/<lessonId>`: the dropdown item becomes an answer form (the `View` with its selects, the message block, the banner, "Send", the item result line, the rows and the itemChanged note).
- The teacher's results page (`/courses/<courseId>/students/<studentId>/lessons/<lessonId>`): the dropdown item's rows appear through `AnswerResultItem`; no page code changes.
- Not changed: the editor, the previews, the lesson preview page (local `View`, no Send), the course and lesson lists.

### Layout (desktop and 360 px)

Unchanged page: one reading column (`--reading-width`), `--text-reading` on `--line-height-reading`. Order inside the item: title (h3, if any), the text with its selects, the message block, the banner, the send row, the result block (note, item result, rows). Gaps inside the item `--space-group`, the send row to the result `--space-block`. "Send" is natural width at 1280 and full width below 64rem. The selects keep the width rules of ui-item-dropdown (at least `--answer-width`, at most the line minus the `--space-inline` margins, wrapping with the text).

```
 wide (1280)                                   narrow (360)
+--------------------------------+          +---------------------------+
| The cat [Choose v] here and    |          | The cat [Choose v] here   |
| the [dog v].                   |          | and the [dog v].          |
| (!) Gap 1: choose an option.   |          | (!) Gap 1: choose an      |
| [ Send ]                       |          |     option.               |
| (x) Not correct                |          | [         Send          ] |
| 1 (x) Gap 1  Right answer: is  |          | (x) Not correct           |
| 2 (ok) Gap 2 dog               |          | 1 (x) Gap 1               |
+--------------------------------+          |   Right answer: is        |
                                            +---------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Unanswered: every select shows "Choose", "Send" enabled, no result block. Content with no gap (which the backend does not store) shows what R3 and R4 say, and the frame is as on main.
- Check failed (client): every empty select has the strong danger border, `aria-invalid`, `aria-describedby`; the messages stand under the text in one block (alert icon, `--text-small`, danger text); focus on the first empty select; "Send" idle and enabled; no banner, no request.
- 400 at gaps: the same markup with the 400's messages; focus on the first marked select; the picks stay. 400 at `answer`: the frame's danger banner with "Reload", no select marked.
- Busy: every select natively disabled, `--opacity-disabled`, `cursor: not-allowed`, the chevron dimmed; "Send" disabled, "Sending…" at its kept width; the old result block `aria-busy` and not dimmed.
- Held (answers read failed): selects and "Send" natively disabled, no busy label.
- Success: the result block under "Send": the note when `itemChanged`, the item result line (icon and word), the `<ol>` of rows; the selects stay editable and hold the stored choices; rows, marks and line do not change until the next send is read back.
- Re-read failed, the other banners and the not-available state: as web-student-content R4-S9, R4-S12, R4-S13 say.

### Copy (i18n keys and text)

New keys under `items.dropdown` (neutral tone, sentence case; Russian is a draft the engineer has not read): `unitErrors.REQUIRED` "Gap {{number}}: choose an option." / «Пропуск {{number}}: выберите вариант.»; `unitErrors.invalid` (for INVALID_FORMAT and INVALID_TYPE) "Gap {{number}}: this option is not valid. Reload the lesson and choose again." / «Пропуск {{number}}: этот вариант недопустим. Загрузите урок заново и выберите снова.»; `unitErrors.other` "Gap {{number}}: {{message}}" / «Пропуск {{number}}: {{message}}»; `result.perGap` "Result per gap" / «Результат по пропускам»; `result.rightAnswer` "Right answer: {{answer}}" / «Правильный ответ: {{answer}}». Reused by reference: `items.gapFill.gapLabel` ("Gap n"), `items.dropdown.choose`, `studentLesson.*` (send, sending, results, the banners, `itemChanged` "The teacher changed this item after your answer.") and `fieldErrors.*`.

### A11y (focus order, keyboard, aria-*)

- Tab order: the selects in the order of the text, then "Send"; messages, rows and live region are no tab stops. Arrows, Home, End and typing change a select natively; Enter in a select does not submit (only "Send" does; in the answer mode the `View` renders a hidden, disabled default submit button that blocks implicit submission, proposal D12, and no key handler); Escape and Enter do nothing of the page's.
- A marked select has `aria-invalid="true"` and `aria-describedby` naming its message; the messages have no `role="alert"` (the select reads its description once on focus). Focus goes to the first marked select by the frame's unit focus; after a request it returns to the control that had it, else "Send".
- Rows: the mark icon `aria-hidden` with the hidden word; the visible word is the item result line, announced by the item's live region (cleared and then written, so an identical result is announced again). The sent option and the right answer carry the content `lang`.

### Components and tokens (reused or new)

Reused: `InlineSelect`, `FieldError`-style message rows, `ResultLine`, `StatusMessage` (the note), `Button`, the icons `alert`, `right`, `wrong`, `info`. Changed: `InlineSelect` (three props). New components: none. New tokens: none (every value exists in `tokens.css`: `--border-width-strong`, `--color-danger-text`, `--opacity-disabled`, `--icon-size-small`, `--space-adjacent`, `--space-group`, `--space-block`, `--text-small`, `--text-base`).

### Visual plan per screen and state

Hierarchy in every state: primary is the sentence with its selects, secondary "Send" and the item result line, tertiary the muted rows and messages. Density is the reading density of the twin: no cards, no dividers.
1. Unanswered (en, ru): `<p>` in `--text-reading`, each select "Choose" (`--color-text`, `--color-surface`, `--color-control-border`, `--radius`, `--control-height`, the chevron `--icon-size` muted at `--border-width` plus `--space-group` from the end), `--space-inline` side margins; primary "Send" under the text.
2. Partly chosen, Send pressed: every empty select has the `--border-width-strong` danger border (padding minus one border width, the chevron does not move), `aria-invalid`, `aria-describedby`; under the text a messages column (`--space-adjacent` gap and above): the alert icon at `--icon-size-small` and "Gap 2: choose an option." in `--text-small` danger text; the focus ring on the first empty select; no banner.
3. 400 at several `answer[i]`: as 2 with the 400's messages.
4. Busy: selects disabled at `--opacity-disabled`, the chevron dimmed, "Sending…" at its reserved width, the old result block `aria-busy` and not dimmed; focus returns to the select that had it, else "Send".
5. Result correct: below "Send" (`--space-block` above) the item line "Correct" (`right` at `--icon-size`, `--color-success-text`, `--text-base`, 600); the `<ol>` has a row per gap: `right` at `--icon-size-small`, the hidden word, "Gap n" in 600 and the option sent; no right-answer line; selects editable.
6. Result wrong: the item line "Not correct" (`wrong`, `--color-danger-text`); wrong rows with the `wrong` icon and, under each, "Right answer: <text>" muted at `--text-base`, `overflow-wrap: anywhere`, the text in a `lang` span; the student changes selects (nothing in the result changes) and presses "Send" again.
7. After a reload: the selects hold the stored indexes (an index with no option, or null, shows "Choose"); the result block as stored; no "unsaved" marker.
8. itemChanged: the neutral note (`info`, `role="status"`) above the item line; unchosen gaps as in 7; rows from the old marks when they line up, else the item line alone.
9. Long options and many gaps at 360: selects wrap with the text, at most the line; messages and rows wrap (`overflow-wrap: anywhere`), never clipped; "Send" full width; the focused select not under the tab bar.
10. Arrow and spacing: the chevron inset like text, `--space-inline` between a select and the words, "Send" never touches the text or a message.
New tokens: none. Left out: the course and lesson lists, the editor.

### Live-check items

Route `/student/courses/<c>/lessons/<l>` as Student A for L1 to L12 (L8 also needs the Teacher in a second session on the editor `/courses/<c>/...`, L13 has its own route). All with "Student A" assigned to a course holding a dropdown item of 3 gaps (one option 100 letters long) and a second item of 25 gaps, the real backend, `en` and `ru` unless noted.
- L1. Lesson page at 360, en and ru: unanswered item, "Send" full width, selects wrap with the text, no horizontal scroll (phone, not shot).
- L2. Lesson page at 360: Send with two empty gaps: messages under the text, focus on the first empty select, not hidden by the tab bar, the chevron still inset (phone, focus).
- L3. 25 gaps and a 500-letter word at 360: selects wrap, 25 messages wrap, no overflow (extreme content).
- L4. A wrong answer at 360 in ru: the rows and «Правильный ответ: ...» wrap whole, the 100-letter option sent is shown whole in its row (locale, phone).
- L5. 1280 ru: «Отправка…» keeps the button width, the messages wrap (locale).
- L6. Keyboard: Tab order, arrows change a select without sending, Enter on a select does not submit, Space and Alt+Down open the native list, Escape closes it, the focus ring is visible on a marked select, focus returns after a send (keyboard).
- L7. Native pickers: iOS Safari and Android Chrome open the OS picker; the long option is ellipsised in the closed select; WebKit logs the 2 known CSP errors (web-client R8-S1 ignores them) (real devices).
- L8. Two sessions: a teacher removes an option or a gap after the student loaded the page, the student sends: the message at the gap or the "Reload" banner; reopening shows the note, the unchosen gaps and the old marks.
- L9. Screen reader (VoiceOver or NVDA): focus on a marked select reads "Gap n" and the message; the result word is announced once per send, also for an identical second result.
- L10. Windows high contrast and 200% zoom: the select border, the disabled select and the chevron are visible.
- L11. Reduced motion: the border and state changes stay visible.
- L12. Held frame: with the answers read failing, every select and "Send" are natively disabled with no busy label and the dimmed chevron; a 400 at `answer` shows the banner with "Reload" and no marked select (en and ru).
- L13. Teacher's results page `/courses/<c>/students/<s>/lessons/<l>` as Teacher, en and ru, a wrong answer: the rows and "Right answer" lines read as on the student page, at 1280 and 360.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins. Quotes are from the files named.
- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word."; "One accent ... never for status".
- `design-code.md#Components/Fields`: "Select: native `<select>` with `appearance: none` and an inset chevron icon (`--icon-size`, muted, `--space-group` from the right, `padding-right` for it) so the arrow sits as far in as the text (#86) ... An inline select inside a question uses `--text-reading`."
- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."; "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute"; "Loading ... the button is disabled, its label becomes the progressive form ('Sending…'), `aria-busy="true"`, and its minimum width is kept".
- `design-code.md#Space and shape`: "Buttons never touch fields, cards or each other ... Native parts such as the select arrow are inset like text, by `--space-group`."; "Parents lay children out with `gap`"; "A box is a surface fill plus a divider; a card is not wrapped around everything."
- `design-code.md#Components/Lesson and homework (student)`: "inline answers are an inline select or a short input (`--answer-width`)"; "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)." (words per #135: Correct / Not correct / Waiting for the teacher).
- `design-code.md#Buttons, icons and tooltips/Icons`: "`right`, `wrong`, `clock` are answer results"; `alert`, `info` banner icons; "Never emoji (C16)". One primary per group.
- `design-code.md#Accessibility`: "a field error keeps the focus on that field (web-client R17)"; after a request focus returns to the control that had it, else the submit button; "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language."; "Error banners `role="alert"`, success and neutral `role="status"`."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; Russian: formal «вы», «…» single ellipsis, busy label is a noun («Отправка…»), no «пожалуйста», always ё, U+00A0 between a number and its unit, "text wraps and is never truncated".
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping".
- `project-rules.md`: base rules ("Buttons never touch fields, cards or each other. Native parts such as the select arrow are inset like text."; tokens only; pages set no `className`); C3 (reuse a token first), C7 (native elements, no key handler on a button), C10 (a message says what happened and how to fix it), C12 (focus on error follows web-client R14-S12/R17-S3), C16 (no icon set, inline SVG), C18 (24 px floor, `--control-height`).
- `checklist.md#Forms`: "Submit button stays enabled until request starts"; "Errors inline next to fields"; "Native `<select>`: explicit `background-color` and `color` from `--color-` tokens"; `#Content Handling`: "Text containers handle long content ... `overflow-wrap: anywhere`".
- `accessibility-wcag22.md#Error states`: "Focus moves to the field as the specs say (C12), and the field reads its description; a `role="alert"` on the message as well would announce it twice."; `accessibility.md#Color contrast`: "Don't rely on color alone ... Color + text, wired to the field"; target size 24 px (2.5.8); focus not obscured by the tab bar (2.4.11).
- `accessibility-patterns.md#Live regions and notifications`: "Clear the container before writing to ensure the same message triggers a new announcement."
- `critique-rubric.md#Nielsen's 10 heuristics` 5 and 9: "work kept when something fails (no wiped form)"; "the error shown next to its source ... the user's input kept".
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow"; "Say what went wrong and how to fix it".
- Twin decisions to follow (`openspec/specs/web-student-content/spec.md`): R4-S8 and R5-S6 (the result belongs to the stored answer until the new send is read back), R5-S2 (a row per gap, icon `aria-hidden`, hidden word, one visible result word per item), R4-S10 (messages under the text, no `role="alert"`, focus on the first invalid control), R4-S11 and R4-S16 (a code at `answer` is the "Reload" banner).

### Shot list

Desktop 1280x800, en, route `/student/courses/<c>/lessons/<l>` as Student A, into `frontend/screenshots/ui-item-dropdown-answer/`. Full screens (4):
1. `lesson-unanswered.png`: the dropdown item with three empty selects and "Send" (state 1).
2. `lesson-client-error.png`: "Send" pressed with one gap chosen and two empty: borders, messages, the focus ring on the first empty select (states 2 and 10); "Send" is pressed from the keyboard (Tab, Space), since a script focus after a mouse click draws no ring.
3. `lesson-wrong-result.png`: after a wrong send: the item line, the rows with marks and "Right answer" lines, selects editable (states 5 and 6, mixed marks).
4. `lesson-item-changed.png`: a stored answer with `itemChanged`, the note, one unchosen select, old rows (states 7 and 8).
Element crops (reason: the states of the changed `InlineSelect` and of the result block):
5. `select-states.png`: one sentence row each of idle, hover, focus, invalid, invalid hovered and disabled (the dimmed chevron, the chevron inset and the invalid border not moving the text).
6. `send-busy.png`: the item while the `PUT` is held: disabled selects, "Sending…" (state 4).
7. `result-correct.png`: item line and rows all correct (state 5).
8. `unit-errors-400.png`: the messages of a 400 at two gaps (state 3).
9. `teacher-results.png`: the teacher's results page (`/courses/<c>/students/<s>/lessons/<l>`, Teacher): the dropdown rows with marks and "Right answer" lines after a wrong answer (R6-S8, `lang ''`).
Before crop (the look changes: "Send" and the result are added): `before/lesson-unanswered.png`, today's dropdown item on the student page taken from `main`: selects and no "Send".
More shots are not asked for; ru, 360 and the held frame (L12) are in the live check and the Playwright assertions.
