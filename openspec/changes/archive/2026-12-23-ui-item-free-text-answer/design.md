# Design

## Context

See proposal.md for the decisions (D1 to D26, decided by the main agent on the engineer's delegation). On `main` the free-text entry (`frontend/src/items/free-text/entry.tsx`) has a `View` (#468) that keeps the typed text in its own state and ignores `answer`, `onAnswer`, `disabled` and `errors`, a `project` that returns `{prompt, minLength?, maxLength?}`, and no `AnswerResult`, `answerBody` or `check`. The text area is the shared `ui/TextArea` (props `limits`, `error`, `invalid`, `describedBy`, `flush`, `hideLabel`, and no `disabled`), with the hidden `ui/LiveStatus` of the View. The backend contract is built (#542, item-free-text R3): `PUT .../items/<itemId>/answer` with `{answer: string}`; 400 at `answer` with REQUIRED (a missing, `null` or blank text; blank includes U+00A0, U+2007 and U+202F), INVALID_TYPE (a non-string), TOO_LONG (the untrimmed `String.length` over the maximum, default 10000; checked first), TOO_SHORT (only with a `minLength`) and INVALID_FORMAT (NUL or a lone surrogate), one error at a time; the text is stored exactly as sent; the result is always `unchecked`, `marks` and `acceptedAnswers` are `null`; with `itemChanged` the result comes from the snapshot.

The change uses pieces that are on `main`: the frame's optional `check(value, content)` hook (web-student-content R4-S18; the frame stops the send on errors, passes them to the View as `errors` by index and focuses the first `[aria-invalid="true"]`), its default body `{answer: value}`, its result line (`ResultLine`: the icon `clock` and "Waiting for the teacher" for `unchecked`), its note for `itemChanged` and the rule that it draws `AnswerResult` only when the item is not changed. `AnswerResultProps` has no `itemChanged` prop. The frame seeds its value from the stored answer, so after a reload the View is given the stored text as `answer`.

## Goals / Non-Goals

- Goals: a student types a written answer and presses the existing "Send", sees "Waiting for the teacher" and the text they sent, and after a reload finds the text in the field and the result; a text the backend would refuse is stopped before the request, with the reason at the field.
- Non-goals: see proposal.md "Out of scope". No backend, API, frame or token change.

## Decisions

1. **The answer value is the typed text, a string.** No `answerBody`: the default body `{answer: value}` carries it, as typed (no trim). The `FreeTextView` becomes controlled when `onAnswer` is given and keeps its own state as before when it is not (the editor preview, the lesson preview page).
2. **The controlled View (R5-S1, R5-S2; D12).** The text is derived from `answer` (a non-string is shown as an empty field); the View keeps no text of its own while `onAnswer` is given. It reports `""` at most once per mount and only while `answer` is not a string (the "fitted" guard of the numeric and dropdown Views, D18; a rerender with another non-string reports nothing again, and the test counts the calls with and without React StrictMode), so the first Send never posts `{answer: undefined}` and a keystroke made before the report effect is not overwritten. A keystroke reports the whole text as typed. The hidden status of #468 stays and speaks only on a change of state caused by typing; the previous state is the one the old text had under the current limits (D8, R5-S2). The status holds no text at the mount, whatever the stored text is. In the controlled mode a blank prompt draws the muted line and the text area, so the item can be answered and the frame's focus finds the field (D21); the uncontrolled preview keeps the muted line alone (R3-S7).
3. **The client check (D1, D7).** `check(value, content)` returns `{0: [code]}` with the one code the backend would give, in the backend's order: `REQUIRED` for a non-string or a blank text (the shared `isBlank` set plus U+00A0, U+2007 and U+202F, which `AnswerText` also counts), `TOO_LONG` over the maximum (the stored one or 10,000) by `text.length` before any trim (the order is the backend's, D19), `TOO_SHORT` under a stored minimum, `INVALID_FORMAT` for NUL or a lone surrogate. It reads the limits as the View does (`limitsOf`: a minimum above the maximum is ignored), so the View and the check agree. It returns nothing for a valid text and never throws. The frame runs it before the request and, on errors, passes them as `errors` and focuses the first `[aria-invalid="true"]`.
4. **The marked field and the counter (D2).** The View reads `errors[0]`: `TOO_SHORT` makes the counter slot the error counter (`TextArea` `error`) with the new key `items.freeText.counter.short` when a maximum is stored and `items.freeText.counter.shortNoMax` ("{n} characters, {short} more needed", plural; no cap shown) when none is (D13); `TOO_LONG` is already the live over line (it follows the text and not `errors`; a blank text over the maximum shows it together with "Enter your answer.", and an edit that stays over keeps it and clears the press mark, D19); `REQUIRED` and `INVALID_FORMAT` keep the muted counter and put a message under it through the `invalid`, `describedBy` and `children` of `TextArea` (the alert icon, danger `--text-small` text, no `role="alert"`). The text area has the strong danger border, `aria-invalid="true"` and `aria-describedby` naming the counter and the message. There is no error while typing under the minimum (R3-S4). The View keeps a record of the edit made since `errors` last changed and hides the mark and message after it; it resets the record in the render that receives a new `errors` value (its identity), derived during render and never in an effect, since the frame's layout effect reads `[aria-invalid="true"]` in the commit that applies the errors. A code the View does not know and an `errors` value of the wrong shape mark nothing.
5. **Busy and held (D5).** `disabled` goes to the text area natively. `TextArea` gets an additive `disabled?: boolean` (default off, the existing `.input:disabled` look of `Field.module.css`: `--opacity-disabled`, `cursor: not-allowed`, no hover change). Focus returns by the frame's `restore` effect after the request; a test covers it for a text area, since a disabled field drops focus.
6. **The 400 (D1).** The entry adds nothing: a 400 at `answer` is the frame's "item changed" banner with "Reload"; 404, 413 and the other failures are the frame's banners. The frame and web-student-content are not modified.
7. **Enter.** The text area is native in the frame's form; Enter is a line break and does not submit; "Send" is the one button. No key handler (the rule C7 of the project rules).
8. **The result (D3, D4).** `AnswerResult` returns `null` when `answer` is not a string (a blank string is a string: it draws the label and the box, D15); otherwise a `role="group"` named by a visible label "Sent answer" (`items.freeText.result.sent`, weight 600, `--text-base`) over a box that shows the text through plain text rendering (never as Markdown or HTML) with the content language as `lang` (no `lang` attribute when `lang` is `''`). The box has `--color-surface-sunken`, `--radius`, the padding `--space-group`, `--text-base`, `white-space: pre-wrap`, `overflow-wrap: anywhere`, no border, no shadow, no clamp. It reads neither `marks` nor `acceptedAnswers` (both are `null` for this type). It serves the teacher's results page through `AnswerResultItem` with no page change.
9. **itemChanged.** The frame shows the neutral note and the waiting line and draws no `AnswerResult`; the View shows the stored text in the field (an over-limit text with the live error counter) and speaks nothing at the mount.
10. **Copy.** Keys in `en` and `ru` (see "Copy" below); the keys of the counter, the status and the view label of #468 and the frame's `studentLesson.*` keys are reused.

