# Design

## Context

`ui/UnitMessages` with `inset` has `padding-inline: var(--space-group)` and no start offset for
the control column. Its two users are `items/test/entry.tsx` and `items/matching/entry.tsx`.
In a test question the option text starts after the row border, the row padding, the
`--icon-size` radio or checkbox and the gap; the message text starts 5 px before it.

All px values in this document are computed from the CSS at a 16px root, not measured.

## Goals / Non-Goals

**Goals:**
- The message text of a test question starts on the option text's edge (`web-item-test/R5-S5`).
- The icon is centred in the column of the radio or checkbox, and under the pair badge in matching.

**Non-Goals:**
- The block form of `UnitMessages` (dropdown, gap fill, word box, reorder, sort), `FieldError`,
  tokens, `.agents/design/` and the files of PR #860.
- No new dependency, no Flyway migration, no TSX change.

## Decisions

### Padding plus an icon slot, CSS only

In `frontend/src/ui/UnitMessages.module.css`, two declarations:

```css
.inset {
  margin-block-start: var(--space-inline);
  padding-inline: calc(var(--border-width) + var(--space-group)) var(--space-group);
}

.inset svg {
  margin-inline: calc((var(--icon-size) - var(--icon-size-small)) / 2);
}
```

The glyph stays under the radio or checkbox and the text on the option text, as `ui/ResultRows`
does with its mark. Use `margin-inline`, not the `margin` shorthand: `.error > svg` sets
`margin-top`.

Alternatives:
- Larger padding only: pushes the icon 4 px past the text of an unpaired matching item.
- An opt-in for `test` only: needs TSX and leaves the matching badge case off.
- A wider icon-text gap: breaks the `--space-inline` icon gap.

### Proof

The existing Playwright test `[web-item-test/R5-S5]` (`frontend/e2e/itemTestAnswer.spec.ts`,
`en` and `ru`) measures the start of the message's text node with a `Range` and compares it
with the text of an idle and of a checked option row of question 2, within 1 CSS px. It runs at
1280 CSS px on `desktop-chromium` and at 360 CSS px on `phone-chrome` and `phone-safari`. jsdom
has no layout, so there is no Vitest proof.

The icon's centring and the matching positions are visual layout with no scenario (proposal,
Clarifications 9): the shots and the live check cover them.

## Risks / Trade-offs

- An unpaired matching item: the icon moves from 1 px left of the item text to 2 px right of it
  → accepted (Clarifications 8). The numeric field of PR #860 gets the same shift when both are
  merged.
- A two-digit badge in matching (10 or more pairs) is wider than the slot, so a few px of offset
  stay, depending on the font → accepted (Clarifications 10).
- The wrapping width is 5 px narrower, so a long message may gain a line → `FieldError` already
  wraps anywhere; no overflow.
- A later change to the `ChoiceInput` size or the row padding moves the option text and not the
  message → the `R5-S5` measurement catches it.

## UI design

### Screens touched

The student lesson page (`/student/courses/:courseId/lessons/:lessonId`): a test item with a
marked question, and a matching item with a marked left item.

### Layout (desktop and 360 px)

The same rule at every width: the message starts at `--border-width` + `--space-group` and ends
at `--space-group`; its icon takes an `--icon-size` wide slot. It wraps under its own text edge.
No change of structure or vertical spacing.

### States per screen

Only the error state changes (a test question marked by a 400; a matching item marked by a 400
or left unpaired after "Send"). Empty, loading, disabled and success states have no message and
do not change.

### Copy

No new or changed i18n key or text.

### a11y

No change to focus order, keyboard or `aria-*`.

### Components and tokens

Reused: `ui/UnitMessages`, `ui/FieldError`. Tokens: `--border-width`, `--space-group`,
`--icon-size`, `--icon-size-small`, `--space-inline`. No new token.

### Visual plan

#### Lesson page, test item, marked question (400)

- Hierarchy: primary is the question and its option rows; secondary the message (danger `--text-small`, alert icon); tertiary "Clear choice".
- Layout: message `--space-inline` below the last option; `.inset` starts at `--border-width` + `--space-group`, ends at `--space-group`.
- Icon: 16px glyph centred in a `--icon-size` column under the radio or checkbox; message text on the option text's edge. Checked and idle rows alike.
- Tokens: `--border-width`, `--space-group`, `--icon-size`, `--icon-size-small`, `--space-inline`. No new token. Density unchanged.
- 360 and 320 px: same rule; the message wraps under its own text edge.

