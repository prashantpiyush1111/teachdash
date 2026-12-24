## Context

`items/reorder/messages.ts` holds the registered check and the one mapper of the check and a 400. The check runs on every Save press, a title-only one too (`pages/LessonPage.tsx`, `stoppedByCheck`). `Editor.tsx` hands `RowList` its `counters` and the list-level lines. The backend adds the length of every unit (`ReorderItemType`) and answers either cap with `payload.entries` `TOO_LONG` (item-reorder R2-S12 to R2-S16).

## Goals / Non-Goals

Goals: the client stops and names what the server refuses for length. Non-goals: a backend change, a permanent counter, a change of `RowList`.

## Decisions

1. `limits.ts`: `MAX_TOTAL_LENGTH = 10_000`.
2. `messages.ts`: one exported function sums `unit.length` over the units of all entries (D1); the check and the Editor's counter both use it. `reorderErrors` sets `payload.entries` `['TOO_LONG']` once when either cap is broken.
3. `messages.ts`: the list-level mapping returns one or two messages for `TOO_LONG` (D4): more than 25 entries gives the entries line alone; else the units line if over 200, then the length line if over 10,000; neither gives the units line. `addOnce` compares keys, so both lines pass through it.
4. `Editor.tsx`: a third entry in `counters`, present only while the total of the current rows is over the cap, with `over: true` (D3). `RowList` is unchanged.
5. `en.json`, `ru.json`: the two keys of "Copy". As in `totalTooMany`, the space between the number and its noun in the error line is U+00A0 in both languages.
6. The list-level lines stay until the next Save while the counter follows the typing, as the units line and the units counter do today (the lines are state set from `errors`; the counters are computed on each render).
7. A stored item over the cap: the counter shows as soon as it is opened, and any Save, a title-only one too, is stopped by the check (D8), since the editor sends the stored units unchanged and the server refuses them (item-reorder R2-S16). Today that Save gets the 400 and the units line.

No new dependency and no Flyway migration.

### Existing tests

All stay valid and unchanged: no existing filling in the editor's tests goes over 10,000 characters, so the third counter does not appear in them, and the existing `entries TOO_LONG` case of R2-S29 is over neither cap and keeps the units line. New cases go into `messages.test.ts` (R2-S40; pure mapper cases of R2-S42 may be added) and `Editor.test.tsx` (R2-S39, R2-S41, R2-S42 with a stubbed 400, R2-S43). `copy.test.ts` gets a case (R2-S39) that checks by character code the U+00A0 of the error line in `en` and `ru`, since a text match in a component test reads it as a space. If an existing test turns out to need a change, the implementer names it and says why.

## Risks / Trade-offs

- "Characters" is the word for UTF-16 code units: an emoji counts 2 and a combined emoji more. It matches the server; with the counter the teacher sees the figure that is checked.
- The conditional counter differs from the always-shown sibling counters (D3). `.agents/design/design-code.md` has no rule about when a counter is shown and is not edited; a line that allows a counter shown only over its limit is proposed in the PR block "Decisions to check".

## UI design

### Screens touched

The teacher's lesson page, the reorder item editor: the Add row and the lines under it. All other screens are unchanged.

### Layout (desktop and 360 px)

No layout change. The Add row ("Add entry", the counters) wraps as today; at 360 px the third counter takes its own line, with no horizontal scroll. The lines stand under the row.

### States per screen

- Empty, loading, success: unchanged.
- At or under 10,000 characters: no new element.
- Over the cap, before Save: the characters counter with the danger look.
- Error (after Save or a 400): the length line under the Add row, after the units line when both caps are broken; the footer banner; the counter stays while over.
- Disabled: nothing new; "Save", "Add entry" and typing are not disabled by the cap.

### Copy (i18n keys and text)

| key | en | ru |
|---|---|---|
| `items.reorder.errors.totalTooLong` | Use at most {{max, number}} characters in all entries. | Во всех заданиях допускается не больше {{max, number}} символов. |
| `items.reorder.lengthCounter` | Characters in all entries: {{count, number}} of {{max, number}} | Символов во всех заданиях: {{count, number}} из {{max, number}} |

### A11y (focus order, keyboard, aria-*)

No new control, so focus order and keyboard are unchanged. The counter is text with no `role` and no live region; its alert icon goes with the danger colour, so colour is not the only signal. After a stopped Save the focus is on "Save" and the banner has `role="alert"`; no field has `aria-invalid` for the cap.

### Components and tokens

Reused: `RowList` counters (`over`), `AlertIcon`, `FieldErrors`, the footer banner; `--text-small`, `--color-danger-text`. No new component, token or CSS.

### Visual plan

Screen: teacher item editor, reorder, the Add row region (desktop and 360 px). All other screens unchanged.

State: normal (<= 10,000)
- Unchanged; no new element.

State: over the cap, before Save
- Secondary: counter "Characters in all entries: 10,251 of 10,000" after the units counter in the Add row, `--text-small`, `--color-danger-text`, `AlertIcon` small, tabular figures (existing `RowList` counter `over`).
- Primary action unchanged (footer "Save"). Layout: the Add row wraps as today; at 360 the counter takes its own line, no horizontal scroll.

State: over the cap, after Save or a 400
- Primary: the line "Use at most 10,000 characters in all entries." under the Add row (`FieldErrors`); with units over too, units line first, then this one.
- Secondary: the counter stays. Footer banner "Some of the entered values are not valid."; focus on "Save"; no field marked.
- Tokens: existing only; no new token, component or CSS. Density unchanged.

### Live-check items

- `/teacher/courses/:id/lessons/:lessonId` (reorder item), teacher, en, 360 px: sentences mode, paste over 10,000 characters, Save: counter and line wrap, no horizontal scroll, banner and footer do not hide them. Not a shot: phone width.
- Same route, teacher, ru, 360 px and 1280 px: the longer Russian counter and line, number grouping "10 000". Not a shot: other locale.
- Same route, teacher, en, 1280 px: both caps over (words mode, 201+ units, > 10,000 characters): two lines, units first. Not a shot: covered by Vitest, look is two identical lines.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- design-code.md#direction: "Status is never colour alone: success, neutral and danger always carry an icon and a word."
- design-code.md#type: "Never below `--text-small`." "Numbers in columns and counters use `font-variant-numeric: tabular-nums`."
- design-code.md#states: "Error: ... the message below it in danger text at `--text-small` ... A form-level error is a banner."
- design-code.md#layout-and-screens: "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating." "At 360 every page fits without horizontal scroll."
- design-code.md#copy-and-languages: "UI copy is neutral, sentence case, second person, no apologies." Russian: "a non-breaking space (U+00A0) between a number and its unit"; "text wraps and is never truncated".
- project-rules.md#resolved-conflicts C3: "Tokens only. Reuse an existing token first". C10: "A message says what happened and how to fix it."
- checklist.md#forms: "Submit button stays enabled until request starts". checklist.md#locale--i18n: "Numbers/currency: use `Intl.NumberFormat`". checklist.md#content--copy: "Numerals for counts".
- critique-rubric.md#checklist: "Progressive disclosure: is complexity revealed only when the user needs it?"
- critique-rubric.md#9. Help users recognise, diagnose and recover from errors: "the specific problem ...; a suggestion for what to do next; ... the user's input kept."
- visual-passes.md#distill: "Every element should justify its existence."

### Shot list

- 1 element crop, teacher, en, 1280x800: the Add row with counters and list line after Save over the cap. Reason: the only new visible state. No full screen (no layout change) and no "before" (no existing look changes).
