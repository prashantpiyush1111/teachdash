# Design: ui-question-list-shell

## Context

See proposal.md. Five editors under `frontend/src/items/` (`test`, `numeric`, `true-false`, `reorder`, `sort`) copy one shell. Their five remove dialogs differ only in keys, the `{{number}}` of the body and the header comment. No shared row shell exists; `ui/{Button,Dialog,FieldErrors,LiveStatus,TextArea,TextInput}` are already shared.

## Goals / Non-Goals

**Goals:** one place for the shell; no behaviour or look change from the extraction.

**Non-Goals:** see proposal.md, "Out of scope". Nothing here prepares for the preview picks of PR 2 (O10).

## Decisions

### 1. File plan

`items/rowList/` is not an item type; `items/` already holds shared parts at its root.

| File | Content |
|---|---|
| `RowList.tsx` | the fieldset, legend, hint, `before` slot, `ol`/`li`/`role="group"`/head, Up/Down/Remove, the Add row with counters, list `FieldErrors`, optional `LiveStatus`, the dialog |
| `RowList.module.css` | the common rules (decision 5) |
| `RemoveRowDialog.tsx` | the one dialog on `ui/Dialog`: title, body, cancel, confirm as strings; the safe choice first and focused; `returnFocusTo` the opener, `fallbackFocus` |
| `useRowFocus.ts` | the control map, the two focus effects, the fallback focus |
| `rows.ts` | `newId` (one module counter), `focusKey`, `moveTarget` |
| `messageHelpers.ts` | `generic`, `addOnce`, `firstCode(codes, ownCodes)` |
| `RowList.test.tsx` | the shell's own tests |

The five `Remove*Dialog.tsx` files are deleted.

### 2. API

```ts
useRowFocus({ fallback: 'textarea' | 'input', scrollAdded?: boolean })
 -> { register(name), element(name), focusAfter(name | null), focusAdded(name), listRef, fallbackFocus }

RowList<R extends { id: number }>({
  rows, min, max, focus,
  onMove(next, focusName), onAdd(), onRemove(id),
  removing, setRemoving,        // the editor owns it: its resync closes the dialog
  copy: { label, hint, add, remove, removeFor(index), heading(index),
          dialog(index): { title, body, cancel, confirm } },
  counters: { text: string; over?: boolean }[],
  messages: string[], status?: string, before?: ReactNode,
  listProps?: OlHTMLAttributes, describedBy?(row): string | undefined,
  endGap?: 'group' | 'adjacent', headClassName?, blockClassName?,
  children(row, index, headingId): ReactNode })
```

- The copy is passed as translated strings, not key names (the issue says "copy keys as props"): each key stays a literal at its call site, so it stays greppable and no `items.${type}` template appears. `items.move.*` is used inside the shell.
- `index` is the row's 0-based position (for `dialog`, that of the row being removed). All five editors number a row the same way, so there is no `number` prop or argument: each copy function and `children` call the editor's own `format.format(index + 1)`, and the shell formats nothing. Counter strings are passed formatted as today (decision 3). `headingId` is the id of the row's `h3` (true-false names its radios with it).
- `status` absent means no status region: numeric and sort must not gain a `role="status"`.
- Add and remove state changes stay in the editor (the test editor clears its note, true-false drops notes, numeric writes `latest`).

### 3. Difference table: what each editor passes

This table is the guard against a hidden behaviour change. A value here must not change.

