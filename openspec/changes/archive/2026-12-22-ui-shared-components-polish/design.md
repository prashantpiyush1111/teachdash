# Design

## Context

See proposal.md. All changes are in the shared components of `frontend/src/ui`; pages set no `className`. Today: an idle `Button` with a `busyLabel` renders bare text (only busy, `rowAction` and `reserveLabel` wrap the label); `.button` has padding `--space-group` (12px) and a `--border-width` (1px) edge, an icon-led button `--space-group - --button-icon-inset` (9px); the menu fills `.action:hover, .action:focus`, with no hover media query; `Dialog` already reopens on a native `close` while busy.

## Goals / Non-Goals

**Goals:** the seven items of #564 and the comment points of D10 and D11, with existing tokens.

**Non-Goals:** the D12 points; new tokens, components, keys or dependencies; other button groups (D2); `closedby`.

## Decisions

### 1. Busy width (D1, D11)

In `Button.tsx`, `const reserved = reserveLabel ?? busyLabel` feeds the existing reserve branch; the busy and `rowAction` branches are unchanged. The busy label is then generated text of an `aria-hidden`, `visibility: hidden` span, in neither `textContent` nor the name. The comments on `busy` and `reserveLabel` are corrected. Rejected: a measured `min-width` (needs a `style` attribute, blocked by the style CSP rules of R29-S2).

### 2. Start edge (D2, D3)

Two classes in `Button.module.css`, put on group containers by importing that module (as `ButtonLink.tsx` does):

```css
.startEdge { margin-inline-start: calc(-1 * var(--space-inline)); }
@media (min-width: 64rem) {
  .startEdge { margin-inline-start: calc(-1 * (var(--space-group) + var(--border-width))); }
}
.startEdgeTree {
  margin-inline-start: calc(var(--row-action-size) / 2 - var(--space-group) - var(--icon-size) / 2
    + var(--button-icon-inset) - var(--border-width));
}
```

Arithmetic, with the content edge at x = 0 and a shift S:

| button | box | first ink |
|---|---|---|
| word only | S | S + border 1 + padding 12 = S + 13 |
| icon-led | S | icon box at S + 1 + (12 - 3) = S + 10; ink at about S + 13 |

The icons are drawn in a 20-unit view box at 20px, stroke 1.75: the plus and the pencil start at x = 4, so their ink starts 4 - 0.875 = 3.1px inside the icon box, which is `--button-icon-inset` (3px). The inset cancels: **one value, -(group + border) = -13px, puts both the word and the glyph on the edge.**

