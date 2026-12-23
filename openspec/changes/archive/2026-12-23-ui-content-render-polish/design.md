# Design

## Context

The renderer is `frontend/src/ui/Content.tsx` (one layout effect that sets the Markdown HTML and draws the formulas), `Content.module.css` and `contentMarkdown.ts`; the host boxes are the builder preview in `EditorPane.tsx` (sunken) and the student reading area (white). `tokens.css` has no code face and no code size. See proposal.md for the motivation and the decisions asked.

## Goals / Non-Goals

**Goals:** the seven items of #573 plus the no-`tabindex`-in-a-link rule, as R4 and R6 of `web-content-items` say; existing tokens first, E1's two tokens only; one tracker shared by the cue and the inline formula.

**Non-Goals:** the points of D13 and the other comments on #573; the code block fill on a sunken host; any new colour, radius, shadow, copy or i18n key; motion on the cue.

## Decisions

Each decision: reason, and how to undo. E1 to E5 are the engineer's (proposal.md Clarifications); D1 to D13 were decided by the main agent on the engineer's delegation, D14 to D18 (decisions 11 to 15, routine) after spec critique round 1, and D19 and D20 (decisions 16 and 17, routine) after the spec gate, D21 in the code phase, and D22 and D23 (decision 18 and Out of Scope) after the code gate.

