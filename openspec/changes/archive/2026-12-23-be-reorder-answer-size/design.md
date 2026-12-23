# Design

## Context

- `ReorderItemType.extraChecks` collects the payload errors (mode, per-unit and hint limits) and adds `payload.entries` `TOO_LONG` when the units in all exceed `MAX_TOTAL_UNITS` (200). `SortItemType.MAX_TOTAL_WORDS` (`SortItemType.java:28,96-98`) is the same kind of total check.
- Today's maximum is 200 x 500 = 100,000 code units (`sentences`), 20,000 (`words`), 800 (`letters`). A typical item is about 1,000.
- Payload validation runs on create (`ItemController.java:63`) and PATCH (`ItemService.java:257`). Copy and sharing copy the stored payload without validating (`ShareCopyService.java:264-282`).

## Decisions

The decisions D1-D7 are in the proposal's Clarifications; options and reasons follow.

### D3. Cap of 10,000 code units, counted over all units
- Options: 10,000 (chosen); 20,000 (covers raw UTF-8 only); 5,000 (also covers an astral character escaped as two `\uXXXX`).
- Arithmetic: the worst JSON size is 6 bytes per UTF-16 code unit (a client escaping every char as `\uXXXX`, or a control char such as U+0001 that Jackson and `JSON.stringify` write as `\u0001`); raw UTF-8 is at most 3 bytes per code unit (Cyrillic 2, ASCII 1, an escaped quote or backslash 2). Fixed overhead is at most about 690 bytes (`{"answer":[` and `]}` 13; 25 entries x 2 brackets + 24 commas; 200 units x 3 for quotes and comma). 10,000 x 6 + 690 = 60,690 bytes < 65,536, margin about 4.8 KB.
- Accepted, not covered: a client that escapes an astral character as two `\uXXXX` (12 bytes per char); pathological.
- Where: `ReorderItemType.MAX_TOTAL_LENGTH = 10_000` next to `MAX_TOTAL_UNITS`, summed in the `extraChecks` loop (`unit.length()`, null counts 0, a unit with its own error still counts) and checked after it with the same `FieldErrorDetail("entries", TOO_LONG)`. Count over 200 and length over the cap together give one error: one `if` with `||`. The other errors are not skipped (as the 200-unit rule). The 25-entries/25-units limits still short-circuit first (R2-S9), unchanged.
- The cap fits the 64 KiB body limit of `answers` R2, so the requirement text does not repeat that reason.
- Undo: change one constant.

### D4. No exemption for stored items over the cap
- Options: none (chosen); let a PATCH whose payload equals the stored one pass.
- Reason: simplest, no stored-payload comparison; the teacher shortens the units. No data loss (R1-S5: a bad edit changes nothing). Reading and answering are untouched.
- Undo: exempt a PATCH whose payload equals the stored one.

### D5. Other types
Worst-case complete answers (raw UTF-8 / with 6-byte control chars): matching about 5 KB / 15 KB, sort about 10 KB / 30 KB, word_box about 5 KB / 15 KB, gap-fill about 10 KB / 30 KB, label-pictures about 2.5 KB, numeric about 1 KB; dropdown, test and true-false below 1 KB (indexes or constants); free-text at most 10,000 chars of the student's own text (about 20 KB / 60 KB); photo and voice carry media ids. All under 64 KiB, so no cap. Undo: not needed.

### D7. Frontend
The editor's message for `payload.entries` `TOO_LONG` (`frontend/src/items/reorder/messages.ts:182-186`) names 200 units; it stays until the follow-up issue #891. The API error is correct.

## Risks / Trade-offs

- An existing item over the cap cannot be edited until shortened (D4); expected to be very rare.
- The cap rejects some payloads that were valid; none of a typical size.

## Tests

R2-S12 to R2-S16 are new; R2-S1 to R2-S11 and their tests need no change (their totals are far below 10,000).
