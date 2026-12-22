# Design

## Context

See proposal.md for the decisions (L1 to L13 and M1 to M6, decided by the main agent on the engineer's delegation). The sibling #531 (PR #824, `ui-item-dropdown-answer`) adds the optional `check(value, content)` hook to the registry entry and to `AnswerFrame.submit` (web-student-content R4-S18); this change only uses it; PR #824 is merged (bc526ec9) and merged into this branch in fcfa1c11, so the frame (`frontend/src/ui/AnswerFrame.tsx`), the registry's `check` and web-student-content R4-S18 are read here as they are on `main`. On `main` (before this change) the matching entry (`frontend/src/items/matching/entry.tsx`) has a `View` with local state (`made`: left index, right text, number; and `pending`) that ignores `answer`, `onAnswer`, `disabled` and `errors`, no `AnswerResult`, no `answerBody`. The backend contract is built (item-matching R3; answers R2, R8, R9): `PUT .../items/<itemId>/answer` with `{answer: [right text | null per left item]}` in the stored left order, which is the left order of the student view; `null` is accepted and checked wrong; a repeated right text is 400 at the later `answer[i]` INVALID_FORMAT, an unknown text INVALID_FORMAT, a non-string INVALID_TYPE; a missing, non-array or wrong-length `answer` is 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG); the result is only `correct` or `wrong`; the answers read has `answer`, `marks` (one per left item) and `acceptedAnswers` (`[[its right text]]` for every unit), taken from the snapshot at the send, and `itemChanged`.

## Goals / Non-Goals

- Goals: a student pairs every left item, presses the existing "Send" and reads the result per left item; after a reload the stored pairs and the result are there; unpaired items are caught before the request, each at its own item.
- Non-goals: see proposal.md "Out of scope". No backend, API, frame or token change.

## Decisions