| Aspect | test | numeric | true-false | reorder | sort |
|---|---|---|---|---|---|
| min-max rows | 1-25 (options 2-10 stay in the editor) | 1-25 | 1-25 | 1-25 | 2-10 |
| key prefix | `items.test` | `items.numeric` | `items.trueFalse` | `items.reorder` | `items.sort` |
| heading / Remove for | `questionHeading` / `removeQuestionFor` | same | `statementHeading` / `removeStatementFor` | `entryHeading` / `removeEntryFor` | `columnHeading` / `removeColumnFor` |
| dialog body in this PR | new accurate text with `{{number}}` | unchanged, no number (O1) | unchanged, `{{number}}` | unchanged, `{{number}}` | unchanged, `{{number}}` |
| counters | one, `Intl` preformatted | one, preformatted | one, `{{count, number}}` | entries, then total units | columns, then total words |
| hint values | `Intl` preformatted | preformatted | `{{min, number}}` | none | none |
| over-limit counter | none | none | none | total: danger and `AlertIcon` | total: danger and `AlertIcon` |
| focus after Add | new row `text` | `text` | `text` | `text` | `title` |
| scroll after Add (`scrollIntoView({block: 'nearest'})`) | no | no | no | yes | yes |
| focus after confirmed remove | row at the same index, else the previous: `text` | `text` | `text` | `text` | `title` |
| fallback on cancel when the opener is gone | first `textarea` | `textarea` | `textarea` | `textarea` | `input` |
| status region | yes (kept notice) | none | yes | yes | none |
| group `aria-describedby` | the no-correct note | none | none | none | none |
| `ol` events | none | blur, composition | none | focus, pointerdown, keydown | focus, pointerdown, keydown |
| before the list | none | none | the setting (checkbox and hint) | the mode group | none |
| list-end gap | `--space-group` | `--space-group` | `--space-group` | `--space-group` | `--space-adjacent` |
| head/block extra class | none | none | none | scroll margins | field scroll margin |

Identical in all five and owned by the shell: Up disabled first, Down disabled last, Remove disabled at `rows.length <= min`, Add disabled at `rows.length >= max` (native `disabled`, a stored list over the maximum is not truncated and reads "26 of 25"); Cancel, Escape and close return focus to the opener; a moved row keeps focus on the same button, except "Down" at position 0 and "Up" at the last; fieldset, legend, `aria-describedby` hint, group `aria-labelledby` the row's `h3`.

### 4. Effect order and state

- Each editor calls `useRowFocus` where its two focus effects stand today, so the order of effects is unchanged: the passive focus effect (remove, move) after the check registration, the layout effect (Add) after it, and numeric's caret layout effect after that. The shell component adds no effect of its own.
- `focusAfter` is called by every `change()` (with `null` when there is no target), as `focusNext.current` is set today; `focusAdded` is called before `change()` on Add.
- `register` keeps making a new callback each render, as today. Numeric's `numberFieldOf` and `editNumber` read controls through `element(name)`.
- `removing` stays `useState` in each editor and its resync sets it to `null`: ids are reused by position, so a dialog over old rows would remove the wrong row.

### 5. CSS split (O5)

The shell owns: `.group`, `.legend`, `.body`, `.hint`, `.rows` (and `:empty`), `.row`, `.row + .row`, `.block`, `.head`, `.heading` (with `text-wrap: balance` in all five, no change on one line), `.actions`, `.listEnd` and its adjacent variant, `.addRow`, `.counter`, `.over`. `.counter` is `inline-flex` with `gap: var(--space-inline)`; a counter with text only looks the same, so only reorder's total counter changes.

Each editor keeps its row content:

| Editor | Keeps |
|---|---|
| test | `.multiple`, `.note`, `.options` and its grid rules, and its own `.addRow`, `.buttons`, `.counter` for the options |
| numeric | `.fields`, `.grid` and the container query |
| true-false | `.hint` (the setting hint), `.setting`, `.answer*`, `.radios` |
| reorder | `.hint` (mode instruction), `.modeGroup`, `.mode*`, `.radios`, `.units`, `.chips`, `.chip*`, `.count`, `.over`, `.hidden`, `.messages`, the `.head` scroll margin and the `.block` field scroll margin |
| sort | `.words`, `.count`, `.over`, the `.block` field scroll margin |

Alternative: the shell takes a class map from each editor. Tests would stay unchanged, but about 450 duplicate CSS lines would stay and the issue's "once" would not be met.

### 6. Shared mapper helpers (O7)