1. **Tokens (E1).** `--font-code: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace` and `--text-code: 0.9em` in `tokens.css`. Inline code and `pre` use them; `pre code` says `font-size: inherit` so 0.9 does not compound to 0.81. Reason: no token names a code face or size (project rules C3); system fonts only (constitution section 10). In a heading code is 18 px, in prose 15.3 px, in a cell 14.4 px, all above `--text-small`. Undo: remove the two tokens and the declarations.
2. **Scroll cue (D5).** A small tracker (ResizeObserver plus a scroll listener, guarded by `typeof ResizeObserver` as `ItemPicker.tsx` and `Rail.tsx` do) writes a `data-more` state (`start`, `end`, both or none) on each region only when its value changes; the CSS paints two scroll-attached gradient layers from `--color-tree-guide` to transparent, `--space-section` wide, under the content. The code region uses `background-color`, not the `background` shorthand, so the layers survive. Measure only in the observer callback (after layout, reads then writes); a font load changes the observed child's size and is caught. Rejected: a CSS-only fade (the host fill is unknown for a table or formula), overlay pseudo-elements on a wrapper (breaks the `region.className` and `parentElement` assertions and R5-S2), `animation-timeline: scroll()` (Safari before 26 and Firefox get nothing; the token lint rejects the custom property in `@keyframes`), `mask-image` (hides the ring edge). A gradient is not a `box-shadow`, so "shadow only on overlays" holds; forced colours drop it and the classic scrollbar remains. Undo: other token or width in CSS, or remove the layers.
3. **Table sizing (D1).** `inline-size: max-content; min-inline-size: 100%` on the table and `max-inline-size: 30ch` on each cell (`ch` is not linted; `min-inline-size: 8ch` is the precedent). Measured at a 328 px region: five short columns 604 px either way; the long-cell table 1305 px without the cap, 438 px with it. `30ch` is a first value, confirmed in the narrow-container crop. Undo: drop the cap.
4. **Inline formula reach (D8, D4, E4).** `contentMarkdown.ts` leaves `tabindex` off the inline wrapper inside a link (a rule in the Markdown render step, so jsdom proves it). Outside a link the wrapper keeps `tabindex="-1"` until the tracker measures; the tracker sets `tabindex="0"`, `role="group"` and the name from the existing `content.scroll.formula` key only while it overflows, and restores `-1` without `role` and `aria-label` when it stops, but not while the wrapper has focus: the restore happens when it loses focus (D15; a focused wrapper keeps focus and its attributes until then). R5-S26 to R5-S30 say the wrapper has `tabindex="-1"` and no `role` only while the formula fits its line, so R5 is in the delta (D14, decision 11); their tests keep short formulas and stay true. Inside a link an over-wide formula is left unattributed: Chromium adds a nameless tab stop after the link, WebKit none. Rejected: `overflow-x: clip` inside links (the part beyond the column becomes unreachable, WCAG 2.1.1); no attribute until measured (the wrapper would then differ from R5-S26 anyway). Undo: `overflow-x: clip` in links; or drop the tracker's attribute writes.
5. **Sunken host signal (D6, E2, D3).** `data-surface="sunken"` on the preview box in `EditorPane.tsx`; the fixture sets it for `host=sunken`; `Content.module.css` gives inline code the `--color-surface` fill under it (white on `#e9f0f4` is 1.15:1; the `--color-divider` edge on white is 1.39:1, on sunken 1.21:1). Rejected: a `Content` prop through `View` (changes the registry contract, R7) and a React context. The code block on a sunken host is left as it is (D3). Undo: remove the attribute and the rule.
6. **Marker gap (D7).** `ol > li { padding-inline-start: var(--space-adjacent) }`: the marker stays, the text of ordered items moves 4 px right, the ring is 5.5 px clear instead of 1.5 px (D45 accepts 2 to 4 px). Bullets are 11 to 12 px from the content already. Rejected: `--focus-offset` (3.5 px, closer to the 2 to 4 px) and all lists. Undo: one CSS rule.
7. **design-code.md (E3, D2, D12).** In the code phase, with the tokens: add the `--font-code` and `--text-code` rows to "Tokens > Type" and the code-font exception to "Type". Nothing else under `.agents/design/`; no Departures line, no `project-rules.md` change. Undo: revert the two edits.
8. **Test changes (D10).** The R6-S3 Playwright test Tabs the `overflow` sample whose `WIDE_INLINE` formula now becomes the first tab stop, so its closing "Tab does not visit an inline formula" expectation is rewritten (the inline case moves to R6-S8). No assertion is weakened; a fresh `reviewer` checks that test diff against R6-S3 and R6-S8.
9. **R6-S2 rename (D9).** Archive renames the main-spec scenario to "Code uses the code font".
10. **Shots fixture.** `frontend/e2e/fixtures/content.tsx` gets `host=surface` (white reading area; the student host is white, `design-code.md#Components/Lesson and homework (student)`); the prose and maths samples are shot on it.
11. **R5 in the delta (D14).** MODIFIED R5 is the whole requirement copied from the main spec (R5-S1 to R5-S36); R5-S26 to R5-S30 carry "while the formula fits its line" and point to R6-S8. Reason: the old text says the inline wrapper has `tabindex="-1"` and no `role="group"`, false for a wide formula outside a link. The R5 titles stay (openspec 1.15.0 cannot rename a title in a MODIFIED delta). Undo: drop R5 from the delta and say the exception in R5-S26 only at archive.
12. **Focused wrapper (D15).** One rule in R6-S8, decision 4, Risks and task 3.2: restore `-1` without `role` and `aria-label` when the formula fits again, but not while the wrapper has focus; on blur. Reason: one rule for spec, design and test; removing attributes from a focused element is the unsafe case. Undo: restore at once and keep focus (`tabindex="-1"` keeps it).
13. **Re-render (D16).** R6-S12 covers a text edit: the tracker drops the observers of removed regions and re-measures the new ones, so no stale cue or attribute stays. Reason: the builder preview draws again on every keystroke. Undo: drop R6-S12 and its task.
14. **Sunken box proof (D17).** R6-S10 has an AND for the real preview box and task 4.1's Vitest carries the R6-S10 ID. Undo: drop the AND.
15. **Live checks and URLs (D18).** Live-check items 2 to 7 carry route, account and state; R6-S9 says a word over the cap stays whole. Undo: drop the THEN.
16. **web-client R24 in the delta (D19).** MODIFIED R24 is the whole requirement copied from the main spec; R24-S1 says 95 names and names `--font-code` and `--text-code` under "Type"; R24-S2 lists their values. Reason: keep R24-S1 and `tokens.test.ts` in step, as every earlier token change did (ui-buttons-fields, ui-admin-teachers-search). Undo: delete the delta file and set the test back to 93 with the two tokens removed.
17. **tokens.test.ts (D20).** The R24-S1 test gets the two names and the count 95; no assertion dropped or weakened; a fresh `reviewer` checks the diff. Undo: as decision 16.
18. **Cue colour kept (D22, engineer must look).** The cue stays `--color-tree-guide` to transparent as R6-S7 says. Reason: another colour needs a new token, which E1 does not allow, or a change to R6-S7. The contrast cost is measured in Risks. Undo: a lighter end stop with a new token (an engineer decision, C5/E1) and R6-S7 reworded.