1. **The answer value is `(string | null)[]`** by left index: the right text paired with that left item, `null` if unpaired. The entry has no `answerBody`: the default body `{answer: value}` carries it. The View keeps its internal pairs as left index and right text and converts at the edge.
2. **The controlled View.** With `onAnswer` it shows the pairs derived from `answer` (a text that is not among the right items, not a string, or repeated by a later left item leaves its left item unpaired; extras ignored, missing as `null`), keeps no pairs of its own, and reports the fitted array through `onAnswer` on mount and when the left count changes, only when `answer` does not already fit (the dropdown's `fitsAlready`, `latest` ref and `lastPick` guard on `main` are the model: a stored answer that fits causes no call; so a first Send never posts `{answer: undefined}` and a press made before the report effect is not overwritten by the old answer). Without `onAnswer` it keeps its own state exactly as R3 says (the previews, the lesson preview page). `disabled` disables every item natively; `errors` (codes by left index) marks the items.
3. **Pair numbers.** The number of a pair is View state, not part of the answer. A pair that arrives from outside (mount, reload, a changed `answer` that is not the echo of the View's own report) is numbered densely in left order: the k-th paired left item is pair k, on both items. Pairs made by presses take the lowest free number (R3-S4 unchanged). The mechanism (comparing the incoming `answer` with the last array the View reported) is the implementer's; the View's live region writes nothing for a change from outside (L11).
4. **Vanished items (M6).** A stored pair whose right text is not among the current right items, or whose left index is not below the current left count, is dropped by the View (the item shows unpaired, no message until Send); a pending pick whose item vanished is dropped as R3 already does. The View never reports a drop through a message.
5. **The client check.** The entry gets `check(value, content)`: it returns `{i: ["REQUIRED"]}` for every left item `i` whose value is `null`, is not a right text of the content, or repeats an earlier unit's text (the later unit is marked), else nothing, and never throws (also for content with no left item). The extra cases (a text that is gone, a repeat) are routine decision OR1 (proposal): they cannot come from the View after its mount report, but a body the backend refuses at `answer[i]` is never posted. `AnswerFrame.submit` calls it as web-student-content R4-S18 says; the pending pick is not part of `value`, so it never matters. The code `REQUIRED` is the View's key for "unpaired", never shown through `fieldErrors`.
6. **Marking (M1).** A left item with an error code gets `aria-invalid="true"`, `aria-describedby` naming its message(s) and the `--border-width-strong` `--color-danger-text` border with the padding reduced by one border width, on its native `<button>`, no `role` change. The frame focuses the first `[aria-invalid="true"]` in the form (R4-S18), which is the first marked left item in document order, since the left list comes first. ARIA 1.2 deprecates `aria-invalid` on role `button`; the message is reachable through `aria-describedby` and the state is never colour alone (border weight and message with icon); live check LC7.
7. **Messages (M2, L4, L5).** The message stands inside the item's `<li>`, under the button, with the look of `FieldError` (alert icon, `--text-small`, danger text), no `role="alert"`. `REQUIRED` gives "Pair this item." (also for a text that is gone or repeated); INVALID_FORMAT, INVALID_TYPE and a code with no `fieldErrors.<code>` text give the tailored not-valid text; other codes give the `fieldErrors.<code>` text alone. The View keeps a record of the left items whose pair changed since `errors` last changed and hides the mark and message of those items; it resets the record in the render that receives a new `errors` value (its identity, not different content), derived during render and never in an effect (the frame's layout effect reads `[aria-invalid="true"]` in the commit that applies the errors). Making an item pending is not a change of its pair. The frame clears the errors at the next send. The distance from the bottom of a message to the top of the next item in its list is `--space-group` in total: it replaces the list's `--space-inline` gap for that item and is not added to it (OR2; a browser test asserts that one value); the message itself stays `--space-inline` below its button, so the focus ring of the button is not touched.
8. **The result (M4, M6, L6).** `AnswerResult` renders an `<ol aria-label>` of one row per left item from `content`, `answer`, `marks`, `acceptedAnswers` and `lang`; it returns `null` only when `marks`, `acceptedAnswers` and `answer` are not arrays of the current left count, or a mark is not `correct`/`wrong`, or an accepted list is not a list of strings (R6-S4); an `answer` element that is not a string is not a reason: that row shows "Not paired". Each row: the mark icon (`RightIcon` or `WrongIcon`, small, `aria-hidden`) plus a visually hidden word (`studentLesson.result.correct`/`wrong`), the left text of the current content in weight 600, then "Your match: <answer[i]>" or "Not paired" for a non-string `answer[i]`, and for a wrong mark the muted "Right answer: <acceptedAnswers[i][0]>". The left text, the stored text and the right answer go through `PlainText` (a text node in a span with the content `lang`, none when `lang` is `''`), so the rows follow the formulas of #235 where the `View` does. Stacked lines, `overflow-wrap: anywhere`, never clamped (L12). The View's buttons get no marks (M4).
9. **Pending and busy (M5, L10).** `check` and the body ignore the pending pick; the View leaves it as it is. A Send that passes `check` has no pending pick (a matching item has as many right items as left items, so with every left item paired every right item is paired), so a pick meets a Send only when `check` fails, and meets `disabled` only in a component test of the View given `disabled`. While `disabled` every item button is natively `disabled` (`--opacity-disabled`, `cursor: not-allowed`, no hover change) and keeps its badge; an unpaired item keeps `aria-pressed` (a pending one `"true"`), a paired item has no `aria-pressed` attribute. A button both pending and marked (only a left item can be marked) keeps the `--color-accent-subtle` fill and takes the danger border colour (the rule for `[aria-invalid='true']` follows the rule for `[aria-pressed='true']` in the CSS). The items stay `type="button"`: no key handler, so Enter never submits.
10. **Live regions (L11).** The View's hidden polite region speaks on presses only; the frame's `LiveStatus` is written after the re-read; the check path writes nothing. Nothing is written when pairs change from outside.
11. **Copied CSS (L8).** `.messages` (per item here), `.result`, `.row`, `.rowBody`, `.rightAnswer`, `.visuallyHidden`, `.rightMark`, `.wrongMark` go into `frontend/src/items/matching/entry.module.css` with the token values of `frontend/src/items/dropdown/entry.module.css` (as merged by PR #824), plus `.item:disabled` and `.item[aria-invalid='true']`; issue #825 extracts shared rows later. Two points differ from a plain copy. The existing rule `.item:not([aria-pressed='true']):hover` (specificity 0,3,0) outranks `.item[aria-invalid='true']` and `.item:disabled` (0,2,0), so a hovered marked item would lose its danger border and a hovered disabled item would change border: the new rules must outrank it (exclude `[aria-invalid='true']` and `:disabled` in the hover rule as `Field.module.css` does, or raise the specificity; the mechanism is the implementer's), so that a marked item keeps its danger border under a hover and a disabled item has no hover change (R5-S3, R5-S5, R5-S9; computed styles in a browser test, tasks 4.1 and 4.2). And `.result` puts `--space-group` between rows (the dropdown's `--space-adjacent` fits its one- or two-line rows), while the lines inside a row stay at most `--space-adjacent` apart (OR3).
12. **Parallel work.** PR #824 and PR #818 (ui-item-word-box) are merged into `main` and into this branch (fcfa1c11, a plain merge that touched no file of this change); they touched `frontend/src/items/registry.ts` and the `en` and `ru` json files, with no spec overlap (this change modifies only `web-item-matching`).

## Risks / Trade-offs

- **R-a (itemChanged edge, L6).** Marks and `acceptedAnswers` come from the snapshot at the send, while the left text of a row and the View's pairs come from the current content. After the teacher reorders or rewords pairs (`itemChanged` true) row `i` can show a left text other than the one its mark was made for, and a stored right text that still exists can now belong to another pair. The backend sends no old texts and `AnswerResultProps` has no `itemChanged`, so only the note above the result warns. "Your match" is the stored text, so it stays truthful. To be reported in the PR; undo in proposal L6.
- **R-b (focus on a disabled item).** A button that has focus when it becomes disabled loses it. The frame restores focus to the control that had it only once that control is enabled (`busy` and `restore` change in one batch), else to "Send". R5-S5 proves the item case with a submit dispatched in code, and LC6 the keyboard.
- **R-c (aria-invalid on a button, M1).** ARIA 1.2 deprecates it on this role; some screen readers may not read it, or read "invalid" without context. The message is read through `aria-describedby` on focus, so the information survives; LC7.
- **R-d (pending and marked).** Both use `--border-width-strong`; the cascade picks one border colour (danger) and keeps the pending fill, so "selected" (fill and `aria-pressed`) and "invalid" (border and message) differ in kind; R5-S3 and the marked crops of shot 5 prove it.
- **R-e (25 messages).** 25 unpaired items give 25 message lines; rows of 25 wrong pairs are 75 lines. Rare; R5-S8 and R6-S7 prove they wrap at 360.
- **R-f (numbers from outside).** The View's numbers are local; it must tell its own `onAnswer` echo from a change from outside, or a press would renumber the pairs, or a reload would speak "Pair 1: ...". R5-S1, R6-S5 prove it.
- **R-g (the dependency).** The code phase uses the `check` hook, `AnswerFrame` and the registry type as they are on `main` (PR #824, merged); a later change of them by another PR is followed by a merge of `origin/main`.

## Migration Plan

None: no migration, no data change.

## Tests

The existing test files this change may edit, each only as a run decision checked by a fresh test-diff `reviewer` in the code phase, and each edit keeps or strengthens its THEN, never weakens it:
- `frontend/src/items/matching/entry.test.tsx`: the R1-S1 lines 81-83 ("and it has no AnswerResult and no answerBody": `expect(entry.AnswerResult).toBeUndefined()` and the `answerBody` line) become "has an `AnswerResult` and a `check`, no `answerBody`"; new cases for the `View` and the `AnswerResult` may go here or in new files `ControlledView.test.tsx` and `AnswerResult.test.tsx` next to it.
- `frontend/src/items/matching/StudentPage.test.tsx`: the R4-S6 test (title kept, "no Send button") is rewritten to the new scenario: the form, the lists in the received order and one "Send"; its "there is no Send button" assertion is replaced, not dropped.
- `frontend/src/items/matching/Preview.test.tsx` and `View` cases in the matching tests: only if a case reads the old `View` (none expected; the uncontrolled mode is unchanged).
- `frontend/src/pages/StudentLessonPage.test.tsx` (new cases for the matching item over the frame), `frontend/src/ui/AnswerResultItem.test.tsx` and `frontend/src/pages/StudentResultsPage.test.tsx` (a new case each for R6-S8, only if the existing ones do not cover a matching item).
- `frontend/e2e/itemMatching.spec.ts`: its R3-S7 test "the focus ring of an item is whole on the student page" (line about 1554) runs on the student page, where the item becomes a form with "Send"; run it first and edit only what the new structure forces, keeping every assertion. The new real-backend tests go in a new `frontend/e2e/itemMatchingAnswer.spec.ts` (titles `[web-item-matching/R5-S<n>]` and `[web-item-matching/R6-S<n>]`, taking the seeding helpers of `itemMatching.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts`).

The files that must not change: `frontend/src/ui/AnswerFrame.tsx`; `frontend/src/items/registry.ts` (it already has `check?` from PR #824); `openspec/specs/web-student-content/spec.md` and no delta of it; the gap-fill and dropdown code and tests (`frontend/src/items/gapFill/*`, `frontend/src/items/dropdown/*`, `frontend/e2e/itemGapFill.spec.ts`, `frontend/e2e/itemDropdown.spec.ts`, `frontend/e2e/itemDropdownAnswer.spec.ts` and the gap-fill cases of `frontend/e2e/studentLesson.spec.ts`); `.agents/design/`. A gap-fill or dropdown test that fails after the change is a bug in the change, not in the test. Every scenario of the delta has one test, with `[<scenario ID>]` at the start of its title.

## UI design

### Screens touched

- The student lesson page `/student/courses/<courseId>/lessons/<lessonId>`: the matching item becomes an answer form (the `View` with its two lists, the per-item messages, the banner, "Send", the item result line, the rows and the itemChanged note).
- The teacher's results page (`/courses/<courseId>/students/<studentId>/lessons/<lessonId>`): the matching item's rows appear through `AnswerResultItem`; no page code changes.
- Not changed: the editor, the previews, the lesson preview page (local `View`, no Send), the course and lesson lists.

### Layout (desktop and 360 px)

Unchanged page: one reading column (`--reading-width`), `--text-reading` on `--line-height-reading`. Order inside the item: title (h3, if any), the hint, the two lists, the banner, the send row, the result block (note, item result, rows). Lists side by side from 28rem of the View's width, stacked below (R3-S6); gaps inside the item `--space-group`, the send row to the result `--space-block`. "Send" is natural width at 1280 and full width below 64rem. A message stands inside its item's list entry, `--space-inline` below the button; from the bottom of the message to the top of the next item the distance is `--space-group` in total (it replaces the list gap there, not added to it). Result rows stand `--space-group` apart, with no gap between the lines of a row.

```
 wide (1280)                                   narrow (360)
+---------------------------------------+   +---------------------------+
| Select an item, then its match...     |   | Select an item, then ...  |
| Items            Matches              |   | Items                     |
| [1 apple     ]   [1 яблоко   ]        |   | [1 apple               ]  |
| [  dog       ]   [  собака   ]        |   | [  dog  (marked)       ]  |
| (!) Pair this item.                   |   | (!) Pair this item.       |
| [ Send ]                              |   | Matches                   |
| (x) Not correct                       |   | [1 яблоко              ]  |
| (ok) apple                            |   | [ Send (full width)     ] |
|      Your match: яблоко               |   | (x) Not correct           |
| (x)  dog                              |   | (x) dog                   |
|      Not paired                       |   |     Not paired            |
|      Right answer: собака             |   |     Right answer: собака  |
+---------------------------------------+   +---------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Unanswered: no item paired, "Send" enabled, no result block. A corrupt content with no left item (only a corrupt payload reaches it; the entry now has an `AnswerResult`, so the frame draws the form): the `View`'s muted empty line, then "Send" under it; `check` returns nothing and Send posts `{answer: []}` (`ChoiceAnswerBody.validate` gives no count error for an item of 0 units); the frame's flow applies to whatever the response is (a 200 is read back; a 400 at `answer` is the banner with "Reload"; R5-S7). Accepted, not hidden: the frame is untouched.
- Pending pick: unchanged R3-S7 look; Send does not change it.
- Check failed (client): every unpaired left item has the strong danger border, `aria-invalid`, `aria-describedby` and its message under it; focus on the first marked item; "Send" idle and enabled; no banner, no request.
- 400 at items: the same markup with the 400's messages; focus on the first marked item; the pairs stay. 400 at `answer`: the frame's danger banner with "Reload", no item marked.
- Busy: every item natively disabled, `--opacity-disabled`, `cursor: not-allowed`; "Send" disabled, "Sending…" at its kept width; the old result block `aria-busy` and not dimmed.
- Held (answers read failed): items and "Send" natively disabled, no busy label.
- Success: the result block under "Send" (the frame renders the note as the first child of the block, above the item result line): the note when `itemChanged`, the item result line (icon and word), the `<ol>` of rows; the lists stay editable and hold the stored pairs; rows, marks and line do not change until the next send is read back.
- Re-read failed, the other banners and the not-available state: as web-student-content R4-S9, R4-S12, R4-S13 say.

### Copy (i18n keys and text)

See the "Copy" section below. Neutral tone, sentence case; Russian is a draft the engineer has not read.

### A11y (focus order, keyboard, aria-*)

- Tab order: the left items in order, the right items, then "Send"; messages, rows and the live regions are no tab stops. Enter and Space on an item act as a press (native button, no key handler of the page); Escape does nothing of the page's.
- A marked item has `aria-invalid="true"` and `aria-describedby` naming its message; the messages have no `role="alert"` (the item reads its description once on focus). Focus goes to the first marked item by the frame's unit focus; after a request it returns to the control that had it, else "Send".
- Rows: the mark icon `aria-hidden` with the hidden word; the visible word is the item result line, announced by the frame's live region. The stored text and the right answer carry the content `lang`.

### Components and tokens (reused or new)

Reused: `FieldError` (message rows), `ResultLine`, `StatusMessage` (the note), `Button`, `LiveStatus`, the icons `alert`, `right`, `wrong`, `info`. New components: none. New tokens: none (every value exists in `tokens.css`). Changed: the copied CSS in `frontend/src/items/matching/entry.module.css` (`.messages`/`.result`/`.row`/`.rightAnswer`/`.visuallyHidden`, plus `.item:disabled` and `.item[aria-invalid='true']`).

### Visual plan per screen and state

Hierarchy in every state: primary the two lists (the pairing task); secondary "Send" and the item result line; tertiary hint, messages, rows' muted lines. Tokens: all existing; new tokens: none. Density: the twin's reading density; no cards or dividers added.
1. Idle (en, ru): hint line (`--text-small`, muted), "Items" and "Matches" lists (`.item`: `--color-surface`, `--color-control-border`, `--radius`, `--text-reading`, min `--control-height`), side by side from 28rem of the View's width, `--space-section` apart, items `--space-inline` apart; "Send" (primary) `--space-group` below; no result block.
2. Pending pick: unchanged R3-S7 look (`--color-accent-subtle` fill, `--border-width-strong` `--color-accent` border, padding minus one border width); Send does not change it.
3. Partly paired, Send pressed: every unpaired left item gets the `--border-width-strong` `--color-danger-text` border (padding minus one border width, text does not move), `aria-invalid`, `aria-describedby`; under it, `--space-inline` below, the message: `AlertIcon` at `--icon-size-small` + "Pair this item." in `--text-small` danger text, inset `--space-group`, with `--space-group` in total from its bottom to the top of the next item (the message belongs to its button, the next item is a new group); focus ring (`--border-width-strong`, `--focus-offset`) on the first marked left item; no banner, no live write, "Send" enabled, paired items keep badges; under a hover a marked item keeps its danger border.
4. A message clears when that item's pair changes: the item returns to the idle (or pending) look and its message line disappears; the other marked items stay marked; the next Send checks all again. The list height changes by one line: expected, no animation.
5. Busy and held: every item natively disabled (`--opacity-disabled`, `cursor: not-allowed`, hover border off), badges kept; "Send" disabled, "Sending…" at its reserved width; the old result block `aria-busy`, not dimmed; focus returns to the pressed item, else "Send".
6. 400 at `answer[i]`: as 3 with the 400's texts; the codes `INVALID_FORMAT`, `INVALID_TYPE` and an unknown one read "This match is not valid. Reload the lesson and pair this item again."; a code at `answer` is the frame's banner with "Reload" and no marked item.
7. Result correct: `--space-block` under "Send" (the frame's margin): the item line "Correct" (`right`, `--color-success-text`, 600) and an `<ol>` row per left item: `right` icon (hidden word "Correct"), the left text (600), "Your match: <text>"; no right-answer line; lists still editable.
8. Result wrong: item line "Not correct" (`wrong`, `--color-danger-text`); correct rows as 7; wrong rows `wrong` icon, left text (600), "Your match: <text>" or "Not paired", then "Right answer: <right>" muted at `--text-base`; rows `--space-group` apart, lines in a row at the line-height with no gap (a row of three lines needs a clear boundary; refactoring-ui.md#2), `overflow-wrap: anywhere`, texts in `lang` spans (no attribute when `lang` is `''`); the student changes pairs, rows stay until the next send is read back.
9. After a reload: stored pairs drawn (badges 1..k in left order), no message, no pending pick, no announcement; the result block as stored.
10. `itemChanged`: the neutral note (`info`, `role="status"`) above the item line; pairs with a vanished item dropped (the left item unpaired, no mark); rows only when the arrays line up.
11. 360 px: lists stacked ("Items" above "Matches", R3-S6), items and messages full width and wrapping, "Send" full width below 64rem, rows one column; Russian wraps the same way (no fixed width).
Left out of this plan: the editor, the previews, the lesson preview page (local View, no Send), the teacher's results page except the rows (LC13).

### Live-check items

Route `/student/courses/<c>/lessons/<l>` as Student A unless noted; a course with a matching item of 4 pairs (one pair with 100-letter sides, no space) and a second of 25 pairs; real backend; `en` and `ru` unless noted. The ids LC1 to LC13 are the researcher's L1 to L13, renamed so they do not clash with the decision ids L1 to L13 of proposal.md.
- LC1. 360, en and ru: idle with the stacked lists, "Send" full width, no horizontal scroll (phone; not a shot).
- LC2. 360: Send with two unpaired: messages under their items, focus on the first, not hidden by the tab bar, ring not clipped by the message below (phone, focus).
- LC3. 360: 25 pairs unpaired and 100-letter sides: 25 messages wrap, no overflow (extreme content).
- LC4. 360, ru: a wrong result: the three row lines and «Правильный ответ: ...» wrap whole, the 100-letter text shown whole (locale, phone).
- LC5. 1280, ru: «Отправка…» keeps the button width; message and row wrap; the side-by-side lists keep the container query at the View's width (locale).
- LC6. Keyboard: Tab through the left list, then the right, then Send; Enter and Space on items; Send with unpaired items focuses the first marked item; focus returns after a send to the control that had it (keyboard).
- LC7. Screen reader (VoiceOver, NVDA): focus on a marked item reads name, state and "Pair this item.", and the check records whether `aria-invalid` on a button is announced as invalid or that at least the described message is read on focus (M1, R-c); the View announces presses once; after Send the result word once, also for an identical second result; a reload speaks nothing about pairs.
- LC8. Two sessions: the teacher rewords or removes a right item after the student loaded the page; the student sends (message or "Reload" banner); reopening shows the note, the dropped pair and old marks (R-a).
- LC9. Touch: a tap on an item leaves no sticky hover border; targets at least `--control-height` (real phone).
- LC10. Windows high contrast and 200% zoom: the marked and the disabled item borders and the badge stay visible.
- LC11. Reduced motion: border and fill changes stay visible, no transitions.
- LC12. Held frame (answers read failing): items and "Send" natively disabled, no busy label; a 400 at `answer` shows the banner with "Reload" and no marked item (en, ru).
- LC13. Teacher's results page `/courses/<c>/students/<s>/lessons/<l>` as Teacher, a wrong matching answer, 1280 and 360, en and ru: the rows read as on the student page, `lang` `''` case.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins. Quotes are from the files named.
- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word."; "One accent ... never for status".
- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`."; "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute" (`#Space and shape`); "Loading: the button is disabled, its label becomes the progressive form ('Sending…'), `aria-busy="true"`, and its minimum width is kept"; "Hover is applied only under `@media (hover: hover)`".
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything."; "Parents lay children out with `gap`"; "Buttons never touch fields, cards or each other."
- `design-code.md#Components/Lesson and homework (student)`: "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)."; `#Buttons, icons and tooltips/Icons`: "`right`, `wrong`, `clock` are answer results"; "Never emoji (C16)"; and in `#Buttons, icons and tooltips/Button roles`: "Do not append arrows to button text."
- `design-code.md#Accessibility`: "a field error keeps the focus on that field (web-client R17), nothing is restored to a control that has left the page"; "Error banners `role="alert"`, success and neutral `role="status"`."; "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; ru: formal «вы», single «…», busy label is a noun («Отправка…»), no «пожалуйста», always ё, U+00A0 between a number and its unit; "text wraps and is never truncated" (`#Layout and screens`: "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping").
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll (`specs/web-client` R7)."; `#Type`: "Never below `--text-small` ... student content is never small."
- `project-rules.md`: tokens only, pages set no `className` (base rules); C3 reuse a token first; C7 "Never add key handlers to a `<button>`"; C10 "A message says what happened and how to fix it."; C12 focus on error follows web-client R14-S12/R17-S3; C16 inline SVG icons only; C18 24 px floor and `--control-height`.
- `checklist.md`: "Submit button stays enabled until request starts"; "Errors inline next to fields"; "Text containers handle long content ... `overflow-wrap: anywhere`"; "Honor `prefers-reduced-motion`: remove non-essential motion, keep state feedback (C6)".
- `accessibility-wcag22.md#Error states`: "Focus moves to the field as the specs say (C12), and the field reads its description; a `role="alert"` on the message as well would announce it twice."; `accessibility.md#Color contrast`: "Don't rely on color alone ... Color + text, wired to the field"; 2.4.11 focus not hidden by the tab bar; 2.5.8 target 24 px.
- `accessibility-patterns.md#Live regions and notifications`: "Clear the container before writing to ensure the same message triggers a new announcement."
- `refactoring-ui.md#2`: "Spacing between groups must exceed spacing within groups"; `refactoring-ui-patterns.md#Text wrapping and truncation`: "Don't truncate: body text, important information, search results, error messages."
- `critique-rubric.md` heuristics 5 and 9: "work kept when something fails (no wiped form)"; "the error shown next to its source, with focus as web-client R14-S12 and R17-S3 say".
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow ... Say what went wrong and how to fix it."; `frontend-design-principles.md`: a "'→' appended to link and button text" is template chrome.
- `visual-criteria.md` 1, 2, 4, 6: one primary per screen; space inside a group smaller than between groups; every colour a role token and never colour alone; "Do empty, loading and error states keep the layout steady, with no jumps?"
- `.agents/design/index.md#Visual sources`: only desktop is shot (1280x800 and crops); phone and ru are the Playwright phone projects and the live check.
- Sibling decisions to follow (#531, as merged on `main`): D2 `check?(value, content)` hook (web-student-content R4-S18); D3 every unanswered unit marked, focus on the first; D5 a mark clears when that unit's value changes (View-local, derived from the `errors` identity during render); D7 `AnswerResult` returns null unless the arrays line up; D8 "Right answer: ..." only for a wrong unit; D9 copy the result CSS per type. This change departs from #531 D4 only by the place and the wording of the message (proposal M2).

### Copy

New keys under `items.matching` (en and ru; neutral tone, sentence case; Russian is a draft the engineer has not read): `unitErrors.REQUIRED` "Pair this item." / «Выберите пару для этого элемента.»; `unitErrors.invalid` (for INVALID_FORMAT, INVALID_TYPE and a code with no `fieldErrors` key) "This match is not valid. Reload the lesson and pair this item again." / «Эта пара недопустима. Загрузите урок заново и снова выберите пару.»; `result.perPair` "Result per pair" / «Результат по парам»; `result.yourMatch` "Your match: {{match}}" / «Ваша пара: {{match}}»; `result.notPaired` "Not paired" / «Без пары»; `result.rightAnswer` "Right answer: {{answer}}" / «Правильный ответ: {{answer}}». Reused by reference: `items.matching.view.*` (hint, headings, pairSuffix, selected, paired, unpaired, allPaired), `studentLesson.*` (send, sending, result words, the banners, `itemChanged` "The teacher changed this item after your answer.") and `fieldErrors.*` (other codes show their text alone).

### Shot list

Desktop 1280x800, en, route `/student/courses/<c>/lessons/<l>` as Student A, into `frontend/screenshots/ui-item-matching-answer/`. Full screens (4):
1. `lesson-idle.png`: the matching item, 4 pairs, two made (badges), one item pending, "Send" (states 1, 2).
2. `lesson-check-error.png`: two of four paired, "Send" pressed by keyboard (Tab, Space; a script focus after a mouse click draws no ring): two marked items with messages, the ring on the first (state 3).
3. `lesson-wrong-result.png`: after a wrong send: item line, rows with "Your match" and "Right answer", one row "Not paired" (a `null` unit), the lists editable (states 7, 8, mixed marks).
4. `lesson-item-changed.png`: a stored answer with `itemChanged`: the note, a dropped pair (unpaired item), the rows (states 9, 10).
Element crops (reason: the states of the changed `.item` and the new rows):
5. The states of the changed `.item`, one real image per state set, each built through the route and cropped with `locator.screenshot()` (states 2, 3, R-d). Pointer and focus sit on one item at a time and `disabled` is a View-wide state, so they are not in one list:
   - 5a. `item-states-idle.png`: one left list with an idle, a paired (badge) and a pending item.
   - 5b. `item-states-check.png`: the left list after a failed Send, then a press on a marked item: paired, marked, and marked and pending.
   - 5c. `item-state-marked-paired.png`: a marked item that is also paired (a 400 at `answer[i]`).
   - 5d. `item-state-hover.png`: an idle item under the pointer.
   - 5e. `item-state-hover-marked.png`: a marked item under the pointer (the danger border kept).
   - 5f. `item-state-focus-marked.png`: a marked item with the focus ring (Tab and Space).
   Disabled and paired is shot 6. "Disabled and pending" is not shot: no route reaches it (a Send that passes `check` has no pending pick), and no state is faked.
6. `send-busy.png`: the item while the `PUT` is held: disabled and paired items, "Sending…" (state 5).
7. `unit-errors-400.png`: the messages of a 400 at two items, including an "invalid" text (state 6).
8. `result-correct.png`: item line and rows, all correct (state 7).
9. `teacher-results.png`: the teacher's results page rows after a wrong answer (LC13, `lang` `''`).
Before crop (the look changes: Send, marks and the result are added): `before/lesson-idle.png`, the matching item on the student page from `main` (lists and no "Send").
More shots are not asked for. ru, 360, the held frame and the 25-pair case are in the live check and the Playwright assertions.