`generic`, `addOnce` and `firstCode(codes, ownCodes)` move to `messageHelpers.ts`. Each editor passes its own code list (test, numeric, true-false: `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`; reorder, sort: also `TOO_SHORT`, in their order). Paths, codes, `Message.values` types and placement stay in each `messages.ts`. The messages tests stay byte-identical.

### 7. What stays in each editor

Row content, the id reuse (`withIds`, the shapes differ), the resync compare and what it resets, `registerCheck`, the snapshot and `latest`, `shown`/`flags`/`fixed`, announcements, the reveal-the-message code of reorder and sort, `limits.ts`, `messages.ts`, and the add, remove and move state changes.

### 8. Small slips

- Test dialog body (O3): `items.test.removeDialog.body` in `en.json` and `ru.json`, with `{{number}}`, the value the title already gets.
- Reorder: `.count` `gap: var(--space-inline)` (the counter comes with the shell); `.chip { align-items: flex-start }` and `.chip > svg { flex: none; margin-top: calc((var(--text-base) * var(--line-height) - var(--icon-size-small)) / 2) }`, as `wordBox/Editor.module.css`. No scenario states these measures (O6).
- `items/test/entry.tsx`: drop the `useLayoutEffect` on `errors`, its comment, the `view` ref and the import, none used elsewhere. `ui/AnswerFrame.tsx` reads `offsetHeight`, focuses the marked unit and scrolls it into view. web-item-test R5-S9 covers the focus (`e2e/itemTestAnswer.spec.ts`, run on `phone-safari` too, since the difference can only show on WebKit).

### 9. Existing tests

No expected value changes except the two body texts of `items/test/Editor.test.tsx`, and one assertion is added there (below). The only files that change, and how:

| File (under `items/`) | Change |
|---|---|
| `test/Editor.test.tsx` | import of the shell's classes (`rowStyles`); the group hint and question counter class; the two dialog body strings (en, ru) and the added raw-text assertion |
| `numeric/Editor.test.tsx` | import; the hint class |
| `true-false/Editor.test.tsx` | import; the group hint and statement counter class |
| `reorder/Editor.test.tsx` | import; `css` reads the editor's and the shell's CSS files; the classes now owned by the shell (`hint` of the group, `block`, `head`, `counter`, `over` of the total counter, `listEnd`) |
| `sort/Editor.test.tsx` | import; `css` reads both files; the same shell classes |

`css` holds both files joined, so a negative assertion (no container query, no width media query, no raw length) still covers the editor's file and also covers the shell's.

Every use of a shell-owned class reads `rowStyles`, in helpers (`counters()`, `listLines`) and in negative assertions too. A negative assertion left on the editor's module would pass vacuously (Vitest's CSS-module proxy returns a name for any key, and the editor keeps its own `.over` for `.count`), so the tests would not show it. These move to the shell's class:

- `reorder/Editor.test.tsx` about lines 607 and 1762: `not.toContain(styles.over)` on the total counter becomes `rowStyles.over`; about line 1795, the `toBeNull` query on `styles.listEnd` becomes `rowStyles.listEnd`.
- `sort/Editor.test.tsx` about lines 525, 542 and 1573: `not.toContain(styles.over)` on the total counter becomes `rowStyles.over`; the `listLines()` equals `[]` assertions (about lines 1598, 1907, 2097) follow their helper.

The other negative class assertions name row-content classes (`chipOver`, `over` of `.count`) and stay on the editor's module.

Two more places need more than an import or path change, because of O5's CSS ownership. Each keeps the expected values and the strength:

1. `test/Editor.test.tsx` (about line 638): one loop asserts `styles.counter` for both the question counter and the option counter, which now come from two modules; it becomes two class expectations, one per module.
2. `reorder/Editor.test.tsx` (about lines 503-506) and `sort/Editor.test.tsx` (about lines 457-460): the CSS-text patterns name `.entry + .entry` and `.column + .column`; the selector name in the pattern becomes `.row + .row`, the declarations unchanged.

