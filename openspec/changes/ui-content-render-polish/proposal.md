# Proposal

## Why

Issue #573 collects the visual and keyboard leftovers of the content renderer (from the reviews of PR #404, closed issues #403, #407, #408 and #410): code is set in the body font, so columns and the 0/O and 1/l distinction are lost; a table or code block cut by its region shows no sign that more exists, above all on phones where overlay scrollbars are hidden; a table that overflows shrinks every cell to its narrowest word; an inline formula wider than its line scrolls but no keyboard reaches it; inline code on the sunken builder-preview host looks like the host; the shots lack the white reading surface; and the focus ring of a list item that opens with a focusable element is 1 px from its number.

## Clarifications

Items E1 to E5 are the engineer's own answers of 2026-12-22 to the main agent's stop-list batch ("По рекомендациям", as recommended). Items D1 to D13 were decided by the main agent on the engineer's delegation, in an unattended run; D1 to D4 are marked for the engineer to look at. D14 to D18 were decided by the main agent on the engineer's delegation after spec critique round 1; D19 and D20 likewise, after the spec gate, in the code phase; D21 in the code phase; D22 and D23 after the code gate. Reasons and undo notes are in design.md "Decisions".

- E1. **Code font tokens.** Add `--font-code` (a system monospace stack only, nothing loaded) and `--text-code` (0.9em) to `frontend/src/styles/tokens.css`, used for inline code and code blocks. Added tokens only: no existing token, radius or shadow is deleted or changed.
- E2. **Inline code on the sunken host.** Inline code on the `--color-surface-sunken` host gets the `--color-surface` fill; existing tokens only.
- E3. **design-code.md.** This run may edit `.agents/design/design-code.md`, limited to recording the code-font exception in its Type section ("never a second typeface"); nothing else under `.agents/design/`. This overrides the issue's "the design-code edit is made by the engineer" for that one edit.
- E4. **Scope.** The seven checklist items of the issue plus the issue-comment point that no `tabindex` descendant sits inside an `a`, tied to the overflow-focus item. The other points of the comments stay on the issue.
- E5. **Size.** The issue's Size line stands: if the PR grows too large, the items are taken in the listed order and the rest goes to a second PR of the same issue.
- D1. **Table cell cap (deviation from the issue text; engineer must look).** Cells get `max-inline-size: 30ch` on top of the issue's `max-content` sizing with a 100% minimum; the literal rule turns a fitting two-column prose table into a 1305 px one-line scroller. Undo: drop the cap (one CSS line, one THEN of R6-S9).
- D2. **design-code.md edit scope (engineer must look).** Edited only in its two Type sections (the two token rows in "Tokens > Type" and the code-font exception in "Type"); no "Departures" line and no `project-rules.md` C4/C23 edit, because E3 says nothing else under `.agents/design/`. The Departures line and the project-rules alignment are left to the engineer. Undo: add them in a docs PR.
- D3. **Code block on a sunken host (engineer must look).** Only inline code gets the `--color-surface` fill; the code block on a sunken host keeps its fill. Left on #573 as a comment. Undo: one more selector.
- D4. **Over-wide inline formula inside a link (engineer must look).** It carries no `tabindex` (issue comment). Chromium then adds an unnamed tab stop after the link, WebKit none; nothing is clipped. Undo: `overflow-x: clip` inside links.
- D5. **Scroll cue paint.** `--color-tree-guide` to transparent over `--space-section`, scroll-attached background layers under the content, switched by a state from a ResizeObserver and scroll tracker; confirmed in the shots.
- D6. **Sunken-host signal.** `data-surface="sunken"` on the host box (the preview box in `EditorPane.tsx`; the fixture sets it for `host=sunken`), read by `Content.module.css`; no `Content` prop or context.
- D7. **Marker gap.** `ol > li { padding-inline-start: var(--space-adjacent) }`, ordered lists only (5.5 px clear).
- D8. **Default of the inline wrapper.** It keeps `tabindex="-1"` until measured; the tracker sets `tabindex="0"`, `role="group"` and the `content.scroll.formula` name only while it overflows and is outside a link. R5 is in the delta only for the wording of D14.
- D9. **R6-S2 title.** It becomes "Code uses the code font". openspec 1.15.0 cannot rename a scenario inside a MODIFIED delta, so the delta keeps the old title and the main spec is renamed at archive (an archive task). R6-S3 keeps its title.
- D10. **Scenario set.** New R4-S19 and R6-S7 to R6-S12; R4-S16, R5-S26 to R5-S30 (wording), R6-S2, R6-S3, R6-S8, R6-S9 and R6-S10 changed. The R6-S3 Playwright test is rewritten for the new tab order (its inline formula sample becomes the first tab stop); a fresh `reviewer` checks that test diff in the code phase.
- D11. **One PR** for all items (about 190 production lines); the E5 cut is not needed.
- D12. **Timing of the design-code.md edit.** It is a code-phase task together with the tokens.
- D13. **Left on #573** (out of E4): regions that do not overflow are still tab stops; the accessible name of a link that holds a formula; the 0 px gap of a code block after text in a tight item.