#### Lesson page, matching item, unpaired left item (after "Send")

- Hierarchy and vertical spacing unchanged (`--space-inline` below the button, `--space-group` to the next item).
- Icon moves 3px right (2px right of the item text); message text 41px from the button edge.

#### Lesson page, matching item, 400 at a paired item

- Icon centred under the pair badge; message text on the item text's edge (1-digit badge).

States not changed: idle, hover, focus, disabled, loading, success, result rows, previews (no messages there).

### Live-check items

- `/student/courses/:courseId/lessons/:lessonId`, student, `en` and `ru`, 360 and 320 px: test item marked by a 400 (teacher turns "Several answers are correct" off after the page loaded); message wraps, text on the option text edge, no side scroll. Phone widths are not shot.
- Same route, student, `en`, 1280 and 360 px: radio question marked (the student picks the last of 3 or more options; the teacher then removes one option). Shot shows the checkbox case; the geometry is shared.
- Same route, student, `ru`, 360 px: matching unpaired and 400 marks (for the 400, the teacher changes a right text after the page loaded); long message wraps. Other width and locale.
- Same route, student, WebKit (Safari, iOS): native radio and checkbox width, message alignment. Engine not shot.
- Same route, student: matching with 10 or more pairs and a 400 (the teacher changes a right text after the page loaded), to see the accepted small offset. Overflow beyond the shot list.
- Same route, student, numeric item, only once #860 is on the branch base: invalid field message under the input. Not yet on this branch.

### Design rules in play

This excerpt is valid for this change only; on a conflict `design-code.md` wins.

- "**C3** Tokens only. Reuse an existing token first; add a new token only when none fits" (`project-rules.md#Resolved conflicts`)
- "CSS has no raw colours and no raw px or rem lengths ... custom properties are defined only in `tokens.css`" (`project-rules.md#Base rules`)
- "New UI built in a change meets these rules and WCAG 2.2 AA." (`project-rules.md#Base rules`)
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border (padding reduced by one border width so the text does not move), an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`." (`design-code.md#States`)
- "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them" (`design-code.md#Components/Fields`)
- "`--icon-size` | `1.25rem` | icons"; "`--icon-size-small` | `1rem` | icons inside badges, tree chevrons, field errors" (`design-code.md#Tokens/Controls and icons`)
- "`--space-inline` | `0.5rem` | siblings on one line"; "`--space-group` | `0.75rem` | inside a group: row padding, narrow page gutter" (`design-code.md#Tokens/Space (named by role)`)
- "Parents lay children out with `gap`; components do not carry outer margins." (`design-code.md#Space and shape`)
- "Decorative icons carry `aria-hidden="true"` and `focusable="false"`." (`design-code.md#Buttons, icons and tooltips/Icons`)
- "align the icon centre with the text centre, with a consistent gap (`--space-inline`)" (`refactoring-ui-patterns.md#Icon usage`)
- "Are labels, inputs and their messages aligned the same way on every form?" and "Is any element off by a few pixels, or is text not optically aligned with icons and controls?" (`visual-criteria.md#5. Alignment`)
- "Make optical corrections only after inspecting the rendered result." (`visual-layout.md#Apply`)
- "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping" (`design-code.md#Layout and screens`)
- "At 360 every page fits without horizontal scroll (`specs/web-client` R7)." (`design-code.md#Layout and screens`)
- "Errors inline next to fields; focus on error follows web-client R14-S12 and R17-S3 (C12)" (`checklist.md#Rules`)
- "In this project only desktop is shot (1280x800 and state crops)." (`index.md#Visual sources`)

### Shot list

Desktop 1280x800, `en`, student, lesson page. One change in two item types, so two full screens, fewer than the usual 3-5.
1. Full: test item with a marked question (the screen of the issue).
2. Full: matching item with unpaired items marked (the second user of `inset`).
3. Crop "before": the marked test question with a checked and an idle row (the look changes).
4. Crop "after": the same crop.
5. Crop "after": a matching item marked by a 400, with its badge (the second alignment case).
6. Crop "before": a matching item with a marked unpaired item (its icon moves, Clarifications 8).
7. Crop "after": the same crop.
8. Only if #860 is on the base when shooting: crop of an invalid numeric field with its message.
