# Design

## Context

See proposal.md for the decisions D1 to D16. On `main` the reorder entry (`frontend/src/items/reorder/entry.tsx`) has a `View` with local state (per entry the placed slots) that ignores `answer`, `onAnswer`, `disabled` and `errors`, and no `AnswerResult` or `check`. The frame (`ui/AnswerFrame.tsx`) already runs `check`, focuses the first `[aria-invalid="true"]`, maps a 400 to `answer` or `answer[i]`, and draws no `AnswerResult` for a changed item; `ui/ResultRows` and `ui/UnitMessages` are shared (PR #845). The backend contract is built (item-reorder R4).

## Goals / Non-Goals

- Goals: a student orders every entry, presses the existing "Send" and reads the result per entry; after a reload the order and the result are there; incomplete entries are caught before the request.
- Non-goals: see proposal.md "Out of scope".

## Decisions

1. **Value (D8).** `string[][]`, one list of placed texts per shown entry. No `answerBody`. The content the View, `check` and the rows index is the list of usable entries (the server never sends an entry with fewer than 2 units).
2. **Controlled View (D9).** With `onAnswer` the line of entry `i` comes from `answer[i]`. Slots are View state: kept while their texts equal `answer[i]`, so the echo of the View's own report never moves a unit; otherwise each text takes the lowest free slot with that text and unmatched texts are dropped. The fitted value is reported on mount, on a change of the entry count and when an entry's units change, only when `answer` does not already fit (the dropdown View's `fitsAlready`, `latest` ref and last-press guard are the model). Without `onAnswer` the local state of R3 is unchanged (picks dropped when the units change).
3. **Check (D10).** `check(value, content)` returns `{i: ["REQUIRED"]}` for every entry whose value does not equal its units as a multiset; nothing otherwise; never throws. `REQUIRED` is the View's key for "incomplete" and is never shown through `fieldErrors`.
4. **Mark (D1).** In the controlled View the answer box of each entry is `role="group"`, `tabindex="-1"`, named by `items.reorder.view.answerName`. A marked box adds `aria-invalid="true"`, `aria-describedby` and the `--border-width-strong` `--color-danger-text` border with the padding reduced by one border width, so the minimum height holds. The local View (previews, lesson preview page) is unchanged, so R3-S1 still holds. It is one render block for any bank state.
5. **Messages (D2, D3, D7).** `UnitMessages` (block form) stands inside the exercise, below the box and the hint, `--space-adjacent` from them in total, then the bank at the exercise's `--space-group`. `REQUIRED` gives "Place all the parts."; `INVALID_FORMAT`, `INVALID_TYPE` and a code with no `fieldErrors` key give the not-valid text; other codes the `fieldErrors.<code>` text. The View records the entries whose line changed since the `errors` identity last changed and hides their mark and message; the record is reset during render, never in an effect, since the frame's focus effect reads the attribute in the commit that applies the errors.
6. **No layout read of its own (D12).** The frame reads the layout before its focus and scrolls the marked box into view (#835, on `main` since PR #857), so the View has no effect for it. The marked box has a `scroll-margin-block`, so the frame's `scrollIntoView` leaves room for the focus ring (R5-S9).
7. **Disabled.** `disabled` disables every unit button and "Start again" natively. `.unit:disabled` gets `--opacity-disabled` and `cursor: not-allowed`, and the hover rule excludes it (`:not(:disabled)`), or a hovered disabled unit would still react.
8. **Scroll (D6).** The press records whether it came from a pointer (`event.detail > 0`); the focus call then passes `{ preventScroll: true }`, as `items/sort` does. It holds in the local and the controlled View.
9. **Rows.** `AnswerResult` renders `ResultRows label={result.perExercise} layout="stacked"` with a `ResultRow` per entry: `label` "Exercise n" (the existing `items.reorder.view.exercise`), also for one entry (D5); `sent` "Your answer: ..." through `withSlot`; `rightAnswer` for a wrong mark only, a `<p>` with "Right answer: ..." over `acceptedAnswers[i]`. It returns `null` unless `marks` (`isMarkList`), `acceptedAnswers` (`isAcceptedList`) and `answer` (an array) line up with the entry count. An `answer` element that is not a list of strings, or is empty, gives a row with no `sent`, as `ResultRow` documents for a missing value.
10. **Joining (D4).** Words are joined by one space; letters with no separator, as the View's line reads (R3-S10), not by the editor's `joinUnits` rule for letters. Sentences are block-displayed `span`s, one per sentence, under the prefix, with a real space between the spans (as the View's line has between units), so the row's text never runs two sentences together: phrasing content, since `sent` sits in a `<p>`. Each text goes through `PlainText` with the content `lang` (none for `''`). No CSS of the shared rows is copied or changed; the entry's CSS only lays out the sentence spans.
11. **Not changed (D12).** `AnswerFrame`, `registry.ts`, `ResultRows`, `UnitMessages`.

## Risks / Trade-offs

- **R-a (equal units).** Deriving slots from texts alone would swap two equal units after a take-back; R5-S7 proves it does not.
- **R-b (controlled focus).** The focus target is consumed on the next commit; the R3-S3 to R3-S8 behaviour must also hold with a parent that stores the value; R5-S10 proves it.
- **R-c (ARIA).** `aria-invalid` on `role="group"` is deprecated in ARIA 1.2; the message is read through `aria-describedby`, and the state is never colour alone; LC7.
- **R-d (the bank moves).** Removing a message moves the bank up one line under the finger; a fast second tap can hit another unit. Accepted, as matching; LC2.
- **R-e (indexes).** A corrupt content with an unusable entry would shift the indexes of `check`, `answer` and rows; the server never sends one.
- **R-f (scroll).** With `preventScroll` the target can be above the window on a phone; a later key press scrolls to it. In a browser with scroll anchoring a layout change above the window can itself move `scrollY`; R3-S17's fixture must not depend on it.
- **R-g (size).** A very large item gets 413 (D16); the frame shows its "too large" banner.

## Migration Plan

Frontend only: no migration, no data change. Rollback is a revert.

## Tests

Existing tests that change (D15), each edit a run decision named in the slice report and checked by a fresh test-diff `reviewer`; no assertion is weakened beyond what the MODIFIED text changes:
- `frontend/src/items/reorder/entry.test.tsx` R1-S1: `AnswerResult` and `check` are functions; the `answerBody` assertion stays.
- the same file, R3-S14 "Without `onAnswer` the controlled props are ignored": `onAnswer` is no longer passed (and its not-called assertion goes with it); the rest stays.
- `frontend/src/items/reorder/StudentPage.test.tsx` R4-S5: "no Send button" becomes one "Send" per reorder item.
- `frontend/e2e/itemReorder.spec.ts` R4-S5: the same.

New component tests go next to the entry; new real-backend tests in `frontend/e2e/itemReorderAnswer.spec.ts`. The other tests of the file `itemReorder.spec.ts` that run on the student page are run unchanged first. The files that must not change: `ui/AnswerFrame.tsx`, `items/registry.ts`, `ui/ResultRows*`, `ui/UnitMessages*`, the other types' code and tests, `openspec/specs/web-student-content/spec.md`, `.agents/design/`. Every scenario has one test with `[<scenario ID>]` at the start of its title.

## UI design

### Screens touched

- The student lesson page `/student/courses/<courseId>/lessons/<lessonId>`: the reorder item becomes an answer form (View, per-entry messages, banner, "Send", item result line, rows, changed-item note).
- The teacher's results page: the rows appear through `AnswerResultItem`; no page change.
- Unchanged: editor, preview box, lesson preview page (local View, no Send).

### Layout (desktop and 360 px)

One reading column, unchanged page. Order inside the item: title, instruction line, exercises (`--space-section` apart; each: caption if several, answer box, hint, message, bank, "Start again"), then banner, "Send" (`--space-block` above; natural width from 64rem, full width below), result block (`--space-block` above). 360 is the same column.

```
Select the words in the correct order. ...
Exercise 1
[ I  like  green            ]   <- marked: 2px danger border
Say what Anna likes
(!) Place all the parts.
[apples]
Start again
Exercise 2
[ She reads books           ]
                              (empty bank row)
Start again
[ Send ]
(x) Not correct
(x)  Exercise 1
     Your answer: I green like apples
     Right answer: I like green apples
(ok) Exercise 2
     Your answer: She reads books
```

### States per screen (empty, error, loading, disabled, success)

- Empty (unanswered): empty boxes with "Your answer appears here.", full banks, "Start again" disabled, "Send" enabled, no result. A content with no usable entry: the muted empty line and "Send".
- Error: marked boxes and messages (client check or 400 at `answer[i]`), no banner; the frame banners for `answer`, 404, 409, 413 and other failures.
- Loading (busy): units and "Start again" disabled, "Sending…", the old result block `aria-busy`. Held: the same without the busy label.
- Disabled: as above; `--opacity-disabled`, `cursor: not-allowed`, no hover change.
- Success: item result line and rows; lines stay editable; a changed item: the note and the line, no rows.

### Copy (i18n keys and text)

Neutral tone, sentence case, ru formal; a draft the engineer has not read.

| key (`items.reorder.`) | en | ru |
|---|---|---|
| `unitErrors.REQUIRED` | Place all the parts. | Расставьте все части. |
| `unitErrors.invalid` | This order is not valid. Reload the lesson and place the parts in order again. | Этот порядок недопустим. Загрузите урок заново и снова расставьте части по порядку. |
| `result.perExercise` | Result per exercise | Результат по упражнениям |
| `result.yourAnswer` | Your answer: {{answer}} | Ваш ответ: {{answer}} |
| `result.rightAnswer` | Right answer: {{answer}} | Правильный ответ: {{answer}} |

Reused: `items.reorder.view.*`, `studentLesson.*`, `fieldErrors.*`.

### A11y (focus order, keyboard, aria-*)

Tab order per entry: line units, bank units, "Start again"; then "Send". The marked box (`tabindex="-1"`) is not a Tab stop; rows, messages and live regions are none. No key handler; Enter and Space are the button's; Enter on a unit never submits. A marked box: `aria-invalid="true"`, `aria-describedby`, no `role="alert"` on the message. Focus after a failed Send goes to the first marked box, after a request back to "Send". Icons are `aria-hidden` with the hidden result word; the rows list is named "Result per exercise"; unit texts and answers carry the content `lang`.

### Components and tokens (reused or new)

Reused: `ResultRows`, `ResultRow`, `UnitMessages`, `PlainText`, `Button`, `LiveStatus`, `ResultLine`, `StatusMessage`, the icons `alert`, `right`, `wrong`, `info`; `items/resultUnits` (`isMarkList`, `isAcceptedList`, `SLOT`, `withSlot`). New components: none. New tokens: none (`--border-width-strong`, `--color-danger-text`, `--opacity-disabled`, `--space-adjacent`, `--space-inline`, `--space-group`, `--space-block`, `--space-section`, `--text-small`, `--text-base`, `--color-text-muted`, `--color-success-text`, `--icon-size`, `--icon-size-small` all exist).

### Visual plan per screen and state

Hierarchy: primary the exercises (line and bank); secondary "Send" and the item result line; tertiary hint, instruction, messages, rows. Density: the twins' reading density, no new cards or dividers.

1. Unanswered: empty boxes, full banks, "Start again" disabled, "Send" enabled; no result.
2. Partly placed: units in the line, the rest in the bank; letters as tiles, joined. No other change from today.
3. Check failed or 400: each incomplete or named entry's box has the strong danger border (text does not move, box height unchanged); below box and hint, `--space-adjacent`, the alert icon and message in `--text-small` danger text; focus ring around the first marked box; units keep their look; no banner; "Send" idle.
4. 400 with an empty bank: as 3; the bank keeps its one-row height.
5. Busy: all units and "Start again" dimmed, no hover border; "Sending…" at kept width; old result block `aria-busy`, not dimmed. Held: the same without busy label.
6. Result correct: item line "Correct"; rows: `right` icon, "Exercise n" (600, also with one entry), "Your answer: ..."; no right answer.
7. Result wrong: "Not correct"; wrong rows `wrong` icon and, muted, "Right answer: ..."; rows `--space-group` apart, lines in a row tight; words one line, letters joined as in the View, sentences one per line with no numbers; wraps anywhere, never clamped.
8. After a reload: line holds the stored order, bank the rest (empty after a full answer), "Start again" enabled, result as stored, nothing announced.
9. Changed item: neutral note above the item line, no rows; line holds what still fits.
10. 360: one column; units, messages and rows wrap, no horizontal scroll; "Send" full width; focused box clear of the tab bar.

Teacher results page: the same rows through `AnswerResultItem`; no hint, no units list; `lang` `''` gives no `lang` attribute.

### Live-check items

Route `/student/courses/<c>/lessons/<l>`, Student, real backend, a course with three reorder items (words with 2 entries, one with a hint; sentences with long sentences; letters), `en` unless noted.
- LC1. 360, en and ru: unanswered, partly placed, "Send" full width, no horizontal scroll. Not a shot: phone width.
- LC2. 360 and 320: Send with incomplete entries: focus on the first box, not under the tab bar, message visible below it; first tap after it, the bank moving up one line. Not a shot: phone.
- LC3. iPhone Safari and Android Chrome: tap bank units, line units and "Start again", page scrolled so the target is in view and out of view: no jump. Not a shot: real devices.
- LC4. 360, ru: wrong result in all three modes, rows wrap whole. Not a shot: locale and width.
- LC5. 25 entries or 25 long sentences at 360 and 1280: wrapping, no overflow. Not a shot: extreme content.
- LC6. Keyboard: Tab order, Enter and Space place and take back, a failed Send then Tab from the box, focus back on "Send" after a send. Not a shot: behaviour.
- LC7. VoiceOver and NVDA: the marked box reads name, message and (if announced) invalid; one status per press; result word once; a reload speaks nothing. Not a shot: reader.
- LC8. Two sessions: the teacher adds or removes a word, or changes the mode, after the student loaded: 400 message or "Reload" banner; reopening shows the note, the kept units, no rows. Not a shot: two sessions.
- LC9. Held frame (answers read failing), en and ru: units, "Start again", "Send" disabled. Not a shot: stubbed failure.
- LC10. Windows high contrast, 200% zoom, reduced motion: marked box and disabled units still distinct. Not a shot: OS mode.
- LC11. Teacher's results page `/teacher/courses/<c>/students/<s>/lessons/<l>`, Teacher, en and ru, 1280 and 360: rows of the three modes. Not a shot: width and locale.
- LC12. Lesson preview page `/teacher/courses/<c>/lessons/<l>/preview` and the editor preview, Teacher: unchanged look. Not a shot: unchanged.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.
- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word."; "One accent ... never for status".
- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`."
- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ('Sending…'), `aria-busy="true"`, and its minimum width is kept"; "Hover is applied only under `@media (hover: hover)`".
- `design-code.md#Space and shape`: "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute"; "Buttons never touch fields, cards or each other"; "Parents lay children out with `gap`"; "a card is not wrapped around everything".
- `design-code.md#Components/Fields`: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them".
- `design-code.md#Components/Lesson and homework (student)`: "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)."
- `design-code.md#Buttons, icons and tooltips/Icons`: "`right`, `wrong`, `clock` are answer results"; "Never emoji (C16)".
- `design-code.md#Accessibility`: "a field error keeps the focus on that field (web-client R17)"; "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language."; "Error banners `role="alert"`, success and neutral `role="status"`."
- `design-code.md#Type`: "Never below `--text-small`"; hierarchy from "size, weight and colour".
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; Russian is absorbed by wrapping, "not by truncating".
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; ru formal «вы», single «…», no «пожалуйста», always ё.
- `project-rules.md#Base rules`: tokens only; pages set no `className`. C3 reuse a token first; C7 "Never add key handlers to a `<button>`"; C10 "A message says what happened and how to fix it."; C16 inline SVG only; C18 24px floor and `--control-height`.
- `checklist.md#Forms`: "Submit button stays enabled until request starts"; "Errors inline next to fields". `#Content Handling`: long content with `overflow-wrap: anywhere`.
- `accessibility-wcag22.md#Error states`: "Focus moves to the field as the specs say (C12), and the field reads its description; a `role="alert"` on the message as well would announce it twice."
- `accessibility.md#Focus not obscured (2.4.11)`: a focused element "must not be entirely hidden" by sticky bars.
- `accessibility-patterns.md#Live regions and notifications`: "Clear the container before writing to ensure the same message triggers a new announcement."
- `refactoring-ui.md#2. Spacing and sizing`: "Spacing between groups must exceed spacing within groups".
- `refactoring-ui-patterns.md#Text wrapping and truncation`: "Don't truncate: body text, important information, search results, error messages."
- `frontend-design-principles.md#Design principles`: numbered markers only "if the content actually is a sequence".
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow"; "Say what went wrong and how to fix it".
- `critique-rubric.md#Nielsen's 10 heuristics` 5, 9: "work kept when something fails"; "the error shown next to its source".
- `visual-criteria.md#7. Generic AI defaults to avoid`: "no label above content that adds nothing". `#6. Density`: states "keep the layout steady, with no jumps".

### Shot list

Desktop 1280x800, `scale: css`, en, Student, `/student/courses/<c>/lessons/<l>`, into `frontend/screenshots/ui-item-reorder-answer/`. Full screens (4):
1. `lesson-unanswered.png`: two entries, one partly placed (states 1, 2).
2. `lesson-check-error.png`: "Send" by keyboard (Tab, Space) with an incomplete entry that has a hint: border, hint, message, ring (state 3).
3. `lesson-wrong-result.png`: words, one entry wrong and one correct (states 6, 7).
4. `lesson-sentences-wrong.png`: long sentences in the rows, one per line (the one layout that differs).
Crops (states of the changed components):
5. `send-busy.png`: `PUT` held, dimmed units (state 5).
6. `error-400-bank-empty.png`: stubbed 400 at `answer[0]` with all units placed (state 4).
7. `result-letters-one-entry.png`: one entry with a correct result ("Correct", state 6), labelled "Exercise 1", letters joined.
8. `result-changed.png`: note, no rows, kept line (state 9).
9. `teacher-results.png` (Teacher, results page): rows with `lang` `''`.
Before crop: `before/lesson-unanswered.png` from `main` (no "Send"). ru, 360 and the held frame are live check and Playwright.