Size: about 190 production lines (tokens 2, CSS about 60, tracker in `Content.tsx` about 80, `contentMarkdown.ts` about 15, fixture and `EditorPane.tsx` about 12, `design-code.md` about 3) and about 330 test lines; one PR (D11). If it must be cut (E5), items 1 to 3 go first (R6-S2, S7, S9) and items 4 to 7 second (R4-S16, S19, R6-S3, S8, S10, S11); the tracker is built in the first and reused in the second.

## UI design

### Screens touched

No screen is new. The renderer is shown in the builder preview (teacher lesson page, `EditorPane.tsx`, a sunken box), the lesson preview and the student lesson page; here through the `/__content/` fixture route.

### Layout (desktop and 360 px)

At 1280 and at 360 the reading column, spacing and wrapping rules are unchanged. Differences: code is set in the code font at 0.9 of its parent; a scroll region shows its cue on the cut edge; a table is as wide as its content (cells capped at 30ch) inside its region, so a five-column table is about 600 px and scrolls at 360; the text of ordered items starts 4 px later (at 360 the item text loses 4 px of width, checked in the narrow crop). No sideways page scroll at 360 (R6-S4). No ASCII sketch: no new screen and no significant layout change.

### States per screen

- Empty: renders nothing (R4-S10), unchanged.
- Loading, error, disabled, success: not applicable; no state is added.
- Region states (new): fits (no cue), at rest (end cue), middle (both), at end (start cue); inline formula: fits (no tab stop), overflows (focusable group), inside a link (no attribute).

### Copy

No new copy and no new i18n key. The overflowing inline formula reuses `content.scroll.formula`: "Formula, scrolls sideways" (ru: "Формула, прокручивается по горизонтали").

### A11y (focus order, keyboard, aria-*)

- An over-wide inline formula outside a link: `role="group"`, `tabindex="0"`, `aria-label` from `content.scroll.formula`, global focus ring; Tab reaches it once in text order; the arrow keys scroll it (WebKit on macOS needs Alt+Tab, as `contentRender.spec.ts` already does).
- Inside a link: no `tabindex`, `role` or `aria-label` from the renderer (HTML content model for `a`); Chromium may add its own stop after the link.
- Table, code block and display formula regions: unchanged (`role="group"`, `tabindex="0"`, names of R6-S3). The cue is decoration: no element, no text, nothing for a screen reader.
- The focus ring stays outside the region at `--focus-offset`; ring colour and width are unchanged; no `outline: none`.
- Reduced motion: the cue has no motion (project rules C6).

### Components and tokens

- Reused: `--color-tree-guide`, `--space-section`, `--space-adjacent`, `--color-surface`, `--color-surface-sunken`, `--color-divider`, `--radius`, `--text-small`, the existing `content.scroll.*` i18n keys.
- New tokens, because none fits (project rules C3): `--font-code` (system monospace stack) and `--text-code` (0.9em), both in `tokens.css`, added only. No existing token, radius or shadow is changed or deleted.
- No new component: a tracker in `Content.tsx`, CSS in `Content.module.css`, one attribute in `EditorPane.tsx`.




### Visual plan

The renderer is one component with no page; the plan is per state. Existing tokens first; the only new tokens are E1's two. Density is reading density, no card, no shadow.

