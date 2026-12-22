# Proposal

## Why

The content renderer has two defects left by the reviews of PR #404 (issue #572): the unclosed-`$` scan costs openers times 2000 steps (a 100000-character `$1$1...` line took about 620 ms, `[$1...` about 740 ms), and a kept link with no name leaves an invisible tab stop. The same issue collects the spec, design and test tidying from those reviews.

## Clarifications

Item 1 is the engineer's own decision. Items 2 to 15 were decided by the main agent on the engineer's delegation.

1. **Is the content heading scale (issue comment of 2026-12-15, a Markdown `##` heading at `--text-large`) part of this PR?** Engineer, 2026-12-22, his own answer: no, it is left out and stays on the issue.
2. **What is in scope?** The 5 checklist items of the issue body, in the order listed. If the PR grows too large, the issue's Size section applies: items in order, the rest in a second PR of this issue, and the proposal says which are left. (decided by the main agent on the engineer's delegation)
3. **Which points from the issue comments may come in?** Only wording points, and only if research shows they fit without changing behaviour: the scenario title renames R4-S16, R5-S2 and R5-S14 (with the test titles that quote them), text drift F10, and the design wording of the 2026-12-14 03:13 comment (archived copies of `ui-formula-block`). Renaming a test title to match a renamed scenario is not a weakening. The rename part is replaced by item 10. (decided by the main agent on the engineer's delegation)
4. **What stays out?** F9 (closing rule of a multi-line `$$` block), the backslash before `$$`, how the 2000-character cap is counted, `\tag` and display-only environments drawn inline, the outdented `$$` line after a list item, and the heading scale: they stay on the issue for a second PR. The PR says `Closes #572`, so "Decisions to check" must say that the issue must stay open (or be reopened). #573 is ordered after this issue's merge. (decided by the main agent on the engineer's delegation)
5. **What counts as an empty link?** The label is judged as it is rendered (item 13): a kept link whose rendered label shows text or a drawn formula is kept, and every other is dropped (also `[ ]`, `[&nbsp;]`, `[&#8203;]`, empty emphasis, and an image whose alt is empty, blank or only a formula). The scenario states exactly which characters count as invisible. Engineer must look: wider than the issue's two cases; reason: the same nameless tab stop. (decided by the main agent on the engineer's delegation)
6. **Screenshots?** A short "UI design" section and "no screenshots: <reason>", so no visual-reviewer. The reason is the corrected one of item 12: some pixels do change, so the decision is reopened with a `QUESTION` only if the code phase finds any other changed pixel. (decided by the main agent on the engineer's delegation)
7. **Item 4 of the issue (R4 text length)?** Tick as already done on `main` (commit c4f8a7ac); copy the current R4 text into the archived `ui-content-render` delta copy. (decided by the main agent on the engineer's delegation)
8. **Where is the empty-link rule stated?** In the R4 requirement text (under 500 characters) and in the new scenario R4-S18. (decided by the main agent on the engineer's delegation)
9. **How is the timing case checked?** AND lines in R4-S15 and R5-S15 for the unclosed-`$` inputs, best of 3 runs under 300 ms, as R5-S32 does; no test-only export from production code. Routine, with two known limits: a small flake risk on a loaded host; a much faster machine could pass the old code. (decided by the main agent on the engineer's delegation)
10. **Scenario renames (R4-S16, R5-S2, R5-S14)?** Left on the issue. This replaces the rename part of item 3. Reason: openspec 1.15.0 refuses a rename inside a MODIFIED delta, and editing the main spec outside the delta before the archive is outside the flow, so it is the engineer's call. Engineer must look; a comment on #572 records the finding. The delta keeps the titles of `main`. (decided by the main agent on the engineer's delegation)
11. **Where does the F10 and 03:13 design wording go?** Into the archived `ui-formula-block` copies, as item 3 says. (decided by the main agent on the engineer's delegation)
12. **Does "no screenshots" stay when a dead link's underline disappears? (corrects item 6)** Yes, with the corrected reason: the visible change is that the underline of a dead `[&nbsp;]` or `[&#x3164;]` link disappears, which is intended (item 14 adds one more pixel difference) (a Chromium probe of frontend-spec-critic round 1, `.agents/reports/ui-content-render-robustness/frontend-spec-critic-1.md`, F1: screenshots differ for these; for `[]` they are identical only with no words around the link, item 14); R4-S18 checks that the link is gone. Engineer must look: the delegated code gate then has no visual review, and the earlier "pixel-identical" claim was wrong. A `QUESTION` comes back if any other pixel changes in the code phase (item 14 names the second allowed difference). (decided by the main agent on the engineer's delegation) Added after frontend-spec-critic round 2 (F6): the two links are examples; the same underline disappears for any dead link with a blank label that takes width (in WebKit also `[ ]`, a line break, a blank alt and a blank code span when no space surrounds the link), so none of these counts as another changed pixel.
13. **Is a formula inside an image alt a name (`[![$x$](i.png)](https://d.com)`)? (replaces the keep rule of item 5)** No: the label is judged as it is rendered. Keep a link whose rendered label shows text or a drawn formula; drop every other. So this link is dropped, and R4-S18 has this input. Formula source in alt text is outside the 5 items: a comment on #572. (decided by the main agent on the engineer's delegation)
14. **Does "no screenshots" stay with the second pixel difference the code phase found? (adds to item 12)** Yes. One more difference is allowed: the antialiasing of the glyph right after a dropped link that sat between words (37-57 pixels in a box about 7 px wide, max channel delta 70 of 255, no glyph moved or resized; Chromium at 1280 and 360 px, WebKit not compared), measured in `.agents/reports/ui-content-render-robustness/frontend-implementer-1.md`. Cause (inferred, not proven): the text runs around the removed `a` become one text node. Rejected: a small shot set with a visual review (there is no layout shift for a shot to show); taking the empty-link rule out (it undoes an approved requirement for a difference a reader cannot see). Engineer must look: the delegated code gate has no visual review, the difference was measured and not judged by a reviewer, and WebKit was not compared. Any pixel change of another kind (a moved or resized glyph, a changed box, a difference away from a dropped link) still comes back as a `QUESTION`. (decided by the main agent on the engineer's delegation)
15. **Does the 300 ms timing bound stay with the measured headroom?** Yes. Measured, best of three, host load average about 26: `$1` 20 ms and `[$1` 152 ms, so about 2x for `[$1` under that load; both cases passed locally under Vitest. Engineer must look: the `[$1` case is a flake risk on a loaded runner. (decided by the main agent on the engineer's delegation)

### Research angles and conclusions

- One angle, UI and parser (frontend-researcher-1, `.agents/reports/ui-content-render-robustness/frontend-researcher-1.md`): all 5 items can be done with small local edits. A memo per inline parser state makes the scan linear with the same output; item 4 is already met on `main` (478 characters); a ratio of two sizes cannot fail on today's code, so an absolute bound is used; openspec refuses a scenario rename in a delta.

## What Changes

- The closing-`$` scan becomes linear in the length of the text; the output does not change. R4-S15 and R5-S15 get a timing case.
- A kept link with no name is dropped: no `a`, no new-tab hint, no tab stop. R4 states the rule; new scenario R4-S18.
- Wording in the archived `ui-content-render` design (items 4 and 5, the A11y bullet) and in its delta copy of R4.
- Wording in the archived `ui-formula-block` design and proposal (F10 and the 03:13 points).
- Two duplicate test lines are dropped and the far table cell's hint and MathML are asserted to move inside the table region.
- Issue item 4 (shorten the R4 text) is already done on `main` (c4f8a7ac); only the archived delta copy is updated.

## Out of Scope

- The content heading scale (item 1 of the Clarifications).
- F9, the backslash before `$$`, how the 2000-character cap is counted, `\tag` and display-only environments drawn inline, the outdented `$$` line after a list item (item 4).
- The three scenario renames (item 10).
- Formula source in image alt text, which the alt text drops (item 13): a comment on #572.
- The PR says `Closes #572`, but these points are still open: the issue must stay open, or be reopened after the merge. #573 is ordered after this issue's merge.
- No new requirement, dependency or token; no delta for R6 or R22; no edit under `.agents/design/`.

All 5 checklist items are in this PR; none is left for a second one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: R4 (empty-link rule, new scenario R4-S18, timing case in R4-S15); R5 (timing case in R5-S15 only, requirement text unchanged).

## Impact

- `frontend/src/ui/contentMarkdown.ts`; tests in `contentMarkdown.test.ts`, `Content.test.tsx` and `frontend/e2e/contentRender.spec.ts`. No change to `Content.tsx`.
- Archived documents of `ui-content-render` and `ui-formula-block`.
- PR #859 (`ui-preview-content-lang`) also edits `Content.tsx`, `Content.test.tsx` and R22: the edits here stay small and local.
- No backend, API, migration or dependency change.
