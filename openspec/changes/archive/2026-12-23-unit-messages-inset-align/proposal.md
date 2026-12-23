# Proposal

## Why

The message under a marked test question starts 5 px before the text of the option rows
(computed from the CSS, not measured; issue #855). The issue also names dropdown and gap fill,
which is out of date: they use the block form of `UnitMessages`.

## Clarifications

"Main" below means: decided by the main agent on the engineer's delegation. "Orchestrator"
means: decided by the orchestrator in the unattended run.

1. Is a design token, radius or shadow added, deleted or changed? No. (Main)
2. May an agent edit `.agents/design/`? No. A needed wording change goes as exact text to
   "Decisions to check", "Engineer must look". (Main)
3. May the change set `skip_specs`? No, because it touches `frontend/src` (`workflow.md`). No
   new requirement: a MODIFIED existing requirement with the smallest text or scenario change.
   (Main)
4. Who uses `inset`? On main `1f19a6ec` only `items/test/entry.tsx` and
   `items/matching/entry.tsx`. Dropdown, gap fill, word box, reorder and sort use the block
   form, which stays as it is. The issue text that names dropdown and gap fill is out of date.
   (Main)
5. Is there a clash with open PRs? No. PR #860 (numeric) uses `UnitMessages inset` under its
   number field and #871 (free text) does not use `UnitMessages`. Neither changes
   `web-item-test`, `web-item-matching` or `ui/UnitMessages*`, so their files are not edited.
   (Main)
6. Which research is needed? One `frontend-researcher`, required for `frontend/src`. (Main)
7. Which geometry? B: `.inset` gets
   `padding-inline: calc(var(--border-width) + var(--space-group)) var(--space-group)`, and
   `.inset svg` centres the icon in an `--icon-size` wide slot with
   `margin-inline: calc((var(--icon-size) - var(--icon-size-small)) / 2)`. Reason: the glyph
   stands under the radio or checkbox and the text on the option text, as `ui/ResultRows` does.
   A (padding only) pushes the icon 4 px past the text of an unpaired matching item, C (test
   only) needs TSX and leaves the badge case off, D (wider gap) breaks the `--space-inline`
   icon gap. (Orchestrator)
8. Is the shift in matching accepted? Yes: on an unpaired marked item the icon goes from 1 px
   left of the item text to 2 px right of it. One shared geometry is simpler and the badge case
   then lines up. The numeric field of PR #860 gets the same small shift when both are merged.
   (Orchestrator)
9. Which spec changes? MODIFIED `web-item-test` R5, scenario R5-S5 only: the message's text
   starts at the same inline position as the text of the option rows. No matching delta.
   (Orchestrator)
10. What about a two-digit badge in matching? It leaves a few px of offset, which depends on
    the font; it is left as it is. (Orchestrator)
11. Spec critic round 1: F1 to F3 are fixed as suggested. (Orchestrator)

## Research

One angle, `frontend-researcher`: the geometry of the inset message for every user of `inset`.
Conclusion: a start padding of border plus group and an `--icon-size` icon slot put the message
text on the option text in `test` and on the item text in a matching item with a one-digit
badge; only `web-item-test` R5-S5 needs a spec change. The px values are computed from the CSS,
not measured.

## What Changes

- Two CSS declarations in `frontend/src/ui/UnitMessages.module.css` for the `inset` form: the
  start padding and the icon slot.
- `web-item-test` R5-S5 states where the message's text starts; its Playwright test checks it.

Out of scope: the matching, dropdown, gap fill, word box, reorder and sort code; `FieldError`;
tokens; `.agents/design/`; the files of PR #860.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-test`: R5 (scenario R5-S5), the inline position of the question message's text.

## Impact

Frontend only: one CSS module and one Playwright test. The `inset` messages of the test and
matching items move. No API, data or dependency change.