- **Prose on the reading surface (1280, `host=surface`).** Primary: headings; secondary: body at `--text-reading`; tertiary: markers, quote rule, code edge. Inline code: `--font-code`, `--text-code`, `--color-surface-sunken` fill, `--color-divider` edge, `--radius`, padding `--space-adjacent`. Ordered list: item text starts `--space-adjacent` later than today; marker unchanged. New tokens: `--font-code`, `--text-code` (reason: no token names a code face or size, C3/E1).
- **Prose on the sunken host (builder preview).** Inline code only: `--color-surface` fill, same edge; the code block keeps its fill (D3, R6-S10). Primary text unchanged. The only visible change is the lighter chip on `#e9f0f4`.
- **Maths, code, table at 1280.** Code block: `--font-code` at `--text-code`, `--space-group` padding, fill/edge as today (surface host). Table cells `--text-base`, header 600; five columns fit at 1280 so no cue shows; a fitting table fills the region (100% minimum). Inline formula and display formula unchanged.
- **Scroll region with more content (table, code, display formula; 1280 and 360).** Rest at the start: cue on the end side only; mid: both; at the end: start side only; fits: none. Cue = gradient `--color-tree-guide` to transparent, `--space-section` wide, behind the content, inside the region box. The focus ring stays outside the region at `--focus-offset`; the ring colour and width are unchanged. No transition. Forced colours: no cue (gradient dropped), classic scrollbar remains.
- **Table sizing at 360.** Table `inline-size: max-content`, `min-inline-size: 100%`, cells one line, cap `30ch` per cell (Q3). A five-column table is about 600 px wide, scrolls in its region with the end cue; row height is one line (35 px) instead of up to three.
- **Over-wide inline formula.** Not focusable while it fits. Overflowing (not in a link): `role=group`, `tabindex=0`, name from `content.scroll.formula`, global focus ring (ring 4 px outside the box; check against neighbouring lines), cue on its edges. Inside a link: link ring only; no attribute added by us.
- **Ordered list item opening with a focusable element (1280 and 360).** Ring 2 px away from the marker at least (5.5 px with `--space-adjacent`); text of the item shifts 4 px; nested lists keep `--space-block`; at 360 the item text loses 4 px of width (checked in the narrow crop).
- **Density and states not applicable:** empty renders nothing (R4-S10), no loading or error state is added; no new copy, no new i18n key.
- **Not in this plan (named so nothing is cut silently):** the formula error node, links, headings, block quote, thematic break, plain over-cap text: unchanged.
### Live-check items

1. Builder preview of #119 (the sunken host), teacher, en and ru: `/teacher/courses/<course id>/lessons/<lesson id>?item=<theory item id>`, a theory item whose text holds inline code, a code block, a five-column table and an ordered list; check the code chips against `#e9f0f4`, the cue and the code font. Reason: the sunken host is the real host check (issue); the shot list uses the fixture.
2. Phone widths 360 and 390, iPhone Safari (iOS 25 and 26) and Android Chrome, teacher account, the item-1 route and text in the builder preview, plus the student lesson page (student account, a lesson with the same text): the cue appears on the cut edge of a table, a code line and a display formula and disappears at the end; one-line table rows; the over-wide inline formula is reachable with an external keyboard or VoiceOver rotor (group named "Formula, scrolls sideways"). Reason: phones have no desktop shot; overlay scrollbars are hidden there.
3. Russian at 360, route `/__content/?lang=ru&sample=tableRussian&host=surface` (no account) and the item-1 route with `?lang=ru` (teacher): the `tableRussian` sample (`Деепричастие` and the other long words) and `?lang=ru` UI: names of the inline formula group («Формула, прокручивается по горизонтали»), cue on the table. Reason: other locale not shot.
4. Linux and Windows desktop (Chrome, Edge), teacher account on the item-1 route, state: theory item with a code block, a table and a wide inline formula in a link (Firefox desktop too): the monospace stack resolves (Liberation Mono, Consolas), Cyrillic in a code block, the paragraph line height does not grow; Firefox desktop: a wide formula in a link (extra stop) and the cue. Reason: fonts and engines outside the three projects.
5. Windows forced colours or high contrast (Edge), route `/__content/?lang=en&sample=overflow&host=surface` (no account), state: regions overflowing, one focused: the cue is absent, the classic scrollbar and the code edge remain, focus ring visible. Reason: inferred behaviour, not testable in the projects.
6. Window resize and 200% zoom, route `/__content/?lang=en&sample=overflow&host=surface` (no account), state: focus on an over-wide inline formula outside a link; and the item-1 route, teacher account, typing in the text area so the formula gets short and wide again: tabindex follows the overflow, focus is not lost; KaTeX font load after a cold cache re-measures. Reason: timing and resize states are not shots.
7. 1920 px wide window, student lesson page (student account, a lesson with a five-column table, a code block and a display formula), state: all regions fit: the reading column and a fitting table; nothing to scroll, no cue. Reason: width not shot.
### Shot list

