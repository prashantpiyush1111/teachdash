# Design

## Context

See proposal.md for the decisions (1 to 19, decided by the main agent on the engineer's delegation). Today the rows are written three times (`items/gapFill/entry.tsx`, `items/dropdown/entry.tsx`, `items/matching/entry.tsx` and their CSS modules), and so are the unit messages. Rows reach the screen only through `ui/AnswerFrame.tsx` (the lesson page) and `ui/AnswerResultItem.tsx` (the teacher's results page); both put `ui/ResultLine` above them. `ResultLine` draws its icon at `--icon-size` (20 px) and the rows at `--icon-size-small` (16 px), both followed by `--space-inline`, so row text starts 4 px left of the result word.

## Goals / Non-Goals

- Goals: one place for the rows, the unit messages and the result guards; row text on the edge of the result word; a readable gap above "Send"; no rows for a changed item.
- Non-goals: see proposal.md "Out of scope".

## Decisions

1. `ui/ResultRows({label, layout, children})` renders the `<ol aria-label={label}>` and gives `layout` to its `ResultRow`s by React context (their markup depends on it: the sent value as an inline `span` or its own `<p>`, the label as a `span` or a `<p>`). `layout="line"` (gap fill, dropdown): rows `--space-adjacent` apart, label and sent value inline with a space between. `layout="stacked"` (matching): rows `--space-group` apart, label and sent value each in their own `<p>`. The two differences always go together, so one prop.
2. `ResultRow({mark, label, sent?, rightAnswer?})` renders the mark box (icon, `aria-hidden`), the visually hidden result word, the label, the sent value and, when given, the right answer. `mark` is `'correct' | 'wrong'` and required. A missing `sent` shows the label alone: gap fill and dropdown omit an empty value, matching always passes a sentence ("Your match: ..." or "Not paired"). `sent` and `rightAnswer` are `ReactNode`: each type keeps building them (its keys, its `lang` span, matching's `PlainText`, gap fill's `Intl.ListFormat` list), and passes `rightAnswer` only for a wrong mark.
3. The right answer is wrapped in a `div` that carries the muted style (decision 8). The three current types pass a `<p>` sentence into it (its margin is reset by a descendant selector of the shared CSS, `.rightAnswer p`; without it the browser's `<p>` margin returns), so their text stays in a `<p>` and the existing selectors hold; a later type may pass a list.
4. The mark box stays its own `span`, styled by a class (not `.row > span:first-child`, so a span a type puts in `label` inherits nothing). It is `--icon-size` wide with the `--icon-size-small` icon centred; its top offset is unchanged. Block edge x: result word at x+28, row text at x+28, row icon x+2 to x+18 under the result icon x to x+20, at 1280 and 360.
5. `ui/UnitMessages({messages, inset?})` returns nothing for an empty list. By default it is the block under a whole view (gap fill, dropdown: column, gap and top margin `--space-adjacent`); with `inset` it is the message under one control (matching: top margin `--space-inline`, inline padding `--space-group`). It adds no wrapper beyond these, so gap fill's and dropdown's block stays a direct child of the form (16 px under the text). Matching keeps its own list-item margin rule. It renders `FieldError`, not `FieldErrors`.
6. A small module in `items/` holds `isMarkList`, `isAcceptedList`, the slot character and `withSlot(line, node)`. The two characters used today (U+E000 in gap fill, U+0000 in the others) become one.
7. The hidden-word style lives once, in the rows' module; the other copies of `visuallyHidden` stay. `styles.sent` (gap fill only) is removed: the span keeps only `lang`, and since the class is undefined no attribute is emitted today.
8. Gap above "Send": `AnswerFrame` wraps the banner and the send row in one flex column (`gap: --space-group`) with `margin-block-start: calc(var(--space-block) - var(--space-group))` over the form's `--space-group`, the idiom `.result` already uses (a stated departure from "components carry no outer margins"). A margin on the send row alone would leave the banner 12 px from the view and 20 px from "Send".
9. A changed item: `AnswerFrame` renders no `AnswerResult` when the shown entry's `itemChanged` is true, so no type decides it and `AnswerResultProps` gets no prop. A comment on `AnswerResultProps` in `items/registry.ts` states the contract: the frame draws no `AnswerResult` for a changed item, because `marks` and `acceptedAnswers` come from the answered snapshot (answers R8), which need not line up with the current content; the teacher's results page (`AnswerResultItem`) draws that snapshot, so it always draws it. That page is covered by web-course-students R6-S5 and R6-S6 as they are.

## How later work fits (not built now)

- #533 (test), #536 (true-false), #537 (reorder): `ResultRows`, the question or statement in `label`, `stacked` for long text; a right order can be a list in the `rightAnswer` `div`. #533's joined answers will want gap fill's `listOf` moved to shared then.
- #534 (numeric), #539 (word box): rows as gap fill. #538 (sort): a row per placed word; grouping by column is several `ResultRows`.
- #535 (free text) has no units and no rows. Messages per question, entry or word use `UnitMessages inset`.

## Tests

- Unchanged and green after slices 1 and 2 (slice 3 changes the expected results that tasks.md 3.2 names): the answer and result component tests of the three types, `ui/AnswerResultItem.test.tsx`, `ui/ResultLine.test.tsx` and the existing Playwright specs. An edit to an existing test is a run decision named in the slice report.
- New Vitest (no scenario, nothing a user sees): `ResultRows` (both layouts, label alone, right answer in a `div`, mark box and hidden word), `UnitMessages` (empty renders nothing, default and `inset`), the guards and `withSlot`.
- New Playwright, one per new scenario: R4-S19 (View end to banner or send row, banner to send row, send row to result block), R5-S10 (a real teacher edit: note and item line, no list) and R5-S9 (word x against the x of every row line, icon centres), with `boundingBox()`, token values from a probe, `settle()` from `e2e/layout.ts`, tolerance 1 px for gaps and 0.5 px for edges.

## Risks / Trade-offs

- An extra element around `UnitMessages` would drop gap fill's and dropdown's message spacing from 16 px to 4 px: the extraction pixel diff catches it.
- Matching's lang spans and formula rendering must stay in the type (`PlainText`); the shared row only places nodes.
- Rows lose 4 px of width.
- At 360 px the gap above "Send" equals the gap between matching's stacked lists; the filled full-width button separates it by shape.
- The banner now sits in the wrapper with the send row; existing selectors such as `div:has(> p svg)` use `.first()` on an earlier element (inferred, not run).
- The open PR #840 changes `playwright.config.ts` and `e2e` helpers: whichever merges second takes the merge.

## Migration Plan

Frontend only, no Flyway migration, no dependency. Rollback is a revert.

## UI design

### Screens touched

The student's lesson page (answer form and result block of gap fill, dropdown, matching, including a changed item) and the teacher's results page (result rows). The lesson preview page is unchanged.

### Layout (desktop and 360 px)

Unchanged apart from the three rules of the visual plan: rows share the result word's edge, the view stands `--space-block` above the banner or "Send", and a changed item has no rows. "Send" keeps its natural width from 64rem and is full width below.

### States per screen

- Empty: none new; no messages render nothing, and unit lists that do not line up render no rows.
- Error: unit messages and banners as before; the banner now starts `--space-block` under the view.
- Loading: "Sending..." and disabled view unchanged.
- Disabled: held frames unchanged.
- Success: result block unchanged apart from the rows' edge; partial state unchanged.
- Changed item (`itemChanged`): the result block is the neutral note and the item result line, with no rows; the View holds the stored answer where it fits. After a new send the rows return. The teacher's results page keeps its rows.

### Copy

No new or changed i18n key or text.

### a11y

Focus order, keyboard and `aria-*` unchanged: `<ol aria-label>`, icon `aria-hidden` with a visually hidden word, rows and messages are not tab stops, messages keep their ids and `aria-describedby`. A changed item renders no `<ol>`; the note keeps `role="status"`.

### Components and tokens

New: `ui/ResultRows` (`ResultRows`, `ResultRow`), `ui/UnitMessages`. Reused: `FieldError`, `RightIcon`, `WrongIcon`, `ResultLine`. No new or changed token.

### Visual plan

No new screen, token or string. Tokens reused: `--icon-size`, `--icon-size-small`, `--space-inline`, `--space-adjacent`, `--space-group`, `--space-block`, `--text-base`, `--line-height`, `--weight-strong`, `--color-success-text`, `--color-danger-text`, `--color-text-muted`, `--size-visually-hidden`.

**Student lesson, answer form (all three types), idle / check failed / banner**
- Primary: the View (text with gaps, or the two lists). Secondary: "Send". Tertiary: unit messages, banner.
- Order: View, unit messages (gap fill, dropdown: block `--space-adjacent` rows under the text; matching: inside its item), banner, Send.
- View to the next block (banner or Send): `--space-block`. Banner to Send: `--space-group`. Matching's inner gaps unchanged.
- Send: natural width from 64rem, full width below. Busy/held states unchanged.

**Student lesson, result block (correct, wrong, partial)**
- Send to block: `--space-block` (unchanged). Note, result line, rows: `--space-group` apart (unchanged).
- Primary: item result line (20 px icon, `--text-base` 600, tone colour). Secondary: unit labels (600) and sent values. Tertiary: "Right answer" (muted), 16 px marks.
- One left edge for text: word and every row line at 28 px; mark icons centred under the result icon.
- Rows: gap fill/dropdown one line (label, space, value), rows `--space-adjacent`; matching stacked lines with no gap, rows `--space-group`. Wrap anywhere, never clipped.
- 360 px: same offsets; rows wrap 4 px earlier. Partial state (result line + retry) unchanged.

**Student lesson, result block of a changed item**
- Primary: item result line. Secondary: the neutral note above it (unchanged). No rows, no right answer. Tokens and `--space-group` unchanged; same at 1280 and 360.

**Teacher results page**
- A changed item keeps its rows, marks and right answers.
- Same rows and offset through `AnswerResultItem`; section heading, result line, rows `--space-group` apart (unchanged). No Send, no change in density. `lang` `''`: no lang attributes.

### Live-check items

- `/student/courses/<c>/lessons/<l>`, Student, en, 360 and 320 px: matching wrong result and check-failed; Send reads apart from "Matches"; no side scroll. Not a shot: phone width.
- Same route, Student, ru, 360 px: gap fill and dropdown wrong result, row text under «Неверно». Not a shot: locale and width.
- Same route, Student, 1280: matching with lists side by side, gap to Send; a banner state (locked lesson, 409) with banner then Send. Not a shot: outside the set.
- `/teacher/courses/<c>/students/<s>/lessons/<l>` (teacher results; take the address from the "Results" link), Teacher, en and ru, 360 px: offset and wrapping of 25 rows. Not a shot: width.
- `/student/courses/<c>/lessons/<l>`, Student, en, 1280 and 360, after the Teacher edits the answered gap-fill (swap two gaps), dropdown and matching items (reword one unit): each shows the note and the result line with no rows; after a new send the rows are back; the Teacher's results page still shows the rows of the old answer. Not a shot: only gap fill's crop is in the set.
- Lesson preview page, Teacher: no layout change around the three Views (no Send). Not a shot: unchanged screen.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- design-code.md#Tokens/Space (named by role): "`--space-inline` siblings on one line ... `--space-group` inside a group ... `--space-block` between blocks of a group: fields, pane padding"; `--space-section` "between sections".
- design-code.md#Space and shape: "Parents lay children out with `gap`; components do not carry outer margins." "Buttons never touch fields, cards or each other."
- design-code.md#Tokens/Controls and icons: "`--icon-size` 1.25rem icons"; "`--icon-size-small` 1rem icons inside badges, tree chevrons, field errors".
- design-code.md#Components/Lesson and homework (student): "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)."
- design-code.md#Direction: "Status is never colour alone: success, neutral and danger always carry an icon and a word."
- design-code.md#Buttons, icons and tooltips/Icons: "Decorative icons carry `aria-hidden=\"true\"` and `focusable=\"false\"`"; "`right`, `wrong`, `clock` are answer results". One set in `src/ui/`.
- design-code.md#Buttons, icons and tooltips/Button roles: "Primary: accent fill ... one primary per group." "A full-width variant exists for phones."
- design-code.md#States: error = "an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid=\"true\"` and `aria-describedby`". Loading: label becomes "Sending…", minimum width kept.
- design-code.md#Components/Banner: "Error banners are `role=\"alert\"`; success and neutral banners are `role=\"status\"`."
- design-code.md#Type: hierarchy "from size, weight and colour"; student reading text `--text-reading`; "never below `--text-small`".
- design-code.md#Layout and screens: "At 360 every page fits without horizontal scroll"; Russian is absorbed by wrapping, "not by truncating".
- design-code.md#Accessibility: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language."
- project-rules.md#Base rules: tokens only, no raw px/rem, pages set no `className`. C3: reuse a token first. C5: changing or deleting a token is an engineer decision.
- refactoring-ui.md#2. Spacing and sizing: "Spacing between groups must exceed spacing within groups".
- visual-criteria.md#5. Alignment: "Do elements share clear left edges...?" "Is any element off by a few pixels, or is text not optically aligned with icons and controls?"
- visual-criteria.md#2. Spacing scale: "Is space inside a group smaller than space between groups, so grouping is visible?"

### Shot list

Desktop 1280x800, `scale: css`. "Before" from `main` into `screenshots/ui-answer-result-rows/before/` (look changes). Fixed seeded texts, so crops compare.
Full screens (before and after):
1. `lesson-matching-wrong.png`: the #825 complaint (Send under the list, row offset).
2. `lesson-gap-fill-wrong.png`: Send gap on a plain text View and the offset.
3. `teacher-results-wrong.png`: #741's measured case, the second `ResultLine` host.
Crops (locator screenshots, before and after):
4-6. `result-gapfill.png`, `result-dropdown.png`, `result-matching.png`: the result block (line + rows, mixed marks, the stored answer seeded through the API with one empty unit: a gap with its label alone, "Not paired"); proves rows identical apart from the 4 px shift, the no-value row included.
7-9. `errors-gapfill.png`, `errors-dropdown.png`, `errors-matching.png`: the form after "Send" with empty units (gap fill: a stubbed 400); messages identical, only Send moves.
10. `banner-gapfill.png`: the form after "Send" with a stubbed `PUT` 409 `HOMEWORK_LOCKED`; the banner with "Send" under it, the new layout of `AnswerFrame`.
11. `result-changed.png`: the result block of a changed gap-fill item whose units still line up: "before" has rows, after has the note and the result line only.
12. `banner-reload-gapfill.png`: the form after "Send" with a stubbed `PUT` 400 `answer` `TOO_SHORT`; the item-changed banner with "Reload" above "Send".
Extraction proof (not a final-set file): take crops 4-11 once more after the extraction commit and before the visual commits; pixel diff against "before" must be empty.
