# Design

## Context

See proposal.md for the decisions (1 to 12). On `main` the answer frame (`ui/AnswerFrame.tsx`, web-student-content R4, R5) makes a form of every entry that has an `AnswerResult`, calls an optional `check`, sets `disabled={busy || held}`, focuses the first `[aria-invalid="true"]` and draws no `AnswerResult` for a changed item. `ui/ResultRows`, `ui/UnitMessages` and `items/resultUnits.ts` are shared. The sort entry (`items/sort/entry.tsx`) keeps its state by slot, ignores `answer`, `onAnswer`, `disabled` and `errors`, and has no `AnswerResult`. Backend (`item-sort` R3): body `{"answer": [[word, ...] | null, ...]}`, one element per stored column; a word not in the item or placed again is `INVALID_FORMAT`, a non-list or non-string is `INVALID_TYPE`, both at `answer[i]` = column `i`; at `answer` REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG; `marks` and `acceptedAnswers` list the placed words column by column as sent; an unplaced word makes the result `wrong`; the result is never `unchecked`.

## Goals / Non-Goals

- Goals: the student places every word, sends, reads the result per word, and finds the placement again after a reload; a loose word is caught before the request.
- Non-goals: see proposal.md "Out of scope".

## Decisions

1. **Value.** `string[][]`, one list per stored column, each word as text, in the order of the placing. Partial values are allowed; the View, `check` and `AnswerResult` accept an `undefined` value and `null` columns. No `answerBody`.
2. **Placement per word.** Words are distinct by item-sort R2, so the text identifies a placement; no slot memory of equal words is needed. The only duplicated content is the component case of R3-S1/R3-S7, which stays on the local state. In controlled mode a text takes its first slot; a duplicated content (never sent by the server) would keep one copy placed.
3. **Fit and report.** A pure function in a new `items/sort/answer.ts`: exactly one list per column of the content (padded with `[]`, extra lists dropped); a non-list reads `[]`; a word that is not a string or not in the content is dropped, a repeated one is kept at its first place (column by column). The fitted value is reported on mount and when the column count or the received words change, only when `answer` does not already fit (the word box's `latest` ref and last-press guard). A change of words or column count drops the pick.
4. **Removed column.** The title heuristic of R3-S14 applies in controlled mode too: when the titles shrink by one with the words unchanged, that column's list is removed from the value and reported.
5. **Check.** `check(value, content)` returns `REQUIRED` for each loose word, keyed by its index in the content's word list as shown (the usable words), else nothing; never throws.
6. **Two index spaces in `errors`.** One prop carries both. An entry with `REQUIRED` is a client mark at a WORD index; any other code is a backend mark at a COLUMN index. The backend never sends `REQUIRED` at `answer[i]`, and a 400 at column 0 must not mark word 0. Each space has its own "changed since `errors`" record (words placed; columns whose list changed), both reset during render on a new `errors` identity, never in an effect, since the frame's focus effect reads the attribute in the commit that applies the errors.
7. **Marks and clearing.** A word's mark goes when it is placed (a pick or "Start again" does not clear it, and a take-back does not restore it). A column's mark goes when its list changes. Only the next Send marks again.
8. **Messages.** One `UnitMessages` block under the bank while any word is marked; its one message id is in the `aria-describedby` of every marked word. A marked column has its own `UnitMessages` below its box, with the box and message in one grid cell. `INVALID_FORMAT`, `INVALID_TYPE` and a code with no `fieldErrors` key give the not-valid text; other codes `fieldErrors.<code>`. A 400 at `answer` and other failures are the frame's banners.
9. **Focus and scroll.** The bank comes before the columns in the DOM, so the frame focuses the first loose word. A marked column gets `tabindex="-1"`. View actions pass `preventScroll` after a pointer press and never after a key press (as today). The frame's error focus still scrolls: the frame reads the layout before the focus and scrolls the marked unit into view (#835, on `main` since PR #857), so the View has no layout effect of its own.
10. **Disabled.** `disabled` sets the native attribute on every bank word, placed word, "Put here" and "Start again"; the pick stays.
11. **Rows.** `AnswerResult` renders `ResultRows layout="line"` with a `ResultRow` per placed word: `label` the word, `sent` "Your column: <title>" (a blank title reads "Column n"), `rightAnswer` for a wrong mark "Right answer: <title>" from `acceptedAnswers[k]`, both through `withSlot` and `PlainText`, no `lang` when `lang` is `''`. It returns `null` unless `answer` is a list of at most as many columns as titles, each `null` or a list of strings, and `marks` (`isMarkList`) and `acceptedAnswers` (`isAcceptedList`) are as long as the FLATTENED answer, not the content; also `null` when that length is 0. The frontend never compares answers itself.
12. **CSS.** In `items/sort/entry.module.css`: `.word[aria-invalid='true']` after `[aria-pressed]` (a picked marked word keeps the accent fill with the danger border), the marked column, `.word:disabled`; hover excludes marked and disabled. Tokens only; no row or message CSS.

## Places a typed text appears

New in this change, all in the result rows (student page and teacher results page), each plain text through `PlainText`, never markup or a formula:

- the row's word;
- the column title in "Your column: <title>" (a blank one reads "Column n");
- the column title in "Right answer: <title>".

The bank, the placed words, the column titles, the "Put here: <title>" name and the View's status are today's places, unchanged. R6-S2 (second run) proves the three new ones with markup.

## Scenario titles

The titles of R3-S14 and R4-S5 become false. `openspec validate --strict` and `archive` match a scenario by its full title, so, as the word box did (its W6), the two title lines are edited directly in `openspec/specs/web-item-sort/spec.md` in the spec commit, IDs kept, and the MODIFIED blocks are written from the edited text. Old and new:

- R3-S14: "The state is local, kept by slot while the received words are unchanged, and the controlled props are ignored" to "The state is kept by slot while the received words are unchanged, and without `onAnswer` the other controlled props are ignored".
- R4-S5: "Until #538 a student sees the live View and no Send button" to "A student sees the answer form with the View and Send".

## Risks / Trade-offs

- Stale content. A teacher removes or renames a word after load: the send is a 400 at `answer[i]`, and "reload" in the text is the way out (the typed placement is lost by a browser reload). A changed column count is the frame's banner at `answer`. An added word the View lacks: the send is accepted and "Not correct" with every row right. The note and no rows appear only for an edit made after the send.
- The student's order comes from the backend (sorted, then a seeded shuffle) and may equal the sorted order; it carries no column mapping and needs no rotation. The preview keeps its own shuffle (R1-S2).
- 64 KiB: at most 50 words of 100 characters, so no practical risk; a 413 is the frame's banner.
- `aria-invalid` on a button or group is deprecated in ARIA 1.2: some readers may not say "invalid"; the described message carries it (live check L7).
- A per-column message in the two-across grid makes the neighbour box taller than the marked one (live check L4).
- An answer sent past the UI with loose words has no row for them (decision 9 of the proposal).

- A long bank (50 words) is taller than a phone screen: the one message stands under the whole bank while focus goes to the first loose word, so the message may be out of view. The word keeps its border and `aria-describedby`; Q1 (one shared message) stays.

## Migration Plan

Frontend only: no Flyway migration, no dependency. Rollback is a revert.

## Tests

One test per new scenario, the ID at the start of its title (layers in tasks.md). Existing tests that change, each a run decision named in the slice report and checked by a fresh test-diff `reviewer`; no other assertion changes:

| Test | Old title / assertion | New | Why |
|---|---|---|---|
| `items/sort/entry.test.tsx` R1-S1 (about line 50, 95) | "... its draft and no answer parts"; no `AnswerResult`, no `answerBody` | "... its draft and its answer parts"; `AnswerResult` and `check` are functions, no `answerBody` | R1-S1 modified |
| `items/sort/registered.test.tsx` R1-S1 (about line 86) | no `AnswerResult` | an `AnswerResult` and a `check`; title unchanged | R1-S1 modified |
| `items/sort/entry.test.tsx` R3-S14 (about line 1138) | "The controlled props are ignored: the View works on its own state"; asserts `onAnswer` not called | "Without `onAnswer` the other controlled props are ignored: the View works on its own state"; `onAnswer` not passed, its not-called assertion goes, `errors` also carries a column code at an untouched column, the rest stays | with `onAnswer` the View is controlled (R5-S1 covers it) |
| `items/sort/StudentPage.test.tsx` R4-S5 (about line 136) | "A student sees the live View and no Send button" | "A student sees the answer form with the View and Send": one form and one "Send" | R4-S5 modified |
| `e2e/itemSort.spec.ts` R4-S5 (about line 2451) | "Until #538 a student sees the live View and no Send button" | "A student sees the answer form with the View and Send" | R4-S5 modified |

The R4-S5 and R3-S14 changes swap an assertion for the opposite or drop one only where the MODIFIED text does. Files that must not change: `ui/AnswerFrame.tsx`, `items/registry.ts`, `ui/ResultRows*`, `ui/UnitMessages*`, the other types.

## UI design

### Screens touched

The student's lesson page (the sort item becomes an answer form) and the teacher's results page (rows through `AnswerResultItem`, no page code). Editor, preview box and lesson preview page unchanged.

### Layout (desktop and 360 px)

One reading column as today; columns stack under 28rem of View width and stand two across from it. Order in the item: hint, "Words to sort" and bank, bank message, columns (each with its message), "Start again", banner, "Send", result block (note, result line, rows). "Send" natural width from 64rem, full width below. No new card or divider.

### States per screen

- Empty: today's View with "Send", no result.
- Error: marked loose words with one message, or marked columns with their messages; 400 at `answer` or a failed send: the frame's banner.
- Loading: View disabled, "Sending…", old result `aria-busy`.
- Disabled (held): View and "Send" disabled.
- Success: result line and rows; View editable. Changed item: note and result line, no rows.

### Copy

Under `items.sort` (Russian is a draft, formal):

| key | en | ru |
|---|---|---|
| `unitErrors.REQUIRED` | Put this word in a column. | Положите это слово в столбец. |
| `unitErrors.invalid` | These words are not valid here. Reload the lesson and place the words again. | Эти слова здесь недопустимы. Загрузите урок заново и снова разложите слова. |
| `result.perWord` | Result per word | Результат по словам |
| `result.yourColumn` | Your column: {{title}} | Ваш столбец: {{title}} |
| `result.rightAnswer` | Right answer: {{answer}} | Правильный ответ: {{answer}} |

Reused: `items.sort.view.*`, `studentLesson.*`, `fieldErrors.*`.

### A11y (focus order, keyboard, aria-*)

Tab order: bank words, then per column "Put here" (skipped while nothing is picked) and its words, then "Start again", "Send". A marked column is focusable only by script. Enter and Space native, no key handler. A marked word or column: `aria-invalid="true"`, `aria-describedby` its message; names unchanged; no `role="alert"` on the message. After a send focus returns to "Send" (frame). The View's status and the frame's result status each speak once. Icons `aria-hidden` with the hidden result word; words and titles carry the content `lang`.

### Components and tokens

Reused: `ResultRows`, `ResultRow`, `UnitMessages`, `FieldError`, `ResultLine`, `StatusMessage`, `Button`, `PlainText`, `items/resultUnits`; tokens `--border-width-strong`, `--color-danger-text`, `--opacity-disabled`, `--space-adjacent`, `--space-group`, `--space-block`, `--color-text-muted`. New components and tokens: none.

### Visual plan

Hierarchy: primary the bank and columns; secondary "Send" and the result line; tertiary hint, captions, counts, "Start again", rows.

**Unanswered and partly placed**
- As today plus "Send" (enabled), no result. Picked word: accent fill and strong accent edge. "Start again" disabled until something is placed.

**Check failed (loose words)**
- Every loose word: `--border-width-strong` `--color-danger-text` border, padding reduced so the text does not move; hover keeps it. Focus ring outside, on the first.
- One message under the bank (alert icon, `--text-small` danger text), `--space-adjacent` below it. No banner, "Send" idle.
- A word's border goes when it is placed; the message goes with the last one.

**400 at `answer[i]`**
- Column i: the group with the strong danger border (padding reduced by one border width); the message below the box, `--space-adjacent`; focus on the first marked column. "Put here" and words keep their looks.
- 400 at `answer`, 404, 409, 413, other: the frame's banner above "Send", nothing marked.

**Busy and held**
- Bank words, placed words, "Put here", "Start again" natively disabled, `--opacity-disabled`, `cursor: not-allowed`, no hover change.
- "Sending…" at kept width (held: disabled, no busy label). Old result block `aria-busy`, not dimmed. No jump.

**Result: correct and wrong**
- Result line (icon and word), then rows: 16 px mark, word (600), "Your column: <title>"; wrong rows add muted "Right answer: <title>". Rows in the answer's order, `--space-adjacent` apart; wrap anywhere, never clamped.
- The View above keeps the placement and stays editable; the rows show what was sent.

**Stored after reload**
- Columns hold the stored words, the rest (normally none: "All words are placed.") in the bank; "Start again" enabled; result as stored; nothing announced, no focus move.

**Item changed**
- Neutral note, result line, no rows. Words that no longer exist are not shown; new words sit in the bank.

**Teacher results page**
- The same rows under the result line, no View; `lang` `''` gives no `lang` attribute; a blank title reads "Column n". No rows when nothing was placed.

### Live-check items

Route `/student/courses/<c>/lessons/<l>`, Student, real backend, `en` unless noted; one item with 2 columns, one with 10 columns, 50 words and 100-character words and titles.
- L1. 360 en and ru: unanswered, partly placed, "Send" full width, no side scroll (phone width, not shot).
- L2. 360 and 320: "Send" with loose words while scrolled to "Send": the page scrolls to the first loose word, ring visible and not under the tab bar; message visible too when the bank fits the screen (not with the 50-word item); also WebKit.
- L3. 360: 400 at a column (edit the item in a second session after load): message under the column, then a browser reload shows the current item.
- L4. 1280: 400 at one column in the two-across grid: the neighbour's height looks acceptable.
- L5. 360, ru, and 50 long words: rows and marked words wrap, «Отправка…» keeps width, plural counts intact.
- L6. Keyboard: Tab order, Enter and Space never submit, pick a marked word and place it, focus back on "Send".
- L7. VoiceOver or NVDA: a marked word reads name and message (is "invalid" said?); the marked column reads title, count, message; result once; a reload says nothing.
- L8. iPhone Safari and Android: taps on words, "Put here", "Start again" never make the page jump.
- L9. Teacher removes a word, a column, renames a title after a send: note, no rows, kept words; the teacher's page still shows snapshot rows.
- L10. Held frame (answers read failing): all View buttons and "Send" disabled.
- L11. High contrast, 200% zoom, reduced motion: picked, marked and disabled looks stay distinct.
- L12. Teacher results `/teacher/courses/<c>/students/<s>/lessons/<l>`, Teacher, en and ru, 1280 and 360.
- L13. Teacher, `en`: the lesson preview page `/teacher/courses/<c>/lessons/<l>/preview` of a lesson with a saved sort item, and the editor preview on `/teacher/courses/<c>/lessons/<l>` with that item open in the editor (the "How students see it" box): the View as on `main`, no "Send", no result rows.

### Shot list

Desktop 1280x800, `en`, Student, `/student/courses/<c>/lessons/<l>`, into `frontend/screenshots/ui-item-sort-answer/`.
Full screens (4):
1. `lesson-partly-placed.png`: one word in a column, the rest in the bank, "Send". The main screen.
2. `lesson-check-error.png`: "Send" by keyboard (Tab, Space) with several loose words: every word bordered, one message, ring on the first; then Space on that word, so it is picked and marked (accent fill under the danger border) while the others are marked only. The error state.
3. `lesson-wrong-result.png`: taken after a page reload: stored placement, "All words are placed.", mixed rows. Reach: place with one swap, Send, reload.
4. `lesson-item-changed.png`: note, no rows, kept words, one in the bank. Reach: the teacher edits the item (remove one word, add one), the student reloads.
Crops (states of the changed components):
5. `send-busy.png`: `PUT` held: dimmed words, "Put here", "Start again", "Sending…".
6. `column-400.png`: stubbed 400 `answer[0]` `INVALID_FORMAT`: marked column, message, focus.
7. `result-correct.png`: "Correct", rows without "Right answer".
8. `teacher-results.png`: Teacher, results page: rows with no View above.
Before crop: `before/lesson-partly-placed.png` from `main` (no "Send"). Empty unanswered, ru, 360 and held are Playwright and live check.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word." "Dark mode is out of scope."
- `design-code.md#Colour`: "The accent is for actions and place, never for status."
- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."
- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ..., `aria-busy="true"`, and its minimum width is kept."
- `design-code.md#States`: "`:focus-visible` shows a `--border-width-strong` outline"; "Hover is applied only under `@media (hover: hover)`".
- `design-code.md#Space and shape`: "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute"; "Buttons never touch fields, cards or each other"; "Parents lay children out with `gap`".
- `design-code.md#Components/Lesson and homework (student)`: "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "one primary per group"; "Quiet: transparent, text colour, hover fill."
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Type`: "Never below `--text-small`"; student content is never small.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; Russian by wrapping, "not by truncating".
- `design-code.md#Accessibility`: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." Sticky bars reserve their height with `scroll-padding-bottom`.
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; ru formal «вы», «», «…», ё, no «пожалуйста».
- `project-rules.md#Base rules`: tokens only; pages set no `className`. C3 reuse first; C7 "Never add key handlers to a `<button>`"; C10 "A message says what happened and how to fix it."
- `accessibility-wcag22.md#Error states`: "the field reads its description; a `role="alert"` on the message as well would announce it twice."
- `accessibility.md#Dragging movements (2.5.7), new in 2.2`: "Any action that requires dragging must have a single-pointer alternative" (the View is tap-only already).
- `accessibility.md#Focus not obscured (2.4.11), new in 2.2`: a focused element "must not be entirely hidden" by sticky bars.
- `refactoring-ui.md#2. Spacing and sizing`: "Spacing between groups must exceed spacing within groups".
- `refactoring-ui-patterns.md#Text wrapping and truncation`: "Don't truncate: body text, important information, search results, error messages."
- `critique-rubric.md#Nielsen's 10 heuristics`: "the error shown next to its source"; "the user's input kept".
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow".
- `visual-criteria.md#6. Density`: "Do empty, loading and error states keep the layout steady, with no jumps?"