One assertion gets stricter: in R1-S11 the line `getByText(body)` (`items/test/Editor.test.tsx:1092`) becomes `getByText(body, { normalizer: (s) => s })`, with U+00A0 in the expected `ru` string. The default normalizer turns U+00A0 of the DOM, but not of the expected string, into a space, so the old line would fail on the right text; without it the raw text is compared and the no-break space is proven.

The messages, entry, preview and other test files, and the e2e specs (they use roles and names), do not change.

## Risks / Trade-offs

- [`scrollIntoView` given to every editor] → the flag is per editor (decision 3); unit test in `RowList.test.tsx`; live check.
- [An empty status region for numeric or sort would make `getByRole('status')` match two] → no `status` prop, no region; unit test.
- [`removing` without the resync reset removes the wrong row after "Load saved version"] → it stays in the editor with the reset.
- [A number formatted differently] → the shell formats nothing; it gets strings.
- [#863 edits `ru.json` and `reorder/Editor.test.tsx`] → merge `main`; the new body already has U+00A0.
- [One large PR: about +900 / -1700 lines] → one commit per editor after the shell, the slips separately.

## Migration Plan

Static frontend deploy; no data change. Rollback is a revert.

## UI design

### Screens touched

The teacher's lesson page `/teacher/courses/:courseId/lessons/:lessonId` with an item of each of the five types selected (the editor). The student's lesson page with a multiple choice item (no visual change).

### Layout (desktop and 360 px)

Unchanged at both widths: fieldset, hint, the optional setting or mode group, rows `--space-section` apart with a `--color-divider` edge, the Add row, the list lines. At 360 the row head wraps under the heading; no horizontal scroll.

### States per screen

Empty, filled, at the limits, error, loading, disabled and success are those of today in all five editors. The only differences: the body of the test editor's "Remove question n?" dialog, the reorder over-limit count line and total counter, and the reorder wrapped over-limit chip.

### Copy (i18n keys and text)

One key changes, `items.test.removeDialog.body`:

| | Text |
|---|---|
| en | Question {{number}} and its options are removed from the editor. The item changes when you save. |
| ru | Вопрос {{number}} и его варианты удаляются из редактора. Задание изменится, когда вы сохраните. (U+00A0 after «и») |

### A11y (focus order, keyboard, aria-*)

Unchanged: the same tab order, group and control names, `aria-describedby`, the dialog's first focus on "Keep ...", the focus after Add, remove, move and cancel (decision 3).

### Components and tokens

Existing `ui/` components; the new `items/rowList` composes them. No new, changed or removed token, radius, shadow or dependency (M3).

### Visual plan per screen and state

All five editors, desktop 1280 and 360 px, every state (empty, filled, at limits, error):

- Hierarchy unchanged: primary the typed field(s) of a row; secondary the h3 row head; tertiary muted word buttons, hint, counters. The footer's "Save" stays the only primary.
- Layout unchanged: fieldset, hint, optional setting/mode, rows `--space-section` apart with `--color-divider`, Add row, list lines. Heads wrap under the heading at 360.
- Tokens: no new, changed or removed token. Components: existing `ui/` ones; new `items/rowList` composes them.
- Copy and a11y unchanged except the test dialog body.

Test editor, "Remove question n?" dialog: same title, buttons, focus; body is two sentences that name the number and say the item changes on save; wraps inside `--dialog-width`.
Reorder, over-limit count line and total counter: `gap: var(--space-inline)`, so the text starts where the error lines' text starts.
Reorder, over-limit chip wrapped to two lines: icon on the first line (`align-items: flex-start`, `.chip > svg` margin-top).
Test View (student): no visual change; effect removed.

### Live-check items

Route for all: `/teacher/courses/:courseId/lessons/:lessonId` with the item selected, role teacher (an item of each of the five types).

- 360 px, `en` and `ru`: head wraps, Add row and counters, dialog; five editors. Reason: phone is not shot.
- 1280 and 360, `ru`: test dialog body (wrapping of the longer text). Reason: other locale.
- Reorder and sort, Add at a scrolled pane and a phone: the new field is not under the sticky footer; test, numeric and true-false Add as before. Reason: scroll is not visible in a shot.
- All five, keyboard: Add, Up/Down at both ends, Remove then Escape, Remove then confirm. Reason: focus behaviour, no look change.
- Student lesson page `/student/courses/:courseId/lessons/:lessonId` on Safari, role student, state: a saved multiple choice item whose answer gets a 400 (the teacher changes a question after the student's page loaded), Send: the first marked question scrolls into view. Reason: WebKit behaviour, no look change.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins.

- "the change's spec > design code > `project-rules.md` > `visual-criteria.md` > vendored sources" (index.md#Precedence)
- "All colours, fonts, sizes, spacing, radii and shadows are tokens" (project-rules.md#Base rules)
- "Reuse an existing token first; add a new token only when none fits, as a role-named token" (project-rules.md#Resolved conflicts, C3)
- "Buttons never touch fields, cards or each other." (project-rules.md#Base rules)
- "`--space-adjacent` | parts of one thing"; "`--space-inline` | siblings on one line: words, chips, a control and its note"; "`--space-group` | inside a group" (design-code.md#Tokens/Space (named by role))
- "Parents lay children out with `gap`; components do not carry outer margins." (design-code.md#Space and shape)
- "Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`. Numbers in columns and counters use `font-variant-numeric: tabular-nums`." (design-code.md#Type)
- "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute" (design-code.md#Space and shape)
- "an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`." (design-code.md#States)
- "The icon is aligned to the first text line." (design-code.md#Components/Banner)
- "Edit actions on part and item heads (Rename, Up, Down, Delete) are words only, in muted text colour"; "Their icon is `plus`." for repeated create actions (design-code.md#Buttons, icons and tooltips/Button roles)
- "The safe choice comes first ... First focus skips the head close button and goes to ... the safe choice when there are no fields." (design-code.md#Components/Dialog)
- "When the pressed control disappears, focus moves to a named target, never to `<body>`" (design-code.md#Accessibility, the "Focus after actions" bullet)
- "At 360 every page fits without horizontal scroll" (design-code.md#Layout and screens)
- "UI copy is neutral, sentence case, second person, no apologies" (design-code.md#Copy and languages)
- "Always write ё"; "Verb forms: action buttons are verbs in the infinitive" (design-code.md#Copy and languages)
- "An action keeps the same name through the whole flow" (frontend-design-copy.md#Writing in the interface)
- "Say what went wrong and how to fix it"; "Let each piece of text do exactly one job." (frontend-design-copy.md#Writing in the interface)
- "Destructive actions need a confirmation in a native `<dialog>`" (checklist.md#Navigation & State)
- "Are body lines shorter than about 80 characters" (visual-criteria.md#3. Type scale) - the hint cap is deferred (M2).
- "Promote genuinely reusable values to tokens; do not create an abstraction for one local exception." (visual-passes.md#Polish)
- "Each keeps the incumbent visual world, content and behaviour, and touches only the named target." (visual-passes.md, introduction)
- "New UI built in a change meets these rules and WCAG 2.2 AA." (project-rules.md#Base rules)

### Shot list (desktop 1280x800, `en`)

| Shot | What | Reason |
|---|---|---|
| 1-5 | full screens, before and after: test, numeric, true-false, reorder, sort, each with two rows | no regression of the shell, one per editor |
| C1 | test remove dialog, before and after | copy changes |
| C2 | reorder entry with more than 25 units: count line, before and after | gap |
| C3 | reorder total counter over 200, before and after | gap |
| C4 | reorder wrapped chip over 100 characters, before and after | icon |
| C5 | sort, list-level error under "Add column" (a stubbed 400 on Save for `payload.columns`), before and after | the adjacent list-end gap |
| C6 | multiple choice, list-level error under "Add question" (a stubbed 400 on Save for `payload.questions`), before and after | the group list-end gap |
| C7 | multiple choice with one question (the list at its minimum, "Remove question" disabled), before and after | a moved disabled state |
