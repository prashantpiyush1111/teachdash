# Reorder editor: the total-length cap

## Clarifications

Unattended run. No question was put to the engineer. Every point below is **decided by the main agent on the engineer's delegation** (D-numbers of the run's decision log).

1. **D1 What is counted.** `String.length` of every emitted unit of every entry, as the backend does: no trim, no separators, blank units count, hints not counted. Over means more than 10,000. Reason: the client and the server must refuse the same payloads. Decided by the main agent on the engineer's delegation.
2. **D2 Place of the message.** A new list-level line under "Add entry", at Save, like the 200-units line: no field marked, footer banner and focus as web-item-reorder R2-S26 and R2-S29. Reason: the limit belongs to all entries, not to one field, and the 200-units line already works so. Decided by the main agent on the engineer's delegation.
3. **D3 Counter only while over.** A characters counter shown only while the total is over the cap, after the units counter, danger look, no live region, no new token or component. Reason: a message alone leaves the teacher trimming blind; a permanent counter is noise for a cap that almost nobody reaches. This departs from the sibling counters, which are always shown, so it goes to the PR block "Decisions to check". Undo: remove the counter. Decided by the main agent on the engineer's delegation.
4. **D4 Both caps.** Both broken: both lines, units first. More than 25 entries: only the entries line, as today. A server `TOO_LONG` with neither cap broken keeps the units line. Reason: everything found is named at once, and the existing fallbacks stay. Decided by the main agent on the engineer's delegation.
5. **D5 Texts.** `items.reorder.errors.totalTooLong`: "Use at most {{max, number}} characters in all entries." / «Во всех заданиях допускается не больше {{max, number}} символов.»; `items.reorder.lengthCounter`: "Characters in all entries: {{count, number}} of {{max, number}}" / «Символов во всех заданиях: {{count, number}} из {{max, number}}». Reason: they mirror the units line and counter. In the error line the number and its noun are joined by U+00A0 in both languages, as in `totalTooMany` and design-code.md "Copy and languages". Decided by the main agent on the engineer's delegation.
6. **D6 Spec shape.** web-item-reorder R2 is MODIFIED, with new scenarios from R2-S39; one layer, no backend change. Reason: R2's text and R2-S29 change, so a second requirement would contradict them. Decided by the main agent on the engineer's delegation.
7. **D7 Shots.** One element crop (`en`, 1280x800) of the Add row after Save over the cap; no "before", no full screen. Reason: it is the only new visible state. Decided by the main agent on the engineer's delegation.
8. **D8 Title-only Save.** A title-only Save of a stored item over the cap is stopped in the client, since the server refuses it anyway (item-reorder R2-S16). Decided by the main agent on the engineer's delegation.

## Research

One angle, agreed by the main agent on the engineer's delegation: `frontend-researcher-1` (`.agents/reports/ui-item-reorder-length-cap/frontend-researcher-1.md`) on the cap in the reorder editor. Conclusion: the backend counts the UTF-16 length of the units and answers both caps with one `payload.entries` `TOO_LONG`; the editor knows only the units cap, so it needs the count in its check, a choice of line by the snapshot and, for live feedback, a counter. No new component or token.

## Why

The backend refuses a `reorder` payload with more than 10,000 characters in its units (#849), but the editor shows "Use at most 200 units in all entries." for it, and only after a round trip (#891).

## What Changes

- The Save check stops a payload over 10,000 characters and shows its own line under "Add entry".
- A 400 `payload.entries` `TOO_LONG` shows the line of each cap the snapshot is over.
- A characters counter appears in the Add row while the total is over the cap.
- Two new strings in `en` and `ru`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-reorder`: R2 (intro and R2-S29 changed; R2-S39 to R2-S43 added).

## Impact

Frontend only: `frontend/src/items/reorder/` and the `en` and `ru` bundles. No backend, API, migration or dependency change.

## Out of scope

- Any change of the cap or of the backend's error (item-reorder R2).
- A permanent characters counter, and counters or caps of other item types.
- Stored items over the cap: they stay readable and answerable, as today.