Desktop 1280x800, route `/__content/?lang=en&sample=<name>&host=<surface|sunken>` (new `host=surface`, white reading area, per item 6), into `frontend/screenshots/ui-content-render-polish/`.

Full screens (5):
1. `content-prose-surface.png` (`prose`, `host=surface`): code font in inline code, list markers, links on the white reading area. Reason: item 1, item 6.
2. `content-maths-surface.png` (`maths`, `host=surface`): inline code, display formula, code block in `--font-code`, table. Reason: items 1 and 6.
3. `content-prose-sunken.png` (`prose`, `host=sunken`): inline code with the surface fill. Reason: item 5; replaces the old `content-sunken-host.png` look.
4. `content-overflow-surface.png` (`overflow`, `host=surface`): code line and display formula overflowing, cues on, inline wide formula on its own line; the five-column table fits at 1280 and shows no cue (its cue is in the narrow-container crops 6 and 14). Reason: item 2, 4.
5. `content-lists-surface.png` (`listFormula` plus a numbered list; or `formulaLists`, `host=surface`): ordered markers and items. Reason: item 7.

Element crops (state of the changed components):
6. `content-table-cue.png`, narrow (20rem) container, table scrolled to the middle, both cues. Reason: item 2, 3 (sizing at phone-like width).
7. `content-code-cue-focused.png`: code block focused with the end cue; ring and cue together. Reason: item 1, 2.
8. `content-formula-cue-focused.png`: display formula focused with its cue. Reason: item 2.
9. `content-inline-formula-focused.png` (`overflow`, narrow container): the over-wide inline formula focused. Reason: item 4; ring against neighbouring lines.
10. `content-formula-list-item-focused.png` (retake, named in the issue) and `content-link-list-item-focused.png` (a link opens the item): ring against the marker, at `1.` and `10.`. Reason: item 7.
11. `content-inline-code-sunken.png` crop and its `before/` twin from `main`. Reason: item 5, look changes.
12. `content-code-cue-end.png` (`code`, region scrolled to its end): the start cue only. Reason: the "at end" region state.
13. `content-link-formula-focused.png` (narrow container): an over-wide inline formula inside a link, the link focused: link ring and the formula's cue. Reason: item 4, the inside-a-link state.
14. `before/content-table-narrow.png` (from `main`, narrow container) against crop 6 unfocused at rest. Reason: item 3 look changes (three-line cells).
No other `before` shots: the font change shows in shots 1 and 2 against `screenshots/ui-content-render/content-prose.png` and `content-maths-code-table.png`, which already exist. Phone width and Russian are not shot.
### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Direction`: "A calm working tool, not a playful one"; "Dark mode is out of scope."
- `design-code.md#Type`: "Hierarchy comes from size, weight and colour, never a second typeface (project rules C4, C23)." This change adds the code exception (E1, E3). "Never below `--text-small`. ... student content is never small." "Numbers in columns and counters use `font-variant-numeric: tabular-nums`."
- `design-code.md#Tokens/Type`: `--font-body` is "all text (project rules C4)"; `--text-small` "the smallest size, never undercut"; `--text-reading` "student lesson and homework text, the builder preview".
- `design-code.md#Space and shape`: "One radius, one border width, one focus ring. A box is a surface fill plus a divider"; "Shadow only on overlays: dialog, tooltip, menu, picker. Not on cards, banners, the header or rows."; "Transitions: background-color, border-color, color and opacity only, `--duration-fast`."
- `design-code.md#States`: "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never used."
- `design-code.md#Colour`: "`--color-divider` is below 3:1 ... `--color-tree-guide` sits between them (2.25:1 on surface)"; text tokens pass 4.5:1 on surface, background and sunken.
- `design-code.md#Components/Builder`: "The student preview is 'How students see it', a `--color-surface-sunken` box in `--text-reading`."
- `design-code.md#Components/Lesson and homework (student)`: "The text column is `--reading-width`, centred in a white reading area, `--text-reading` on `--line-height-reading`".
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll (`specs/web-client` R7)."; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating."
- `design-code.md#Accessibility`: "Contrast: every text and control pair in Colour meets WCAG 2.2 AA; focus ring 3:1 on every fill it meets."; "Content blocks in a lesson carry the course's `lang`".
- `project-rules.md#Base rules`: tokens only; "a font is exactly one `var(...)`"; "Nothing loads from third-party CDNs ... (constitution section 10)". C3: "Reuse an existing token first; add a new token only when none fits ... and list each new token in the 'UI design' section." C5: changing an existing token is an engineer decision. C6: reduced motion keeps state feedback.
- `project-rules.md#Resolved conflicts` C4 and C23 ("one system stack in `--font-body`") are departed from for code only, by E1 and E3; precedence `index.md#Precedence`: design code over project rules.
- `visual-type.md#Apply`: "Use numeric, tabular, code and label features when their content benefits." `frontend-design-principles.md#Process`: "a monospace face for small data labels" is a generic tell; code is not a label.
- `refactoring-ui-patterns.md#Text wrapping and truncation`: "Don't truncate: body text, important information"; a table cap wraps.
- `checklist.md#Focus States`: "Never `outline: none` without focus replacement"; `#Content Handling`: "Text containers handle long content"; `#Performance`: "No layout reads in render"; `#Safe Areas & Layout`: "Flex/grid over JS measurement for layout" (the tracker measures state, not layout, outside render).
- `accessibility.md#Keyboard accessible (2.1)`: "All functionality must be keyboard accessible. Prefer native interactive elements"; `#Testing checklist`: "Reflow: No horizontal scroll at 360 px"; "High contrast: Test with Windows High Contrast Mode".
- `accessibility-wcag22.md`: 2.1.1 Keyboard; 1.4.10 Reflow; 1.4.11 Non-text Contrast (3:1 for focus indicators); 4.1.2 Name, Role, Value.
- `visual-criteria.md` 2 (spacing from tokens, no raw px), 3 (one family: here two, by E1), 4 (every colour a role token, AA in every state), 6 (steady layout, no jumps).
- `critique-rubric.md` personas for this change: "Sam" (keyboard and screen reader on a scroll region), "Riley" (very long cell, long code line), "Casey" (360 px phone).
- Lint facts for the plan (`frontend/scripts/check-design-tokens.mjs`): no raw `px` or `rem` length, no colour function, no custom property outside `tokens.css`; `em`, `ch` and `%` are allowed.

