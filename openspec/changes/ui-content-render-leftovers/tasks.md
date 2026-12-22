# Tasks

## 1. `$$` parser cases (frontend)

- [ ] 1.1 In `frontend/src/ui/contentMarkdown.ts` change `mathBlockRule` as design decisions 1 and 4 say, and write `[web-content-items/R5-S34]`, `[web-content-items/R5-S36]` (with its two-space input, whose formula stays in the nested item), the new inputs of `[web-content-items/R5-S31]` and the seventh run and backslash rule of `[web-content-items/R5-S14]` in `Content.test.tsx`; verify the new assertions fail on the old rule (except those that pin unchanged behaviour) and pass after.
- [ ] 1.2 Change the cap of `mathRule` (design decision 2) and extend `[web-content-items/R5-S15]` with the padded inputs at 2000 and 2001 in `Content.test.tsx` or `contentMarkdown.test.ts`; verify the padded inline cases fail before and pass after, and that the R4-S15, R5-S15 and R5-S32 timing cases pass with unchanged bounds.
- [ ] 1.3 Add `[web-content-items/R5-S35]` and the new inputs of `[web-content-items/R4-S8]` in `Content.test.tsx` (stated behaviour, no code); verify they pass, and that R4-S18 passes unchanged.
- [ ] 1.4 Rename the test titles of design decision 6 (title text only); verify with `grep -rn "R4-S16\|R5-S2\]\|R5-S14" frontend/src frontend/e2e` that each title matches the main spec.
- [ ] 1.5 In `frontend/e2e/contentRender.spec.ts` add Playwright checks for what needs a browser: a `[web-content-items/R5-S36]` case that the outdented formula is drawn inside its list item and the column-1 block sits after the list, and a `[web-content-items/R5-S35]` case that the error node and the display formula draw with the real KaTeX; verify with `--project=desktop-chromium --grep "R5-S2\]|R5-S14|R5-S35|R5-S36"` (add `--grep-invert zshots` while the temporary shot spec exists).
- [ ] 1.6 Run the frontend unit tests, lint, build and `scripts/check-scenario-coverage.sh`; verify all pass.

## Workflow follow-up

- Full Playwright suite on desktop-chromium, phone-chrome and phone-safari by the `test-runner`; live-check items of design.md.
- Final shots of the design.md shot list (before from `main`, after), then the visual review and the code gate.
- PR "Decisions to check": proposal Clarifications, with items 1 and 7 marked for the engineer; the heading scale stays open on #867, so the issue must stay open or be reopened after the merge; #573 follows this merge.
- Archive in the same PR, mark the PR ready for the final code owner review.
