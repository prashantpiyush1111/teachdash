## Context

`revealMessage` in `Editor.tsx` scrolls the "Entry n" head of the first marked entry into view with `scrollIntoView({block: 'nearest'})` after a failed Save. Commit 78ee6dfc removed the `.head` scroll margin, so the head gets no room at the window's top edge.

## Decision

Restore in `frontend/src/items/reorder/Editor.module.css`, with its comment (the text of 78ee6dfc, reworded: the reason is that a whole-pixel scroll position must leave no fraction of the head clipped, at the edge of the scroller, not ring room; and the R2-S34 browser test catches a removal on Linux, not on macOS):

```css
.head {
  scroll-margin-block-start: calc(var(--focus-offset) + var(--border-width-strong));
}
```

4 px, the room of the focus ring and equal to the `.block :is(input, textarea)` margin, so head and ring stop at the same distance from the edge. Existing tokens, no new token, no dependency, no migration. No test change: `expectRingAndHead` (`frontend/e2e/itemReorder.spec.ts`) asserts the ring top >= -0.5, `head.y >= 0` and the head above its text area. The 0.5 CSS px allowance on the ring is the whole-pixel scroll rounding (clarify.md: Chromium snaps the scroll to whole CSS px, half up; 1.3 to 1.5 device px). The message clear of the footer and the tab bar, also asserted by the helper, is the existing "footer reachable" AND of R2-S34, not the added one. Two of the three tests tagged `[web-item-reorder/R2-S34]` call `expectRingAndHead` and so cover the added AND: "Twenty-five blank entries keep the footer reachable" (line 1491, the 25-blank-entries draft) and "A failed Save keeps the whole ring and the head of the first marked text area in the window at any height" (line 1544, the tall-text-area draft); the AND says "whatever the height of the first marked text area" so it covers both. The third, "200 units in eight entries are accepted by the real backend" (line 1596), does not touch this AND.

Known limit: the test measures the head against the window's top (`y >= 0`), not the desktop pane's top. At 1280 the head stops at the pane's top, which lies below the window's top, so a head cut by the pane's top is not detected by the test; the live-check item (1280, pane scrolled mid) covers it, and so would option D-like future tightening if the engineer asks for it.

Why removing the rule (F9 of code-gate-reviewer-2, PR #767 round 2) was wrong: the rule was checked only by a browser test that cannot fail on macOS (whole layout offsets, no -0.5), so the removal looked safe; on Linux the test fails (main run 50846583611). F9 itself offered `head.y >= ring - 0.5` or dropping the margin; dropping lost the guarantee. The code-gate-reviewer does not raise F9 again.

Option D, not taken (minimal fix): tighten the test to `head.y >= ring - 0.5`, so macOS catches the removal too. The engineer may ask for it.

## Linux proof and risk

Local: `npx playwright test e2e/itemReorder.spec.ts -g R2-S34` green on the 3 projects, and the full suite by the test-runner. Linux: (a) in the code phase, after the fix is pushed, `gh workflow run ci --ref fix-reorder-head-e2e` once (ci.yml has `workflow_dispatch`; its e2e job runs for every event but pull_request; no CI file change); the proof is the e2e jobs of all three projects of the dispatched run, the R2-S34 tests green on desktop-chromium, phone-chrome and phone-safari, recorded in the PR. (b) If the dispatch is denied or refused, only the main run after the merge proves it; the unproven Linux run is then a named risk here and in the PR. WebKit rounding on Linux is not confirmed by the research.

## Risks

A head 4 px from the edge makes the page scroll up to 4 px more in the cut case; with a very tall text area the head and the message can compete, as before 78ee6dfc.

## UI design

Screens touched: the reorder item editor (desktop pane and phone window), error state after a failed Save. Layout (desktop and 360 px): unchanged except that a head scrolled into view stops 4 px below the window's top edge (desktop: the pane's top; phone: the window's top; neither has a sticky element there); a head already 4 px or more inside does not move. States: only the error state after a failed Save changes; empty, loading, disabled and success are unchanged. Copy: none. A11y: focus order and keys unchanged; keyboard focus on Up, Down and Remove scrolls the buttons, not the head; R2-S19 and R2-S33 unchanged (the margin is not on their scroll targets). Components and tokens: reused `--focus-offset` and `--border-width-strong`, none new.

Visual plan: hierarchy unchanged (the marked text area and its message primary, the head secondary); tokens existing only; density unchanged.

Live-check items:
- `/` item editor of a reorder item (teacher account, en), phone 360 x 640 and 412 wide, real device or emulator: Save with a very tall text area and several blank entries below: head and ring both visible, the first message clear of the tab bar (the tall-text trade-off between head and message cannot be pinned by one shot).
- Same at 1280 with the pane scrolled to the middle (pane scroller) and in `ru`: head and ring not cut.

Shot list: none. A 4 px scroll offset is not visible in a static desktop crop of a state that already looks the same; the phone Playwright assertion and the live check cover it.

Design rules in play (valid for this change only; on a conflict `design-code.md` wins):
- accessibility.md#Focus not obscured (2.4.11): "When an element receives keyboard focus, it must not be entirely hidden by other author-created content such as sticky headers, footers or overlapping panels." Pattern: `scroll-margin-top` on focused items clears the sticky bar.
- design-code.md#States (focus): "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never used." Ring room = `--focus-offset + --border-width-strong` = 4 px.
- design-code.md#Layout (bars): "Every sticky or fixed bottom bar ... reserves its height on the scrolling container with `scroll-padding-bottom`, at every width and pointer type (WCAG 2.4.11)." The phone title bar scrolls with the page, so no top scroll padding.
- design-code.md#Tokens: reuse existing tokens first; no raw px values (the rule uses `calc(var(--focus-offset) + var(--border-width-strong))`).
- accessibility-wcag22.md (2.4.11, AA): a focused element is not entirely hidden by author content.
