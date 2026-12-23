# Proposal: be-reorder-answer-size

## Clarifications

Issue #849. The run is unattended.

- **D1 Option 1 of the issue.** Cap the total size of a reorder item's units at save, so that a complete answer fits in 64 KiB. Options 2 (answer by index) and 3 (raise the body limit) are not taken. Engineer's decision (2026-12-23, relayed by the main agent).
- **D2 Unchanged.** The 64 KiB body limit (`answers` R2, `AnswerController.MAX_BODY_BYTES`) and the answer body format (#541/#537: `{"answer": [[unit, ...], ...]}`, answers repeat the unit texts). Engineer's decision (2026-12-23, relayed by the main agent).
- **D3 The cap.** 10,000 UTF-16 code units summed over every unit of the item, in every mode (`String.length()`, as the existing per-unit limits count; a null unit counts 0; a unit with its own error counts with its length as sent). Over the cap: 400 `VALIDATION_FAILED` with one `TOO_LONG` at `payload.entries`, the same field and code as the 200-units-in-all rule; when both are over there is exactly one such error; it comes together with the other payload errors, as R2-S9 says for the 200-unit rule. Arithmetic in design. Decided by the main agent on the engineer's delegation.
- **D4 Stored items over the cap.** No exemption: they stay readable and answerable as today (their complete answer may still get the existing 413), and copy and sharing still work (they copy the stored payload without validating). Payload validation runs on create and PATCH only, and PATCH carries the whole payload (items R4), so any PATCH of such an item, a title-only one too, gets 400 until the units are shortened; the stored item is unchanged. Decided by the main agent on the engineer's delegation.
- **D5 No other type needs a cap.** Worst-case complete answers of matching, sort, word_box, gap-fill and the rest are far below 64 KiB (figures in design). Decided by the main agent on the engineer's delegation.
- **D6 Spec placement.** MODIFIED `item-reorder` R2 (limits and structure rules), R2-S1 to R2-S11 unchanged, new scenarios R2-S12 to R2-S16. Decided by the main agent on the engineer's delegation.
- **D7 Frontend.** The reorder editor maps `payload.entries` `TOO_LONG` to "Use at most 200 units in all entries." (web-item-reorder R2-S29), the wrong text for the cap. Frontend follow-up: issue #891 (message, client check, counter; depends on #849); one layer per change. Decided by the main agent on the engineer's delegation.
- **D8 R2-S16 answers too.** Code-gate-reviewer F1: the R2-S16 title says the stored item stays answerable, but no step answered it. Its WHEN and THEN gain a partial answer (first entry, the other 7 null) that is 200 with the result `wrong`; the R2-S16 test gains the same step (a changed approved test, adding a check; the tests gate is requested again). Decided by the main agent on the engineer's delegation.

## Why

A `sentences` item may hold 200 units of 500 characters (100,000 code units; about 100 KB of ASCII, 200 KB of Cyrillic as an answer), but the answer must repeat every unit and the answer endpoint refuses a body over 64 KiB with 413. The student cannot shorten it, so a valid item can be impossible to answer. Severity low: a typical exercise is about 1,000 code units.

## What changes

- `item-reorder` R2: `entries` also limited to 10,000 UTF-16 code units in all, `TOO_LONG` at `payload.entries`; scenarios R2-S12 to R2-S16.
- One production change: `ReorderItemType` (a constant and a check in `extraChecks`).

## Out of scope

- Answering by index and raising the body limit (D1, D2).
- A cap for other types (D5); an exemption for stored items (D4).
- Frontend follow-up: issue #891 (D7).

## Capabilities

- `item-reorder`: MODIFIED R2. No ADDED requirements. Backend only.

## Impact

- Backend: `ReorderItemType`; tests in `ReorderPayloadTest` (and a student answer test). No migration, no new dependency. Existing R2 tests need no change (their totals are far below 10,000).