- D14. **R5 in the delta (decided by the main agent on the engineer's delegation).** R5 is MODIFIED, copied whole from the main spec (R5-S1 to R5-S36), and R5-S26 to R5-S30 say the inline wrapper has `tabindex="-1"`, no `role` and no tab stop only while the formula fits its line, pointing to R6-S8 for a wider one. No R5 scenario is added and the R5 titles stay (openspec 1.15.0 cannot rename a title in a MODIFIED delta). Reason: after this change a wide inline formula outside a link is `role="group"` with `tabindex="0"`, so the old wording would be false for it.
- D15. **Restore of a focused wrapper (decided by the main agent on the engineer's delegation).** A wrapper that stops overflowing returns to `tabindex="-1"` without `role` and `aria-label`, but not while it has focus; the restore happens when it loses focus (R6-S8, design decision 4, Risks, task 3.2).
- D16. **Re-render after an edit (decided by the main agent on the engineer's delegation).** New R6-S12: after a text edit in the builder preview no stale cue, `tabindex="0"`, `role` or `aria-label` is left.
- D17. **Builder preview box (decided by the main agent on the engineer's delegation).** R6-S10 also says the real preview box (`EditorPane.tsx`) carries `data-surface="sunken"`; its Vitest is titled R6-S10.
- D18. **Live checks and long words (decided by the main agent on the engineer's delegation).** Each live-check item names route, account and state; R6-S9 says a word longer than the 30ch cap (a URL) stays whole, widens its cell, and the table scrolls.
- D19. **web-client R24 in the delta (decided by the main agent on the engineer's delegation, unattended run).** MODIFIED `R24 Design tokens` is the whole requirement copied from the main spec; only R24-S1 changes (count 93 to 95, `--font-code` and `--text-code` named under "Type") and R24-S2 gains the two tokens' values, as every earlier token change did. Requirement sentence, S3, S4 and titles unchanged. The spec gate is requested again for this commit.
- D20. **Changed existing test `tokens.test.ts` (R24-S1) (decided by the main agent on the engineer's delegation, unattended run).** Two names added to its literal list and the count 93 to 95 (with its comment), because E1 adds the two tokens; no assertion dropped or weakened. A fresh `reviewer` checks the test diff in the code phase.
- D21. **Cell cap through a wrapper (decided by the main agent on the engineer's delegation, unattended run, code phase).** Chromium and WebKit clamp a cell with `max-inline-size: 30ch` below a longer word, so the word overlapped the next column and R6-S9 failed; each `th`/`td` holds an inline-block `.cell` wrapper (`max-inline-size: 30ch; min-inline-size: min-content`), so the word widens its cell and R4-S14 alignment still shows. The changed existing tests of the code phase (R24-S1, R6-S2, R6-S3, R6-S9, R4-S16, the `contentMarkdown.test.ts` table markup) were checked by a fresh `reviewer` (`reviewer-1.md`, no findings). Undo: remove the wrapper and its rule.

- D22. **Cue colour kept (decided by the main agent on the engineer's delegation, unattended run, code gate; the engineer must look).** The scroll cue stays `--color-tree-guide` to transparent as R6-S7 says; another colour would need a new token, which E1 does not allow, or a change to R6-S7. Measured in design.md Risks: body text stays above 7:1 under the cue; link text drops to about 3.6:1 and the formula error text to about 3.7:1 only in the last ~10 px strip at the cut edge, where the text is cut and continues on scroll. Undo: a lighter end stop with a new token (an engineer decision, C5/E1).
- D23. **Wide inline formula in a heading or header cell (decided by the main agent on the engineer's delegation, unattended run, code gate).** Left out and put on #573 as a comment by the orchestrator: its group `aria-label` replaces the formula in the heading's or cell's accessible name; a fix needs a spec decision. Listed in Out of Scope.

### Research angles and conclusions

- One angle, `frontend-researcher-1` (`.agents/reports/ui-content-render-polish/frontend-researcher-1.md`): visual plan, behaviour and scenarios for the seven items. All fit the existing renderer with E1's two tokens and no stop-list change. The scroll cue needs a small tracker (a CSS-only fade cannot know the host fill) that also serves the inline formula; a literal `max-content` table turns a wrapping prose table into a 1305 px scroller (D1); keeping `tabindex="-1"` as the default leaves R5 untouched (D8). About 190 production and 330 test lines: one PR.

## What Changes

- Inline code and code blocks use `--font-code` at `--text-code`; the two tokens are added, and `design-code.md` records the exception (R6-S2).
- A scroll region with more content on a side (table, code block, display formula, over-wide inline formula) shows an edge fade on that side (R6-S7).
- Table cells size to their content with a 100% minimum and a per-cell cap of 30ch (R6-S9).
- An inline formula wider than its line, outside a link, becomes a named focusable scroll region while it overflows (R6-S8, R6-S3), and follows a text edit (R6-S12); inside a link no element gets a `tabindex` (R4-S19, R4-S16).
- Inline code on a sunken host gets the surface fill, also in the real builder preview box (R6-S10); the fixture gains `host=surface` for the shots.
- Ordered list items get an inline-start padding so the focus ring is at least 2 px from the marker (R6-S11).
- `web-client` R24 is modified: R24-S1 counts 95 token names and R24-S2 lists the two code tokens (D19).
- The requirement texts of R4 and R6 change. R4, R5 and R6 are modified; R5 only in the wording of R5-S26 to R5-S30 (D14). No requirement is added.

## Out of Scope

- The three points of D13, and the other points of the comments on #573 (the loose-list item gap, the `a .formula` rule notch, the re-render losing focus and scroll, the refused `$$` pair, the long error node taking its own lines).
- The code block fill on a sunken host (D3), the `design-code.md` Departures line and `project-rules.md` (D2).
- A wide inline formula in a heading or a header cell: its group `aria-label` replaces the formula in the accessible name of the heading or cell (D23; a comment on #573; a fix needs a spec decision).
- Right-to-left text (content languages are en and ru); Firefox and Linux or Windows fonts (live check only).
- No backend, API, dependency, migration, copy or i18n change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R24 (copied whole; R24-S1 and R24-S2 changed for the two code tokens, D19).
- `web-content-items`: R4 (requirement text and R4-S16 changed, new R4-S19), R5 (copied whole; R5-S26 to R5-S30 limited to a formula that fits its line) and R6 (requirement text, R6-S2, R6-S3, R6-S8, R6-S9 and R6-S10 changed, new R6-S7 to R6-S12).

## Impact

- `frontend/src/styles/tokens.css` and its test `tokens.test.ts` (R24-S1, D20), `frontend/src/ui/Content.tsx`, `Content.module.css`, `contentMarkdown.ts`, `frontend/src/ui/EditorPane.tsx` (one attribute); `frontend/e2e/fixtures/content.tsx` and `frontend/e2e/contentRender.spec.ts`; tests in `Content.test.tsx`; `.agents/design/design-code.md` (two Type sections).
- Views that show teacher text: builder preview, lesson preview, student lesson page.
- No backend, API or dependency change.