- From 64rem, S = -13: word label at 0; icon box at -3, plus ink at +0.1. The outline has `--space-block` (20px) of padding and the course page `--space-page` (32px), so the box (-13) and the ring (-17: offset 2 + width 2) are not clipped.
- Below 64rem, S = -8, the gutter is 12px: box at x = 4, ring outer edge at x = 0; label and ink 5px right of the edge. S = -13 would put the box at x = -1.
- Tree: the chevron centre is at `--row-action-size` / 2 and the icon centre of an icon-led button at S + 1 + 9 + 10 = S + 20, so the formula of `.startEdgeTree` is S = chevron centre - 20 (pane padding 12, not clipped by the pane's `overflow-y: auto`).
  - Fine pointer (`--row-action-size` 32px): S = -4; chevron centre 16, "Add lesson" icon box 6, centre 16. Lesson name text 32 + 4 = 36, button label 6 + 20 + 8 = 34.
  - Touch from 64rem (`--row-action-size` 44px): S = +2; chevron centre 22, icon centre 22. "Hide" takes the same class, so its box also moves 2px right of the content edge and its icon is centred under the chevrons; nothing is clipped. Lesson name text 48, button label 40: the label alignment is claimed for a fine pointer only.

Checked against the callers: `BuilderHeader` `.actions` and `.tree` (from 64rem `.actions` has no inline padding and no inline margin of its own); `PartOutline` `.actions` and `.add`; `ItemPicker` puts `.startEdge` on the `.picker` container itself, with no wrapper around the trigger (see below); `LessonTree` `.hide` and `.add` (structure unchanged); `ButtonRow` gets a `startEdge` prop, and `CoursePage` wraps "Assign student" in `<ButtonRow flush startEdge>`.

`ItemPicker`: below 64rem the inline panel moves with the button, so it stays left-aligned with it (web-content-items/R2-S7, unchanged). `.picker` stretches to the part, so the negative margin widens it to the left and its right edge stays; its only children are the button and the panel (the error banner is inside the panel). The panel becomes `inline-size: min(100% - var(--space-inline), var(--picker-width))`, so it is never wider than the part: at 360 it is 320px from x = 4; at 320 it is 296px, the part's width, from x = 4, where `min(100%, ...)` would give 304px. From 64rem the panel is `position: fixed`, has its own width rule and is placed from the button by `pickerPlacement`, so it follows the button.

`BuilderHeader.module.css` (added in the code phase): below 64rem the `.actions` row spans the screen and holds its own `--space-group` padding, so a negative margin would put its box 8px off screen. There the margin stays 0 and the shift comes out of the start padding (`--space-group` - `--space-inline`); the buttons stand at the same x = 4.

web-content-items/R21-S1 says the head row is "left-aligned"; it is not edited: the group is still at the left, only pulled into the gutter.

Rejected: a wrapper around the trigger (the panel would stay while the button moves); a `Button` prop on the first button (wrapped lines stay indented); a selector on every quiet button (moves row and pager buttons); compact padding (5px left everywhere).

### 3. `ariaDisabled` type (D4)

The props become the base object intersected with `{ variant: 'secondary' | 'muted'; ariaDisabled?: boolean } | { ariaDisabled?: never }`; the literal `variant?:` union line stays in the base (the R27-S2 test reads it). `ErrorWithRetry` spreads `{ variant: 'secondary', ariaDisabled: busy }` or `{ variant: 'primary' }`. No runtime change.

### 4. Menu fill (D6)

`Menu.module.css`: a `.action:focus-visible` rule gives the sunken fill, and `.action:hover` moves into `@media (hover: hover)`. Both fills come before `.action:active`, so the pressed fill stays visible (the `.action:focus-visible` outline-offset rule stays where it is). In the same media block, also before `.action:active`:

```css
.menu:has(.action:not([aria-disabled='true']):hover) .action:focus-visible:not(:hover):not(:active) { background: transparent; }
```

`.action[aria-disabled='true']:focus` becomes `:focus-visible` and stays after the `[aria-disabled]:hover, :active` transparent rule. The `:not([aria-disabled])` keeps a hovered busy item from emptying the focused one; `:not(:active)` keeps the pressed fill of a focused item held by Space while the pointer rests elsewhere. Probe: after a pointer open the script focus does not match `:focus-visible` (Chromium, WebKit); after a keyboard open or an arrow it does. Rejected: focus following the pointer (a behaviour change).

### 5. Escape while busy (D7)

In `Dialog.tsx`, an effect that runs only while `busy`: a capture `keydown` listener on `document` that calls `preventDefault()` for `Escape` and nothing else; removed when `busy` ends or on unmount. On the document because focus can be on `<body>` while the controls are disabled. Probe: 3 presses give no `cancel` and no `close` in Chromium 156 and WebKit 27.2, and Escape works again when idle. The `cancel` and `close` handlers stay for Android back and a scripted close.

`closedby="none"` is rejected: Chrome/Edge 134, Firefox 141 and Safari 27.3 support it, but with it nothing intercepts Android back while busy, so by the HTML standard the browser may go back a page.

### 6. TextLink, row icon, long names (D9, D10, D5)

- `.link` gets `text-underline-offset: var(--underline-offset)`; all callers take it.
- `.withIcon.rowAction > .labels { margin-block-start: calc((var(--icon-size) - var(--text-small) * var(--line-height-tight)) / 2); }` = (20 - 15.6) / 2 = 2.2px, the measured offset. `align-self: baseline` stays, so the label stays on the name's baseline. Rejected: removing the baseline (the label moves 5-6px). The wrap test narrows the button, because no `ru` row label wraps at 360 today. `.withIcon` itself is unchanged (R27-S8).
- No CSS for long names: `body { overflow-wrap: anywhere }` is inherited.

### 7. `design-code.md` wording (D15)

- `#Components/Menu`, for "hover and focus on the sunken fill": the sunken fill on keyboard focus (`:focus-visible`) and on hover (only where the primary input hovers), one item filled at a time: while the pointer rests on another enabled item, the focused item keeps its ring and loses its fill.
- `#Button roles`, one new bullet: the quiet button groups under a heading or list on the lesson page, and "Assign student" on the course page, are shifted so that the label or the icon's glyph is on the content edge from 64rem and nearer it below: by `--space-group` plus `--border-width` from 64rem, by `--space-inline` below, in the lesson tree so that the icon centre is on the centre line of the lesson chevrons (half `--row-action-size` minus `--space-group`, half `--icon-size` and `--border-width`, plus `--button-icon-inset`); a departure from "components do not carry outer margins".
- `#States` Loading, for "its minimum width is kept": its width does not change, because the width of the longer label is reserved while idle.

## Files

| file (under `frontend/src/`) | change |
|---|---|
| `ui/Button.tsx` | decisions 1 and 3 |
| `ui/Button.module.css` | `.startEdge`, `.startEdgeTree`, the row icon rule; the comment on `.labels` |
| `ui/ItemPicker.module.css` | decision 2: the inline panel's width |
| `ui/BuilderHeader.module.css` | decision 2: the shift of the head row below 64rem |
| `ui/EditorFooter.tsx`, `ui/AnswerFrame.tsx` | remove the duplicate `reserveLabel` |
| `ui/ErrorWithRetry.tsx` | the typed spread |
| `ui/BuilderHeader.tsx`, `ui/PartOutline.tsx`, `ui/ItemPicker.tsx`, `ui/LessonTree.tsx`, `ui/ButtonRow.tsx`, `pages/CoursePage.tsx` | decision 2 |
| `ui/Menu.module.css` | decision 4 |
| `ui/Dialog.tsx` | decision 5, and its comment |
| `ui/TextLink.module.css` | decision 6 |
| `.agents/design/design-code.md` | decision 7 |

## Callers and existing tests

Buttons that get wider while idle (en): Assign, Sign in, Set password, Change password, profile Save, the Rename dialogs, Deactivate, Turn off link; (ru): Set password, Attach, profile Save, Rename, Sign in. Stacked dialog buttons below 64rem, full-width buttons, Send and the editor Save do not change. No non-row button has both `icon` and `busyLabel`. `ariaDisabled` callers: `ErrorWithRetry` (secondary), `EditorPane` (secondary), `StudentLessonsPage` (muted). Menu caller: the Profile menu (`Rail.tsx`) and `e2e/fixtures/menu.tsx`.

| test | scenario | change |
|---|---|---|
| `ui/Button.test.tsx` (idle, `querySelector('span')` null) | web-client/R29-S1 | the reserved busy label, not in `textContent` or name |
| `ui/Button.test.tsx` (`ariaDisabled` cases) | web-course-students/R3-S6 | `variant="muted"` (type); assertions unchanged |
| `e2e/busyButton.spec.ts` (`expectNotNarrower`) | web-client/R29-S2 | equal width |
| `e2e/adminDialogs.spec.ts` | web-client/R32-S3 | repeated Escape, events counted, a failed run |
| `e2e/itemsPhone.spec.ts` | web-content-items/R2-S7 (text unchanged) | added check at 320 CSS px: panel width at most the part's 296px, right edge at most 300px; no assertion removed |
| `e2e/menu.spec.ts` | web-client/R35-S7 | new test: fills and pressed fill |
| `e2e/rail.spec.ts` | web-client/R35-S7 | new test on the Profile menu with the logout held |
| `e2e/lessonMarks.spec.ts` ("Add lesson" `left` = content left) | web-content-structure/R20-S1 | the tree shift and the icon under the chevrons, per pointer |
| `e2e/lessonMarks.spec.ts` (`box.x` = `h1.x`) | web-content-structure/R20-S12 | the icon box at the edge minus the inset |
| `e2e/lessonMarks.spec.ts` (inset = `--space-group`) | web-content-structure/R20-S13 | group minus inline |

Expected to stay green, run them: `Button.test.tsx` other R29 and R45-S4 tests (R45-S4's plain button has no `busyLabel`), `Field.test.tsx`, `LessonPageMarker.test.tsx`, `cssRules.test.ts` (R27-S2, R27-S8), `e2e/rail.spec.ts` R36-S30, `e2e/itemsPhone.spec.ts` (R2-S7) and `e2e/items.spec.ts`. A test that expects the text of an idle button with a `busyLabel` to be the button itself now finds a `span`; the full Vitest run shows such cases. Any other existing test that fails is reported, not edited, unless D16 covers it.

## Risks / Trade-offs

- [Set password ru grows by 56px for a short word] -> accepted by D1; undo by removing the fallback.
- [R36-S30 presses the pointer on the keyboard-focused busy item; WebKit drops focus on mousedown] -> run it on all 3 projects.
- [`:has` for the menu] -> Chrome 105, Firefox 121, Safari 15.4; without it two fills show, nothing breaks.
- [The `ButtonRow` around "Assign student" is a flex box, the button was inline in a block] -> a height change of a few px against the "Loading..." reserve is possible; the course page shots and tests show it.
- [A tooltip inside a busy dialog] -> the listener does not stop propagation, so other Escape handlers still run; R32-S7 covers the idle case.

## UI design

### Screens touched

Lesson page and course page (start edge); every screen with a submit button whose busy label is longer (width); the Profile menu; admin modal dialogs and every other `Dialog` (Escape while busy); tables with row actions; text links.

### Layout (desktop and 360 px)

No new element and no changed order. Desktop: the groups of D2 move 13px left (the tree 4px; 2px right on a touch screen). 360: they move 8px left; widened buttons are only profile Save and Change password (others are full width or stacked). No ASCII sketch: no significant layout change.

### States per screen

| screen | empty | error | loading | disabled | success |
|---|---|---|---|---|---|
| Lesson page, course page | unchanged | unchanged | kept rows and reserves unchanged | unchanged | unchanged |
| Forms and dialogs | unchanged | button back to idle, same width | busy label, same width; Escape does nothing in a dialog | unchanged | unchanged |
| Profile menu | n/a | unchanged | busy Log out filled only with keyboard focus | unchanged | n/a |
| Table rows | unchanged | unchanged | icon centred on the busy label too | unchanged | unchanged |

### Copy

No new or changed i18n key.

### A11y

Focus order, keyboard use and `aria-*` are unchanged. The reserved label is `aria-hidden` and `visibility: hidden`. The focus ring is whole at 360. Escape in a busy dialog does nothing, as R32 asks. The menu's focused item always keeps its ring.

### Components and tokens

Reused: `Button`, `ButtonRow`, `BuilderHeader`, `PartOutline`, `ItemPicker`, `LessonTree`, `Menu`, `Dialog`, `TextLink`. New component: none. New token: none.

### Visual plan

- Lesson page, idle: hierarchy unchanged (h1, parts and items, quiet actions). From 64rem the glyphs of the head actions, part actions, "Add item", "Add part" and "Show lessons" are on the h1 and part-name edge. Shift `--space-group` + `--border-width` from 64rem, `--space-inline` below. Hover fill extends left into the gutter by design. Tree: "Add lesson" and "Hide" shifted so their icons are on the centre line of the chevrons (4px left with a fine pointer, 2px right on touch); with a fine pointer the label is under the lesson names (within 2px); density unchanged.
- Course page, Students: the "Assign student" glyph on the h2 and table-text edge; the "Loading..." to button swap keeps the edge. Lesson rows unchanged.
- Dialogs, login, set password, profile: primary and danger keep one width idle and busy, label centred; the secondary button never moves. Below 64rem unchanged except the profile buttons. No colour or height change.
- Profile menu: pointer open, no fill on the focused first item, the hovered item is the only fill; keyboard, `--color-surface-sunken` fill and inset ring; resting pointer with arrows, fill on the hovered item, ring only on the focused one; busy item, dimmed children, fill only with keyboard focus.
- Admin teachers, courses, students rows: icon centre = label centre; the label stays on the name baseline; button heights unchanged, the row is 2.2px taller (77.4 to 79.6px at 1280), because the centred label sits 2.2px lower in its button and the name follows its baseline (measured in the code phase, accepted).
- Text links: underline at `--underline-offset`; colour and weight unchanged.

### Live-check items

- `/teacher/courses/:id/lessons/:lessonId`, teacher, ru, 360: head "Переименовать"/"Просмотр", part actions, "Add item"/"Add part" focused: ring whole, no horizontal scroll (phone width, not shot).
- Same route, ru, 1024: "Show lessons" and drawer "Add lesson" alignment and ring (other width and locale).
- `/teacher/courses/:id`, teacher, ru, 360: "Assign student" edge and ring (not shot).
- `/profile`, ru, 360 and `/set-password`, ru, 1280: wider idle buttons (other locale and width).
- `/admin`, admin, ru, 1024 and 360: wrapped row actions, icon position, "Deactivate" danger text (other locale and width).
- Profile menu, teacher, 360 touch: no sticky fill; desktop Safari: mouse open and arrows (touch and browser not shot).
- `/join`, signed-in student, 360, very long teacher name: wraps inside the button (not shot).

### Shot list (desktop 1280x800, en, `frontend/screenshots/ui-shared-components-polish/`)

Full screens:

1. Lesson page as teacher, before and after: start edge of head, parts, tree.
2. Course page as teacher, before and after: "Assign student" edge.
3. `/admin` with row actions, before and after: icon alignment (also shows the name link underline).

Crops:

4. `teacher-menu-item-hover-en-1280.png`, before and after (pointer open, another item hovered): the issue names it.
5. Menu, keyboard focus on one item with the pointer resting on another: the second state of the rule.
6. Assign dialog buttons, idle (before and after) and busy: the width and "Cancel" position.
7. "Add part" focused: the ring of a shifted button.
8. Login primary button, before and after: the widened idle width outside a dialog.
9. Busy Log out menu item with keyboard focus, logout held (`teacher-menu-logout-busy-en-1280.png`): its fill now follows `:focus-visible`.
10. Busy admin row action with its icon, request held (`admin-row-action-busy-en-1280.png`): the icon rule also applies to the busy label.
11. A part with its shifted "Rename / Up / Down" row shown and the pointer on its "Add item" (`part-actions-hover-en-1280.png`): the hover fill of a shifted quiet button.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form (...), `aria-busy="true"`, and its minimum width is kept so the layout does not jump."
- `design-code.md#States`: "Hover: one step. (...) Hover is applied only under `@media (hover: hover)`, so a tap on a touch screen leaves no sticky hover."
- `design-code.md#States`: "`:focus-visible` shows a `--border-width-strong` outline (...) on every interactive element; `outline: none` is never used. Where a row meets a pane edge the outline is inset so it is not clipped: (...) menu items (...) by `calc(-1 * var(--border-width-strong))`."
- `design-code.md#States`: "Disabled (...) One exception, the focus-keeping pending retry: `aria-disabled="true"` and no native `disabled` (...) its label and edge are dimmed (...) no hover or press fill, presses ignored, no `aria-busy`."
- `design-code.md#Components/Menu`: "Items are `--control-height` high, icon + word, hover and focus on the sunken fill." "Opening the menu focuses the first actionable item" (the fill wording changes here).
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Height `--control-height`, padding `0 var(--space-group)`, weight 600 (...) (`--space-adjacent` and `--space-inline` padding for a compact one)." "Create and page-level quiet actions are icon + word".
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Admin row actions are icon + word at every width, in `--text-small`, icon muted".
- `design-code.md#Components/Dialog`: "foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first"; the close button is "pulled `--space-inline` into the right padding".
- `design-code.md#Components/Data table`: "Title (a link to the course screen, accent text with `--underline-offset`)".
- `design-code.md#Components/Tree (lesson tree)`: "Below the lessons: a quiet "Add lesson" button (icon + word)."
- `design-code.md#Space and shape`: "Parents lay children out with `gap`; components do not carry outer margins." "Buttons never touch fields, cards or each other". The start-edge shift is a negative margin set by the parent group's class, a departure.
- `design-code.md#Copy and languages`: "text wraps and is never truncated"; `#Layout and screens`: "At 360 every page fits without horizontal scroll".
- `project-rules.md#Base rules`: tokens only; pages set no `className`, so the start edge is applied inside `src/ui`.
- `visual-criteria.md#5. Alignment`: "Do elements share clear left edges (...)?" "Is any element off by a few pixels, or is text not optically aligned with icons and controls?"
- `refactoring-ui.md#6. Icons` / `refactoring-ui-patterns.md#Icon usage`: "align the icon centre with the text centre".
- `accessibility.md#Focus visible (2.4.7)`: never remove focus outlines without a replacement; 2.5.8 targets unchanged.
- `checklist.md#Hover & Interactive States`: "Interactive states increase contrast: hover/active/focus more prominent than rest".

## Migration Plan

Frontend only, no Flyway migration, no new dependency. Rollback: revert the PR.
