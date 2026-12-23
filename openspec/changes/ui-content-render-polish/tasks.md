# Tasks

Frontend change: no "Failing tests" section and no test review task. Each group is one slice for a `frontend-implementer` (agent context under about 150k), in the order of the issue's items, and lands its own Vitest and Playwright tests, one per scenario, with `[web-content-items/<ID>]` at the start of the title. Targeted Playwright per slice: `--project=desktop-chromium --grep "<IDs>"` (add `--grep-invert zshots` while the temporary shot spec exists). Playwright files are `frontend/e2e/contentRender.spec.ts` and the fixture `frontend/e2e/fixtures/content.tsx`; unit tests are in `frontend/src/ui/Content.test.tsx`.

## 1. Code font (item 1; slice 1)

- [x] 1.1 Add `--font-code` and `--text-code` to `frontend/src/styles/tokens.css` (design decision 1), and in `Content.module.css` use them for inline code and `pre` (`pre code` with `font-size: inherit`); verify with `frontend` lint (`check-design-tokens`) and build passing.
- [x] 1.2 Record the code-font exception in `.agents/design/design-code.md`: the two token rows in "Tokens > Type" and the exception in "Type" ("never a second typeface"); nothing else under `.agents/design/` (design decision 7); verify with `git diff --stat .agents/design` showing only that file and only those two sections.
- [x] 1.3 Add `[web-content-items/R6-S2]` in `contentRender.spec.ts` (computed font family and 0.9 size in a paragraph, heading, cell and link; `pre code` not smaller than the block; paragraph with code as high as one without; no font request; code block keeps its line breaks); verify with the targeted run on desktop-chromium and that the test fails on the old CSS.

## 2. Scroll cue and table sizing (items 2 and 3; slice 2)

- [x] 2.1 In `Content.tsx` add the tracker (ResizeObserver guarded by `typeof ResizeObserver`, scroll listener, state written only on change, measure in the observer callback) and the cue layers in `Content.module.css` (design decision 2); verify with a Vitest of the state logic with a stubbed observer and the Playwright run of 2.3.
- [x] 2.2 In `Content.module.css` size the table `max-content` with a 100% minimum and cap a block wrapper inside each cell at `30ch` (with a `min-content` floor, so a long word widens the cell) (design decision 3); verify that R6-S4 and R6-S5 pass unchanged.
- [x] 2.3 Add `[web-content-items/R6-S7]` (computed `background-image` and the state at rest, middle and end for table, code block and display formula at 1280 and 360; none when it fits; ring unchanged) and `[web-content-items/R6-S9]` (five short columns one line each, fitting table fills its region, long cell wraps at the cap, a 60-character URL stays whole and the table scrolls) to `contentRender.spec.ts`; verify with the targeted run, then the same two on `--project=phone-chrome` and `--project=phone-safari`.

## 3. Keyboard reach and links (item 4 and the `tabindex`-in-a-link point; slice 3)

- [x] 3.1 In `contentMarkdown.ts` leave `tabindex` off the inline formula wrapper inside a link; verify with Vitest `[web-content-items/R4-S19]` (`[$a$](u)`, `[$$\frac{a}{b}$$](u)`, a link around text and a formula: no `tabindex`, `role` or `aria-label` descendant of any `a`) and `[web-content-items/R4-S16]` updated for the wrapper in a link.
- [x] 3.2 In the `Content.tsx` tracker make an inline wrapper outside a link `tabindex="0"`, `role="group"` and `aria-label` from `content.scroll.formula` while it overflows, back to `-1` without `role` and `aria-label` when it stops, and for a focused wrapper only when it loses focus (design decision 4, D15); verify with Vitest (stubbed observer) that `[web-content-items/R5-S26]` and `R5-S27` to `R5-S30` still pass with their samples (they fit their line).
- [x] 3.3 Add `[web-content-items/R6-S8]` (en and ru names, one Tab stop, arrow scroll, widening the window restores `-1` without `role` and `aria-label`, for a focused wrapper after it loses focus, no attribute inside a link) and the Playwright part of `[web-content-items/R4-S19]` (wide formula in a link at 360, not clipped) to `contentRender.spec.ts`; verify with the targeted run on desktop-chromium, phone-chrome and phone-safari (Alt+Tab on macOS WebKit as the existing tests do).
- [x] 3.4 Rewrite the `[web-content-items/R6-S3]` Playwright test for the new tab order of the `overflow` sample (the wide inline formula is now the first tab stop; the closing "Tab does not visit an inline formula" expectation checks only a formula that fits); verify it passes; the fresh `reviewer` run on the test diff against R6-S3 and R6-S8 (a changed approved test, constitution section 2) is done by the orchestrator, which fixes its findings.
- [x] 3.5 Add `[web-content-items/R6-S12]`: a Vitest that re-renders `Content` with edited text (stubbed observer) and checks no stale `data-more`, `tabindex`, `role` or `aria-label`, and a Playwright test in `contentRender.spec.ts` that edits the text of a mounted fixture; verify with the targeted run on desktop-chromium.

## 4. Sunken host and reading-surface shots (items 5 and 6; slice 4)

- [x] 4.1 Set `data-surface="sunken"` on the preview box in `frontend/src/ui/EditorPane.tsx` and give inline code the `--color-surface` fill under it in `Content.module.css` (design decision 5); verify with the EditorPane Vitest titled `[web-content-items/R6-S10]` that the preview box carries `data-surface="sunken"`, and with 4.2.
- [x] 4.2 Add the `host=surface` option to `frontend/e2e/fixtures/content.tsx` (the fixture sets `data-surface="sunken"` for `host=sunken`) and add `[web-content-items/R6-S10]` to `contentRender.spec.ts` (inline code fill on both hosts, code block on the sunken host unchanged); verify with the targeted run on the three projects.

## 5. Marker gap (item 7; slice 5)

- [x] 5.1 Add `ol > li { padding-inline-start: var(--space-adjacent) }` to `Content.module.css` (design decision 6); verify with 5.2.
- [x] 5.2 Add `[web-content-items/R6-S11]` to `contentRender.spec.ts` (ring at least 2 px clear of the marker ink at `1.` and `10.` for a display formula, code block, table and link opening the item, at 1280 and 360, bullets unchanged, no page scroll at 360); verify with the targeted run on desktop-chromium, phone-chrome and phone-safari.

## 6. Whole-change checks

- [x] 6.1 Run the frontend Vitest, lint, build and `scripts/check-scenario-coverage.sh`; verify all pass and every scenario ID of the delta has a test.
- [x] 6.2 The `test-runner` runs the full Playwright suite on desktop-chromium, phone-chrome and phone-safari; verify it passes.
- [x] 6.3 Take the final shots of design.md "Shot list" into `frontend/screenshots/ui-content-render-polish/` (with the `before/` twins from `main`); verify each file exists and shows the state its reason names.
- [x] 6.4 Write the PR "Live check" block from design.md "Live-check items" (route, account, state per item); verify the block is in the PR description.
- [ ] 6.5 PR-level review by the `code-gate-reviewer` and the `visual-reviewer` against the shots; verify their findings are fixed or answered.

## Workflow follow-up

- Archive in the same PR: sync the delta to `openspec/specs/web-content-items/spec.md`, then rename the scenario "R6-S2 Code uses the body font" to "Code uses the code font" in the main spec (openspec 1.15.0 cannot rename inside a delta, design decision 9), and check the test titles still match by ID.
- Mark the PR ready for the final code owner review.
