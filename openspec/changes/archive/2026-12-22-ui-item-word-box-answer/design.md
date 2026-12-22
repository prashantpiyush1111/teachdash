# Design

## Context

See proposal.md for the decisions (1 to 6, W1 to W12). On `main` the answer frame (`ui/AnswerFrame.tsx`, web-student-content R4, R5) makes a form of every entry that has an `AnswerResult`, calls an optional `check`, sets `disabled={busy || held}`, focuses the first `[aria-invalid="true"]` and draws no `AnswerResult` for a changed item. `ui/ResultRows`, `ui/UnitMessages` and `items/resultUnits.ts` (guards, `SLOT`, `withSlot`) are shared. The word-box entry (`items/wordBox/entry.tsx`) keeps its state by slot, ignores `answer`, `onAnswer`, `disabled` and `errors`, and has no `AnswerResult`. Backend (`item-gap-fill-word-box` R3; answers R2, R8, R9): body `{"answer": [string|null, ...]}`, one per gap; `null`, "" and whitespace are accepted and wrong, so is a word not in the box; 400 at `answer` REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG; at `answer[i]` INVALID_TYPE, TOO_LONG (over 100 UTF-16 units), INVALID_FORMAT; the value is stored and returned as sent; `marks` one per gap and `acceptedAnswers` `[[answer]]` per gap for every gap, both from the answered snapshot when `itemChanged` is true.

## Goals / Non-Goals

- Goals: the student fills the gaps, sends, reads the result per gap, and finds the words again after a reload; an empty gap is caught before the request.
- Non-goals: see proposal.md "Out of scope".

## Decisions

1. **Value.** `(string | null)[]`, one per gap, each word exactly as the box holds it. No `answerBody`.
2. **Slots.** A pure function `slotsFor(words, answer, memory)` in a new `items/wordBox/answer.ts`: pass 1 keeps each `memory[gap]` whose `words[slot] === answer[gap]` and is unclaimed; pass 2 gives every other string the first unclaimed equal slot, in gap order; else `null`. A press writes the whole reconciled array to memory and calls `onAnswer(slots.map(word or null))`. After a reload memory is empty. Without `onAnswer` the local state of R3 stays.
3. **Report.** As the dropdown's `fitsAlready`, `latest` ref and `lastPick` guard: the fitted array is reported on mount and on change, only when `answer` does not fit. The effect depends on the box words as well as the gap count, else a word that left the box would stay in the value behind an empty gap.
4. **Check.** `check(value, content)` returns `REQUIRED` for each gap where `slotsFor(words, value, [])` is `null`, else nothing.
5. **Marks.** `errors` reset by identity during render, as dropdown; a set of gaps changed since then drops their marks. Messages in one `UnitMessages` block under the text, above "Start again". A 400 at `answer` and the other failures are the frame's banners.
6. **Focus and scroll.** The focus target is computed at the press from the slots as today. The View reads layout in a child layout effect on `errors`, as matching does, so WebKit on Linux does not drop the scroll of the frame's focus.
7. **Disabled.** `disabled` sets the native attribute on every box word, gap and "Start again".
8. **Result.** `ResultRows layout="line"` with `ResultRow`: label `items.gapFill.gapLabel`, the stored word and the right answer in `lang` spans through `PlainText` (as the box words: plain text, so `**swim**` stays those characters), no `lang` when `lang` is `''`; `isMarkList`, `isAcceptedList` and an answer array of the gap count, else nothing.
9. **CSS.** In `items/wordBox/entry.module.css`: `.gap[aria-invalid='true']` and `.gap:disabled`, `.word:disabled` as today; hover excludes marked and disabled. Tokens only; no row or message CSS.

## Risks / Trade-offs

- `aria-invalid` on a button is deprecated in ARIA 1.2: some screen readers may not say "invalid"; the described message carries it (live check L7).
- The teacher edits the item between load and send. With the gap count unchanged the send is accepted, marked against the current version (`itemChanged` false), and the rows show with no note; a word no longer in the box is wrong. With the gap count changed the 400 at `answer` shows the "Reload" banner and stores nothing. The note and no rows appear only for an edit made after the send.
- PR #847 also edits `en.json` and `ru.json`: a textual merge conflict, resolved by whoever merges second.

## Migration Plan

Frontend only, no migration, no dependency. Rollback is a revert.

## Tests

One test per new scenario, the ID at the start of its title. New: `items/wordBox/ControlledView.test.tsx` (R5-S1 to S3), `Answer.test.tsx` (R5-S4 to S7, R6-S3, S5, S6), `AnswerResult.test.tsx` (R6-S1, S2, S4, S8), a unit test of `slotsFor` and `check`; `frontend/e2e/itemWordBoxAnswer.spec.ts` against the real backend (R5-S4 to S8, R6-S5 to S7). Edits to existing tests, no THEN weakened beyond what the delta changes:

