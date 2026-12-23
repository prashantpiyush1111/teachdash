# Design

## Context

`.labels` in `frontend/src/ui/Button.module.css` is a one-cell grid that holds the shown label and a hidden one, so the button keeps the width of the longer. It sets no `align-items`, so a shown label with fewer lines sits at the top of a cell as high as the hidden one, while the icon is centred on the cell. See proposal.md, "Why".

## Goals / Non-Goals

**Goals:** the shown label is centred in the shared cell; the e2e test proves it with any platform's fonts.

**Non-Goals:** no row baseline guarantee for wrapped labels; no new dependency; no Flyway migration.

## Decisions

- **`align-items: center` on the shared `.labels` rule.** Alternatives: only `.rowAction > .labels` (same baseline residual, and submit and dialog buttons stay top-aligned); also `.inactive { order: 1 }` to move the baseline to the shown label (a second rule for a state not seen at real widths, worse in some 3/4 and 4/7 line cases).
- **The e2e test steps over widths.** Only the last step of the test at `busyButton.spec.ts:329` changes. At 360 in `ru` it sets the button's width through the CSSOM, for example 120 to 320 px in steps of 10, and expects centring within 2 px at each width, idle and then busy with the request held. After the sweep it expects that it met a wrapped label and a label with fewer lines than the hidden one. The "label wraps" check therefore applies to the sweep, not to one width: with other fonts the visible label may have one line at 180 px. All other assertions stay (idle and busy within 1 px at 1280, the baselines).
- **The hidden label's lines come from its own content.** The reserve is `::before` text, so a Range cannot read it, and before the fix its box is stretched to the cell. While measuring, the test sets `align-self: start` on the hidden span through the CSSOM, divides its height by its line height and then removes the override.
- **The CSS rule also has a unit check** in `Button.test.tsx`, next to the R29-S2 one: it covers non-row buttons, which the e2e test does not measure.

## Risks / Trade-offs

- [A future narrow actions column at 64rem or wider makes a busy row button wrap, and the busy text sits 7.8 px off the row's name] → accepted (proposal, decision 7); not seen at 768-1920.
- [Linux fonts move the width bands] → the sweep is wide and the test fails if it meets neither case.
- [The busy sweep covers only a busy label longer than the idle one] → the busy-shorter case uses the same rule and is a live-check item.

## UI design

### Screens touched

Every screen with a `Button` that has a hidden second label: `/admin` teacher rows, `/teacher/students` rows, the profile and dialog submit buttons.

### Layout (desktop and 360 px)

Unchanged: same button size, width, horizontal position and density. At 1280x800 with default text nothing changes. At narrow widths with large text, a label with fewer lines than the reserve moves from the top of the cell to its centre.

### States per screen

- Empty, error, success: unchanged.
- Loading (busy): the busy label is centred in the cell with its icon; width as before.
- Disabled: unchanged look; the label is centred as when idle.

### Copy

No new or changed i18n key or text.

### A11y

No change to focus order, keyboard behaviour or `aria-*`; no DOM moves.

### Components and tokens

`Button` (reused). No new or changed token.

### Visual plan

Screen `/admin` teacher rows and `/teacher/students` rows (row action button), any width, idle and busy:

- Hierarchy unchanged: name primary, row action secondary (muted icon, `--text-small`), hidden reserve invisible.
- Only change: the shown label is vertically centred in the shared label cell, so the icon sits on its centre also when the reserve has more lines.
- Tokens: none new, none changed. Layout, density, button size: unchanged.
- One-line and equal-line labels: pixel-identical to today.

Profile and dialog submit buttons with busy labels, large text on narrow screens:

- The shown label moves from the top of the reserved cell to the button's centre. Same tokens, size and hierarchy.

### Live-check items

- `/admin`, admin, `ru`, 320 px, browser text 20px: idle "Ссылка для сброса пароля" has its icon on the label's centre. Not a full shot: needs a browser setting (Chromium: settings or CDP `Page.setFontSizes`).
- `/teacher/students`, teacher, `ru`, 360 px, text 24px: press the reset link; busy «Создание ссылки…» is centred with its icon. Busy-shorter case, no test or shot.
- `/admin` "Add teacher" dialog, admin, `ru`, 320 px, text 24px: "Создать учителя" idle and busy are centred in the button. Non-row case.
- `/admin`, admin, `en` and `ru`, 1280 px, default text: rows look as before, name and action on one baseline, idle and busy.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form (...), `aria-busy=\"true\"`, and its width does not change, because the width of the longer label is reserved while idle, so the layout does not jump."
- `design-code.md#States`: "The same grammar for every component."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Height `--control-height`, padding `0 var(--space-group)`, weight 600, `--space-inline` between icon and word"
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Admin row actions are icon + word at every width, in `--text-small`, icon muted"
- `design-code.md#Layout and screens`: "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths (...), not by truncating."
- `design-code.md#Copy and languages`: "Labels are not shortened to fit: a long Russian label wraps"
- `refactoring-ui-patterns.md#Icon usage`: "align the icon centre with the text centre, with a consistent gap (`--space-inline`)"
- `visual-criteria.md#5. Alignment`: "Is any element off by a few pixels, or is text not optically aligned with icons and controls?"
- `project-rules.md#Resolved conflicts` C3: "Tokens only. Reuse an existing token first"
- `accessibility-wcag22.md` 1.4.4: "Text can be resized to 200% without loss of functionality"

### Shot list

Departs from "desktop 1280x800" and "3-5 full screens": nothing changes there at any size measured, so those shots would be identical. No full screens. Capture with CDP `Page.setFontSizes` (`standard: 20`), Chromium only.

1. Before (crop): `/admin`, `ru`, 320 px wide, text 20px, the "Ссылка для сброса пароля" row button, keyboard focused so its box shows. Reason: the reported look.
2. After (crop): the same. Reason: the fix.