## Risks / Trade-offs

- [Tracker cost on a page with many items] → measure only in the observer callback, reads then writes, an attribute written only when it changes.
- [A focused inline wrapper stops overflowing on a window resize] → the tracker keeps its `tabindex`, `role` and `aria-label` while the wrapper has focus and restores `-1` without them when it loses focus (D15).
- [Re-render on every keystroke in the builder preview] → R6-S12; the tracker re-measures the new regions and leaves no observer on a removed node.
- [The ring on an inline wrapper is 4 px outside a box that can be taller than the line (a fraction) and may touch the lines around] → not measured; the focused crop shows it.
- [Line height with the monospace stack was measured on macOS only; CI Linux resolves `Liberation Mono`] → the paragraph-height check of R6-S2 runs in Playwright on the three projects.
- [The gradient is dropped in forced colours (inferred from the rule)] → the classic scrollbar and the code edge remain; live check 5.
- [Text under the cue (D22; visual review F1)] → measured: under the cue body text stays above 7:1; link text drops to about 3.6:1 and the formula error text to about 3.7:1 only in the last ~10 px strip at the cut edge, where the region edge cuts the text and it continues on scroll; the rest of the text meets 4.5:1. Undo: a lighter end stop with a new token (an engineer decision, C5/E1).
- [An over-wide formula in a link gets an extra unnamed tab stop in Chromium] → accepted (D4); nothing is clipped.
- [The 30ch cap is a first value] → confirmed in the narrow-container crop; undo is one line.
- [R5 says `tabindex="-1"` for the inline wrapper, R4-S16 and R4-S19 say none inside a link] → R5-S26 to R5-S30 now say "while the formula fits its line" (D14) and the delta words R4-S16 and R4-S19 so the three agree.