- `items/wordBox/entry.test.tsx` lines 89-91 (R1-S1: an `AnswerResult` and a `check`, no `answerBody`) and 967-991 (R3-S13: no `onAnswer`; new title);
- `items/wordBox/StudentPage.test.tsx` lines 155-240 (R4-S5: new title, the form and "Send");
- `frontend/e2e/itemWordBox.spec.ts` lines 2301-2420 (R4-S5, the same);
- titles only: `items/dropdown/StudentPage.test.tsx` line 119, `items/matching/StudentPage.test.tsx` line 127.

The stale comment of `items/wordBox/entry.tsx` lines 120-128 is rewritten.

## UI design

### Screens touched

The student's lesson page (the word-box item becomes an answer form) and the teacher's results page (rows through `AnswerResultItem`, no page code). Editor, previews and lesson preview page unchanged.

### Layout (desktop and 360 px)

One reading column as today. Order in the item: hint, box, text, message block, "Start again", banner, "Send", result block (note, result line, rows). "Send" natural width from 64rem, full width below.

### States per screen

- Empty: the View as today with "Send", no result.
- Error: marked gaps and messages; 400 at `answer` or a failed send: the frame's banner.
- Loading: View disabled, "Sending…", old result `aria-busy`.
- Disabled (held): View and "Send" disabled.
- Success: result line and rows; View editable. Changed item: note and result line, no rows.

### Copy

New keys under `items.wordBox` (Russian is a draft): `unitErrors.REQUIRED` "Gap {{number, number}}: select a word." / «Пропуск {{number, number}}: выберите слово.»; `unitErrors.invalid` (INVALID_TYPE, INVALID_FORMAT, TOO_LONG, a code with no `fieldErrors` key) "Gap {{number, number}}: this word is not valid. Reload the lesson and select again." / «Пропуск {{number, number}}: это слово недопустимо. Загрузите урок заново и выберите снова.»; `unitErrors.other` "Gap {{number, number}}: {{message}}" / «Пропуск {{number, number}}: {{message}}»; `result.perGap` "Result per gap" / «Результат по пропускам»; `result.rightAnswer` "Right answer: {{answer}}" / «Правильный ответ: {{answer}}». Reused: `items.gapFill.gapLabel`, `studentLesson.*`, `fieldErrors.*`.

### A11y (focus order, keyboard, aria-*)

In "a11y (all states)" of the visual plan below; focus after actions as R3, after a send as web-student-content R4.

### Components and tokens

In "Visual plan" below: all reused, no new token or component.

### Visual plan

No new token or component. Reused: `ResultRows`, `ResultRow`, `UnitMessages`, `FieldError`, `ResultLine`, `Button`, `PlainText`; tokens `--border-width-strong`, `--color-danger-text`, `--opacity-disabled`, `--space-adjacent`, `--space-group`, `--space-block`. Preview and lesson preview look unchanged.

**Answer form, idle and filling**
- Primary: the text with its gaps. Secondary: the box, "Send". Tertiary: hint, "Start again".
- Order: hint, box, text, "Start again" (View gap `--space-group`), then `--space-block`, "Send" (natural width from 64rem, full width below).
- Pick, used and hover looks as today. 360 px: box and text wrap; gaps at least `--control-height`.

**Check failed or 400 at units**
- Marked gap: `--border-width-strong` `--color-danger-text` border, `padding-inline` reduced by one border width; height unchanged; empty or filled; hover keeps the danger border. Focus ring outside it.
- Messages: one block under the text (`UnitMessages`, 16 px under it), in gap order, above "Start again". Primary: the first marked gap with focus.

**Busy and held**
- Box words, gaps, "Start again" at `--opacity-disabled`, `cursor: not-allowed`; "Send" reads "Sending…" at kept width (held: disabled, no busy label). Old result block `aria-busy`, not dimmed. No jump.

**Result (correct, wrong, partial)**
- Primary: the item result line. Secondary: rows "Gap n" (600) and the sent word on one line, `--space-adjacent` apart. Tertiary: "Right answer" (muted), 16 px marks. Row text on the result word's edge. The View above keeps the answer and stays editable.

**Changed item / 400 at `answer`**
- Changed: neutral note, result line, no rows; gaps hold the stored words still in the box. 400 at `answer`: banner with "Reload" above "Send", no marked gap.

**Teacher results page**
- Same rows under the result line; no View; `lang` `''` gives no `lang` attribute.

**a11y (all states)**
- Focus order: box words (used skipped), gaps in text order, "Start again", "Send". Enter/Space are native; a gap or word never submits.
- Marked gap: `aria-invalid="true"`, `aria-describedby` its message ids; name unchanged ("Gap 1, empty"). One View status plus the frame's result status.

### Live-check items

