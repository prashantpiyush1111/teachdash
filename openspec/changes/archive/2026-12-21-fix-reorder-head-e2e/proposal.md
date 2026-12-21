# Restore the head scroll margin of the reorder editor

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #805 to the main agent. Each decision is "decided by the main agent on the engineer's delegation (unattended)". Sources: the issue #805 (`scripts/flow/issue-brief 805`), `.agents/reports/fix-reorder-head-e2e/clarify.md` and `.agents/reports/fix-reorder-head-e2e/frontend-researcher-1.md`.

1. Cause. Main CI run 50846583611 fails `itemReorder.spec.ts` `[web-item-reorder/R2-S34]` (phone-chrome and phone-safari) and the 25-blank-entries test (phone-safari) at `expectRingAndHead`: `head.y >= 0` receives -0.5. PR #767 round-2 commit 78ee6dfc (the fix of code-gate-reviewer-2 F9, low: "the rule survives removal") removed `.head { scroll-margin-block-start: calc(var(--focus-offset) + var(--border-width-strong)) }` and its comment from `frontend/src/items/reorder/Editor.module.css`. Without it `revealMessage` (`Editor.tsx`) scrolls the "Entry n" head with `block: 'nearest'` and no room; Chromium snaps the scroll to whole CSS px (half up), so a head at a .5 layout offset lands at y = -0.5 CSS px (1.3 to 1.5 device px): the head really is cut. macOS lays out whole offsets, so the e2e passed locally; PR CI runs no e2e.
2. Fix. Restore that rule with the existing tokens and its comment, the comment also saying that the R2-S34 browser test checks it. No new token, no dependency, no new requirement. No test change: `expectRingAndHead` stays as approved.
3. Spec. MODIFIED web-item-reorder R2, copied whole from main with exactly one AND added to R2-S34 (after a failed Save, whatever the height of the first marked text area, the head and the whole focus ring are in the window, the head above its text area). Nothing else reworded, no renumbering. The parallel change ui-item-sort (PR #806) MODIFIES R1 and R4 of the same capability, not R2.
4. Option D (tighten the test to `head.y >= ring - 0.5` so macOS catches it too) is not taken, to keep the fix minimal; design.md records it as an option the engineer may ask for.
5. design.md says why F9's removal was wrong, so the code-gate-reviewer does not raise F9 again.
6. Linux proof: after the fix is pushed, `gh workflow run ci --ref fix-reorder-head-e2e` once and read the e2e jobs; fallback if refused: only the main run after the merge proves it, named as a risk.
7. Engineer must look: this reverses F9's round-2 fix of PR #767 (undo: revert the CSS rule and the AND). Routine: frontend-researcher-1 skipped the full source read on purpose (one CSS rule); the Linux proof route; #808 filed for the unrelated R6-S7 phone-safari flake from the same run.
8. Fix round of frontend-spec-critic-1 (decided by the main agent's orchestrator on the engineer's delegation, unattended): F1 the added AND of R2-S34 holds for any failed Save whatever the height of the first marked text area, so it covers both tests that call `expectRingAndHead` (the third R2-S34 test does not).
9. F2: design.md names the 0.5 px ring allowance as scroll rounding, the footer and tab bar clearance as the existing R2-S34 AND, and the test's window-top measure as a known limit at 1280 (covered by the live check; option D-like tightening on the engineer's request).
10. F3: the Linux proof reads the e2e jobs of all three projects (desktop-chromium, phone-chrome, phone-safari); fallback (b) unchanged.
11. Code phase (orchestrator, unattended): the Linux proof ran as item 6 says, run 50862344921 on d2149464, R2-S34 green on all three projects. The fix commit d2149464 holds the frontend-implementer's working-tree edit, committed by the orchestrator after it checked the edit against 78ee6dfc and ran lint, format check, unit tests, build and the strict scenario coverage itself, because the implementer's early summaries named commits that did not exist yet (PR "Decisions to check" D8).

## Research

One angle (researcher-1): is the head really cut, or is -0.5 measurement rounding? Conclusion: the head is really cut by 0.5 CSS px (probe on Linux Chromium, Pixel 7: scroll snapped to 1001, head top -0.5); the cause is the removed rule. frontend-researcher-1: the restored rule fits the design sources and the sibling scroll margins; no design questions.

## Why

The head of the first marked entry after a failed Save is cut by half a pixel on Linux phones, and main CI is red.

## What changes

- `frontend/src/items/reorder/Editor.module.css`: the `.head` scroll margin and its comment come back.
- web-item-reorder R2 (MODIFIED): R2-S34 gains one AND that states what the existing test checks.

## Out of scope

Any test change, any CI file change, the R6-S7 phone-safari flake (#808), other margins, other items.

## Impact

Frontend only, one CSS rule. No backend, no migration, no dependency. No new requirement (a MODIFIED one does not count).