## Risks / Trade-offs

- **R-a (D1, the banner for a changed limit).** A teacher who lowers a limit after the student opened the page gives the student the banner "This item changed. Reload…" and not a field message, because the View is controlled by the content the page read and the frame never refreshes it after a send. That is the right banner for this case; the field messages come from the client check. The unsent draft is dropped after "Reload" (the frame remounts the item and seeds the field from the stored answer), as for every type (D16); L7 checks that the typed text is visible and copyable before Reload. A draft lost on navigation is out of scope (D25, the comment on #590).
- **R-b (the client and the backend differ at the edges).** The client blank set is the backend's (the shared `isBlank` plus U+00A0, U+2007 and U+202F); a character the two do not agree on would give a 400 at `answer` and the banner. The live check names L10.
- **R-c (a very long sent text).** A 10,000-character answer in the box is about five screens at 360 CSS px; there is no clamp (body text is never truncated) and no scroll box (it would need `tabindex` and a focus ring). Recorded, not solved; R6-S7 proves it wraps.
- **R-d (the error counter without a stored maximum).** With no stored maximum the error counter is "12 characters, 38 more needed" (D13): it names no cap the teacher never set. The live check L3 looks at it in both languages.
- **R-e (two live regions).** The View's hidden status (typing) and the frame's result status (send) are never written together; D8 keeps both, and the live check L4 covers a screen reader.
- **R-f (Russian copy).** A draft the engineer has not read.

## Migration Plan

None: no migration, no data change.

## Tests

The existing test files this change edits, each only as a run decision of the code phase (D10) checked by a fresh test-diff `reviewer`, and each edit keeps or strengthens its THEN, except the two assertions replaced by D14 and D22, named in the slice report:
- `frontend/src/items/free-text/entry.test.tsx`: R1-S1 (the assertion that the entry has no `AnswerResult` becomes an `AnswerResult` function and a `check`, still no `answerBody`); R3-S7's ignored-props block (it asserts that `onAnswer` is not called, `disabled` disables nothing and `errors` marks nothing: it runs without `onAnswer`; the assertion that `onAnswer` is not called has nothing to call there and is replaced by the assertion that the View works on its own state, D14, named in the slice report; `disabled` and `errors` keep their assertions, and the controlled call is covered by R5-S1 and R5-S2); new cases for the `View`, `check` and `AnswerResult` may go here or in the new files below.
- `frontend/src/items/free-text/registered.test.tsx`: the assertions that the registered entry has no `AnswerResult` become the assertion that it has one.
- `frontend/src/items/free-text/StudentPage.test.tsx`: the R4-S6 test (its title kept in the spec delta, see "Archive") is rewritten to the new scenario: one form holding the prompt, the text area and the counter in the received order, and exactly one "Send"; the assertion is replaced, not dropped, and the no-request assertions are kept.
- `frontend/e2e/itemFreeText.spec.ts`: its R4-S6 test (the form and one "Send" instead of no "Send"); the other tests stay and are run first.
- `frontend/e2e/studentResults.spec.ts`, `frontend/src/pages/StudentResultsPage.test.tsx` and `frontend/src/ui/AnswerResultItem.test.tsx` (D22, the MODIFIED `web-course-students` R6): where they use `free-text` as the example of an item with the heading and the result line only (R6-S2's real-backend run, R6-S4's free-text entry, R6-S9's free-text item), the expectation becomes the label "Sent answer" and the box for a string answer, and R6-S2's real-backend run moves to an item of the type `voice-recording` served by `page.route`; the stub-entry part of R6-S2 and every other assertion stay. These tests must not throw on a non-string answer.
- `frontend/src/ui/TextArea` tests, `frontend/src/i18n/copyRules.test.ts` (new cases: the ru plural of `counter.shortNoMax`, U+00A0 between a number and its noun) and `frontend/src/pages/StudentLessonPage.test.tsx`: new cases only, and the last only if the existing ones do not cover the free-text item.
- New files: `frontend/src/items/free-text/Answer.test.tsx` (the frame's banners for this entry, R5-S9; the pattern of the six sibling types, D24), and optionally `ControlledView.test.tsx` and `AnswerResult.test.tsx` next to the entry.
- The new real-backend tests go in `frontend/e2e/itemFreeTextAnswer.spec.ts` (titles `[web-item-free-text/R5-S<n>]` and `[web-item-free-text/R6-S<n>]`, taking the seeding helpers of `itemFreeText.spec.ts`, `itemNumericAnswer.spec.ts` (on its branch) or `itemTestAnswer.spec.ts`, and `studentLesson.spec.ts`).

The files that must not change: `frontend/src/ui/AnswerFrame.tsx`, `frontend/src/items/registry.ts`, `openspec/specs/web-student-content/spec.md` and no delta of it, the gap-fill, dropdown, matching, word-box, test and numeric code and tests, `.agents/design/`. The one shared component that changes is `frontend/src/ui/TextArea.tsx`, by one additive prop. A sibling test that fails after the change is a bug in the change, not in the test. Every scenario of the delta has one test, with `[<scenario ID>]` at the start of its title.

## Archive

openspec 1.15.0 matches the scenarios of a MODIFIED requirement by their full title, so the delta keeps the titles of R3-S7 ("A blank prompt shows the muted line, typed text is local, and the controlled props are ignored") and R4-S6 ("Until #535 a student sees the live prompt and no Send button"), which no longer match their bodies (D11); the MODIFIED `web-course-students` R6 of D22 keeps every title and none is stale, so nothing is renamed for it. After the sync the archive phase renames both in `openspec/specs/web-item-free-text/spec.md` (the ID and the text unchanged; the coverage script matches IDs only), as #534 did with its R4-S6: R3-S7 to "A blank prompt shows the muted line, and without `onAnswer` typed text is local and the controlled props are ignored", and R4-S6 to "A student sees the live prompt in a form with one Send button" (the test's title). Undo: restore the old title lines.

## UI design

### Screens touched

- The student lesson page `/student/courses/<courseId>/lessons/<lessonId>`: the free-text item becomes an answer form (the `View` with its text area and counter, the field message or error counter, the banner, "Send", the item result line, the sent-text box and the itemChanged note).
- The teacher's results page (`/courses/<courseId>/students/<studentId>/lessons/<lessonId>`): the free-text item shows the label and the sent-text box through `AnswerResultItem`; no page code changes.
- Not changed: the editor, the previews, the lesson preview page (local `View`, no Send), the course and lesson lists.

### Layout (desktop and 360 px)

One reading column (`--reading-width`), `--text-reading`. Order inside the item: title (if any), the prompt, the text area, its counter (and the message under it), the banner, the send row, the result block (note, item line, the label and the box). The text area is as wide as the item column at every width; "Send" is natural width from 64rem and full width below; the result block starts `--space-block` below "Send", its parts `--space-group` apart, the label `--space-adjacent` above the box.

```
 wide (1280)                                  narrow (360)
+------------------------------------------+  +----------------------------+
| Describe your day in 3 to 5 sentences.   |  | Describe your day in 3 to  |
| +--------------------------------------+ |  | 5 sentences.               |
| | I got up at seven and ...            | |  | +------------------------+ |
| |                                      | |  | | I got up at seven ...  | |
| +--------------------------------------+ |  | +------------------------+ |
| 12 of 500, 38 more needed  (!)           |  | (!) 12 of 500, 38 more     |
| [ Send ]                                 |  |     needed                 |
| (clock) Waiting for the teacher          |  | [ Send (full width)      ]|
| Sent answer                              |  | (clock) Waiting for the    |
| +--------------------------------------+ |  |         teacher            |
| | I got up at seven and ...            | |  | Sent answer                |
| +--------------------------------------+ |  | +------------------------+ |
+------------------------------------------+  | | I got up at seven ...  | |
                                              | +------------------------+ |
                                              +----------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Unanswered: the text area empty, the muted counter, "Send" enabled, no result block.
- Typed: the text in `--text-base`, the muted counter; over the maximum the live error counter (R3-S4); under the minimum nothing is an error while typing.
- Refused press: no request; under the minimum the error counter "12 of 500, 38 more needed" (with no stored maximum "12 characters, 38 more needed"); blank or NUL or a lone surrogate the muted counter and the message under it; strong danger border, `aria-invalid`, `aria-describedby`, focus on the text area, no banner; the mark clears on the next edit.
- Busy: the text area natively disabled, "Send" disabled "Sending…" at its kept width, the old result block `aria-busy` and not dimmed. Held (answers read failed): the text area and "Send" natively disabled, no busy label.
- Success: the waiting line and the box under "Send"; the text area stays editable with the typed text; they do not change until the next send is read back.
- 400 at `answer`: the frame's danger banner with "Reload", no marked field. Other failures: the frame's banners (web-student-content R4-S9, R4-S12, R4-S13, R4-S14).
- itemChanged: the neutral note, the waiting line, no box; the text area holds the stored text.
- Empty answer in the result (not a string): no label and no box; the item line stands alone. A string, blank or not, draws the box (D15).

### Copy (i18n keys and text)

New keys under `items.freeText` (en and ru; Russian is a draft the engineer has not read): `result.sent` "Sent answer" / «Отправленный ответ»; `answerErrors.REQUIRED` "Enter your answer." / «Введите ответ.»; `answerErrors.INVALID_FORMAT` "The text has a hidden character that cannot be sent. Delete the pasted part and type it again." / «В тексте есть скрытый символ, который нельзя отправить. Удалите вставленный фрагмент и введите его заново.» (D23; no "Please", no «пожалуйста»); `counter.short` (a maximum is stored) "{{n, number}} of {{max, number}}, {{short, number}} more needed" / «{{n, number}} из {{max, number}}, не хватает: {{short, number}}»; `counter.shortNoMax` (none is stored, D13; plural: `_one`, `_other` in `en`, `_one`, `_few`, `_many`, `_other` in `ru`) "{{count, number}}\u00a0characters, {{short, number}} more needed" / «{{count, number}}\u00a0символов, не хватает: {{short, number}}». Reused by reference: `items.freeText.counter.*`, `status.*`, `view.answerLabel`, and `studentLesson.*` (send, sending, result words, the banners, the itemChanged note). The existing `fieldErrors.*` are not used for this entry (`fieldErrors.REQUIRED` "Please fill this in." is a separate matter).

### A11y (focus order, keyboard, aria-*)

- Tab order: the text area is one stop, then "Send"; the counter, messages, the box and the live regions are no tab stops. Enter in the text area is a line break; Escape does nothing of the page's.
- A marked text area has `aria-invalid="true"` and `aria-describedby` naming the counter and the message (and keeps its accessible name "Your answer"); the message has no `role="alert"`. Focus goes to the text area by the frame; after a request it returns to the control that had it, else "Send".
- The box is a `role="group"` named by its visible label by `aria-labelledby`, carries the content `lang`; the waiting word is announced by the frame's live region. The View's hidden status speaks only when typing changes the state (D8).

### Components and tokens (reused or new)

Reused: `ui/TextArea`, `ui/LiveStatus`, `ui/FieldError` look, `ResultLine` and `StatusMessage` (the frame's), the icons `alert` and `clock`. New components: none. New tokens: none. Changed: `frontend/src/ui/TextArea.tsx` (the additive `disabled`) and `frontend/src/items/free-text/entry.module.css` (the box and the label).

### Visual plan per screen and state

Screen: student lesson page `/student/courses/:c/lessons/:l`, a free-text item (reading column `--reading-width`; the item is the prompt, the text area with its counter, the frame's Send, the result block).
- Unanswered / typing. Hierarchy: prompt (`--text-reading`, Markdown) primary, text area secondary, counter tertiary (muted `--text-small`, tabular figures), Send the one primary. Tokens: all existing (`.view` gap `--space-group`, `TextArea` look: `--color-control-border`, `--radius`, `--text-base`, 6 rows; counter `--space-adjacent` under the field; frame: Send starts `--space-block` below the View). Layout: one column at every width; Send natural width from 64rem, full width below. Density: as the #468 View.
- Typed over the maximum (live, #468): `--border-width-strong` `--color-danger-text` border, padding compensated, alert icon `--icon-size-small` + "11 of 10, 1 too many" in danger text `--text-small`, `aria-invalid`, `aria-describedby`; no layout jump beyond the counter line (same slot).
- Refused press, under the minimum: same error look, counter slot text "12 of 500, 38 more needed" ("12 characters, 38 more needed" with no stored maximum); focus ring on the text area (frame), no banner, text kept; mark clears on the next edit and the muted counter returns.
- Refused press, blank: muted counter stays; under it the error line "Enter your answer." (alert icon, danger); border strong danger; one extra line of height (accepted: the error is the point).
- Refused press, blank text over the maximum (limits 5 and 10, 11 spaces): the live over counter stays and "Enter your answer." stands under it; an edit that stays over clears the message and keeps the over counter (D19).
- Sending: text area natively `disabled` (`--opacity-disabled`, `not-allowed`, text readable), Send disabled "Sending…" at reserved width, old result block `aria-busy` not dimmed; focus back to the text area after the request.
- Held (answers read failed): text area and Send natively disabled, no busy label (frame).
- Result block under Send (`--space-group` gaps, starts `--space-block` below Send; frame): `ResultLine` clock + "Waiting for the teacher" (neutral text, 600) primary; then the group: label "Sent answer" (600, `--text-base`) and the box. Box: `--color-surface-sunken` fill, `--radius`, padding `--space-group`, `--text-base`/`--line-height`, `white-space: pre-wrap`, `overflow-wrap: anywhere`, content `lang`, full column width; label to box `--space-adjacent`. No border, no shadow, no icon in the box.
- After a new send the line returns to waiting and the box shows the new text once the re-read comes back; while the request runs the old box stays.
- After reload: text area filled with the stored text, editable; result block as above; counter computed from the stored text, status silent at mount.
- itemChanged: neutral note (frame), waiting line, NO box (the frame draws no `AnswerResult`); text area holds the stored text (over-limit text shows the live error counter); no status spoken at mount.
- Teacher results page (`AnswerResultItem`): heading, `ResultLine`, then the same label + box; no View above, no page change.
- Result `correct`/`wrong` (after #297): the frame/`ResultLine` own it; the box stays as is (out of this change).
- Empty answer in the result (a non-string stored value): the box and label are not drawn, the item result line stands alone. A string draws the box, a blank one too (D15; the backend never stores one).
New tokens: none (every value above exists: surface-sunken, radius, spaces, text sizes, danger/neutral pairs, opacity-disabled). New components: none; CSS: a class for the box in `items/free-text/entry.module.css` (new `AnswerResult` is in the entry file). Changed shared component: `TextArea` gets `disabled`.
Excluded from this plan, by name: the Send button, banners, note and busy label (frame #135), the editor, the preview box, the teacher's check UI (#297, #481, #482).

### Live-check items

- L1. `/student/courses/<c>/lessons/<l>` as student, en and ru, 360 px: unanswered, refused press (under minimum and blank), waiting result with a 2000-character multi-line text with a 60-character unbroken word; no horizontal scroll, counter and messages wrap, Send full width and not hidden by the tab bar. Reason: phone widths are not shot.
- L2. Same route, phone keyboard (iOS Safari, Chrome Android): the 16 px text area does not zoom on focus, Enter inserts a line break and does not submit, the focused field is not covered by the keyboard or the tab bar after the refused-press focus move (WCAG 2.4.11). Not a shot: real device.
- L3. Same route, ru, 1280: «12 из 500, не хватает: 38», with no stored maximum «12 символов, не хватает: 38» (R-d), and the long REQUIRED/INVALID_FORMAT lines wrap, no truncation.
- L4. Screen reader (VoiceOver, NVDA; en and ru): after the refused press the text area reads label + the error counter as its description; the hidden status of the View and the frame's result word are not spoken twice; typing across the minimum speaks "Length is within the limits." once. Not a shot.
- L5. Safari/WebKit: scroll position after the frame focuses the text area in a long lesson (the frame comment on WebKit scroll applies to a textarea too).
- L6. Teacher `/teacher/courses/<c>/students/<s>/lessons/<l>` (results), en and ru, 360 and 1280: the label + box for a multi-line answer, and an item changed after the answer.
- L7. Two accounts: teacher edits the limits after the student opened the page; the student presses Send: banner "This item changed. Reload…" (option A); the typed text is still visible and copyable before Reload (D16); "Reload" shows the new limits and the stored text (the unsent draft is dropped).
- L8. A 10,000-character stored answer (reload, and the result box): page height, performance of the counter on every keystroke, no horizontal scroll at 360.
- L9. Zoom 200% and `prefers-reduced-motion` on the refused-press state: the state change stays visible.
- L10. A text of NBSP only and a text with a lone surrogate (paste) at 1280: the client check message, not the banner (the backend's blank set and forbidden characters).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#States` (Error): "an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."
- `design-code.md#States` (Loading, Disabled, Focus, Hover): the button is disabled with a progressive label, `aria-busy="true"`, "its minimum width is kept"; "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute"; `:focus-visible` ring "`outline: none` is never used"; hover "only under `@media (hover: hover)`"; input border hover `--color-text-muted`.
- `design-code.md#Space and shape`: "Buttons never touch fields, cards or each other"; "Parents lay children out with `gap`; components do not carry outer margins"; "Shadow only on overlays"; "A box is a surface fill plus a divider; a card is not wrapped around everything."
- `design-code.md#Tokens/Colour`: `--color-surface-sunken` is for "hover fill, read-only boxes, preview box"; danger pair for "error text and error border"; neutral pair for waiting.
- `design-code.md#Components/Fields`: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them"; textarea "padding `--space-inline` and `--space-group`, vertical resize".
- `design-code.md#Components/Lesson and homework (student)`: "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)"; "the full-sentence answer a textarea"; text column `--reading-width`, `--text-reading`.
- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word." Icons: `clock` is the answer result "waiting", `alert` the field error (Icons, "Meanings are fixed").
- `design-code.md#Type`: "Never below `--text-small`... student content is never small"; "Numbers in columns and counters use `font-variant-numeric: tabular-nums`"; labels 600 at base size.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; Russian "absorbed by wrapping... not by truncating".
- `design-code.md#Copy and languages`: neutral, sentence case, second person, no apologies; ru formal «вы», imperative messages, no «пожалуйста», `…`, U+00A0 between a number and its unit, always ё, text "wraps and is never truncated".
- `design-code.md#Accessibility`: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language"; "a field error keeps the focus on that field (web-client R17)"; sticky/fixed bars reserve `scroll-padding-bottom` (focus must not be hidden by the tab bar, WCAG 2.4.11).
- `project-rules.md`: tokens only, no raw px/rem, pages import no CSS (base rules); C3 reuse a token first; C5 existing tokens unchanged; C7 native elements, no key handlers (Enter in a text area is a line break); C10 "A message says what happened and how to fix it"; C12 focus on error follows the specs; C16 no new icon set.
- `accessibility.md#Error handling (3.3.1, 3.3.3)`: "Show each error under its field, set `aria-invalid="true"` on the field and link the message with `aria-describedby`"; `accessibility-wcag22.md#Error states`: "Focus moves to the field... a `role="alert"` on the message as well would announce it twice."
- `accessibility-patterns.md#Live regions and notifications` and `ui-live-regions` D-A: a status region is always rendered before its text; the counter itself is no live region, its state change is spoken once by the View's hidden `LiveStatus`.
- `checklist.md#Forms`: "Submit button stays enabled until request starts"; "Errors inline next to fields"; "Never block paste"; "Inputs with `value` need `onChange`"; `#Content Handling`: "User-generated content: anticipate short, average, and very long inputs".
- `refactoring-ui.md#2. Spacing and sizing`: "Spacing between groups must exceed spacing within groups"; `refactoring-ui-patterns.md#Placeholder and label`: never a placeholder as the only label (the label is visually hidden, the prompt is the visible cue: #468 decision).
- `visual-criteria.md#6 Density`: "Do empty, loading and error states keep the layout steady, with no jumps?"; `#7`: "no label above content that adds nothing" (the "Sent answer" label adds: sent text vs editable field).
- `visual-passes.md#Distill`: "never nest cards inside cards"; "Cards are not needed for basic layout".

### Shot list

Desktop 1280x800, en, student account unless noted, folder `frontend/screenshots/ui-item-free-text-answer/`. Phone widths and ru are not shot (phone Playwright assertions and the live check).
Full screens (4):
1. `lesson-unanswered.png`: prompt with Markdown, empty text area, "0 of 500, at least 50", Send. Reason: the main screen; the View is now a form. A `before/lesson-unanswered.png` from `main` (no Send): the look changes.
2. `lesson-waiting.png`: after a send of a 3-line text: text kept in the field, "Waiting for the teacher", label "Sent answer" and the box. Reason: the result hierarchy; also the reload look (same view after a reload).
3. `lesson-check-error.png`: 12 characters typed, Send pressed: error counter "12 of 500, 38 more needed", strong border, focus ring on the text area, no banner. Reason: whole-item refused-press state and focus.
4. `teacher-results.png` (teacher account): heading, "Waiting for the teacher", label and box. Reason: the box appears on a page that had no per-answer text.
Crops (padded 8 px so rings are whole; the crops 5 to 8 and the "before" crop of 1 are not counted in the 3-5 full screens):
5. Field-state crops, one file each (`field-idle.png` empty, `field-typed.png` within limits, `field-over.png` over the maximum live, `field-short.png` under the minimum after a press, `field-short-nomax.png` the same with no stored maximum, `field-blank.png` counter and REQUIRED line after a press, `field-invalid-format.png` the INVALID_FORMAT message after a press, `field-disabled.png` disabled while sending, `field-focus.png` focus, `field-hover.png` hover). Reason: the new states of the field in a form; the held state has its own shot (8).
6. `result-box.png`: a text with line breaks, leading spaces and a long unbroken word. Reason: whitespace kept, wrapping, never clipped.
7. `item-changed.png`: note, waiting line, no box, text area prefilled. Reason: the one state with a note and no box.
8. `send-busy.png`: held PUT, text area disabled, "Sending…"; and `send-held.png`: answers read failed, text area and Send disabled, no busy label. Reason: the disabled look on a text area, and the held state.