Route `/student/courses/<c>/lessons/<l>` as Student A unless noted; one item of 3 gaps with two equal answers, one of 25 gaps with a 100-letter word; real backend; en.
- L1. 360, en and ru: unanswered, "Send" full width, no side scroll (phone).
- L2. 360: Send with empty gaps: messages under the text, focus on the first gap, not under the tab bar, ring complete (phone, focus). Also WebKit: a gap below the fold scrolls into view.
- L3. 360: 25 gaps and 100-letter word: 25 messages and rows wrap (extreme content).
- L4. 360, ru: wrong result, rows and «Правильный ответ» wrap whole (locale, phone).
- L5. 1280, ru: «Отправка…» keeps the button width; messages wrap (locale).
- L6. Keyboard: Tab order, Enter and Space on words and gaps never submit; focus returns to "Send" after a send (keyboard).
- L7. Screen reader: focus on a marked gap reads name and message (is "invalid" said on a button?); equal words; result announced once.
- L8. Equal words: place the second copy, send, then edit; the mark stays on the pressed chip. After a reload the first copy is used (both are correct).
- L9. Two sessions. (a) The teacher changes a word after load, gap count unchanged; the student sends: rows, no note. (b) The teacher removes a gap after load; the student sends: "Reload" banner, nothing stored. (c) The teacher edits the item after a send; reopening shows the note and no rows.
- L10. Held frame (answers read failing) and 400 at `answer`: disabled View; banner with "Reload" (en, ru).
- L11. Touch, high contrast, 200% zoom, reduced motion: disabled and marked borders visible, no sticky hover.
- L12. Teacher results page as Teacher, en and ru, 1280 and 360: rows of a wrong answer.

### Shot list

Desktop 1280x800, en, Student A, `frontend/screenshots/ui-item-word-box-answer/`. Full screens (4):
1. `lesson-unanswered.png`: box, gaps, "Send". Reason: the main screen, the View now a form.
2. `lesson-check-error.png`: one gap filled, two empty, "Send" pressed by keyboard: borders, messages, ring on the first. Reason: the error state of the whole item.
3. `lesson-wrong-result.png`: item line, rows with mixed marks and "Right answer", View editable. Reason: the result hierarchy under "Send".
4. `lesson-item-changed.png`: note, a dropped word (empty gap), no rows. Reason: the one state with a note and no rows.

Crops (beyond the full screens, for states they cannot hold at once):
5. `gap-states.png` set: idle empty and filled, marked, marked hovered, marked with focus (separate crops where one pointer or focus is needed). Reason: the new looks of the changed gap button.
6. `send-busy.png`: held `PUT`: disabled box, gaps, "Sending…", the picked word "swim". Reason: the new disabled look of word and gap.
7. `result-correct.png`. Reason: rows with no "Right answer" line.
8. `unit-errors-400.png`: a filled gap marked with the "not valid" text (stubbed 400). Reason: the marked look on a filled gap and the longest message.
9. `teacher-results.png`: rows on the teacher's page. Reason: the rows there stand with no View above.

Before crop: `before/lesson-unanswered.png` from `main` (no "Send"; the look changes). ru, 360, held and 25 gaps are in Playwright and the live check.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- design-code.md#States: "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."
- design-code.md#States: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ..., `aria-busy="true"`, and its minimum width is kept."
- design-code.md#States: "Focus: `:focus-visible` shows a `--border-width-strong` outline ... on every interactive element; `outline: none` is never used." "Hover is applied only under `@media (hover: hover)`."
- design-code.md#Space and shape: "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute." "Parents lay children out with `gap`."
- design-code.md#Direction: "Status is never colour alone: success, neutral and danger always carry an icon and a word."
- design-code.md#Components/Lesson and homework (student): "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)."
- design-code.md#Buttons, icons and tooltips/Button roles: "Primary: accent fill ... one primary per group." "Quiet: transparent, text colour, hover fill."
- design-code.md#Components/Banner: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- design-code.md#Type: "Student reading text ... `--text-reading` with `--line-height-reading`." "Never below `--text-small`."
- design-code.md#Layout and screens: "At 360 every page fits without horizontal scroll"; Russian is absorbed by wrapping, "not by truncating".
- design-code.md#Accessibility: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." "Target size: controls are `--control-height`."
- design-code.md#Copy and languages: "UI copy is neutral, sentence case, second person, no apologies." ru: «вы», «» quotes, imperative messages.
- project-rules.md#Base rules: tokens only; no raw px/rem; C3 reuse a token first; C7 native elements, no key handlers on a button.
- accessibility.md#Error handling (3.3.1, 3.3.3): "Show each error under its field ... link the message with `aria-describedby`; the message says what happened and how to fix it."
- refactoring-ui.md#2. Spacing and sizing: "Spacing between groups must exceed spacing within groups."
- visual-criteria.md#5. Alignment: "Is any element off by a few pixels, or is text not optically aligned with icons and controls?"
- visual-criteria.md#6. Density: "Do empty, loading and error states keep the layout steady, with no jumps?"
