# Tasks

Frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the title (`[web-item-embed/R<n>-S<m>]` or `[web-content-items/R<n>-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots` while the temporary zshots spec exists. The full suite on all 3 projects is the `test-runner` role's, after the last slice. No test loads Wordwall or LearningApps.

## 1. The parser, the copy, the view and the projection

- [x] 1.1 Add `web-item-embed` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`; verify the script runs and lists the new scenarios as uncovered.
- [x] 1.2 Export `scan` from `frontend/src/items/video/youtube.ts` with no behaviour change; `frontend/src/items/embed/parse.ts` (design.md decision 3), `limits.ts` (2000, 200) and `project.ts` with `project` and `outlineText` (decision 8), tested through the entry in 2.2; verify the video tests pass unchanged.
- [x] 1.3 The keys of design.md "Copy" in `en.json` and `ru.json` under `items.embed`; verify the bundle parity and copy-rule tests pass and a test reads the U+00A0 by character code.
- [x] 1.4 `frontend/src/items/embed/View.tsx` and `View.module.css` (decisions 2 and 7, design.md "Visual plan"); Vitest tests of web-item-embed/R3-S1, R3-S2, R3-S3, R3-S5 and the component part of R3-S4 (`load` fired by the test).
- [x] 1.5 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 2. The editor, the registration and the tests it breaks

- [x] 2.1 `frontend/src/items/embed/messages.ts` and `Editor.tsx` (decisions 4 to 6); Vitest tests of web-item-embed/R1-S2 to R1-S7 and R2-S1 to R2-S6 in `en` and `ru`, over `EditorPane` where focus, the banner, "Discard changes" or a 409 is asserted.
- [x] 2.2 `entry.tsx` (decision 9) and `embedEntry` appended last in `ITEM_TYPES`; Vitest tests of web-item-embed/R3-S6, R3-S7 and R4-S4 with the tables of item-embed R1-S8 and R2-S4 to R2-S8; tests of web-item-embed/R1-S1, R4-S1 (the preview on a saved item; a draft keeps the shared line until the first Save) and R4-S5.
- [x] 2.3 Edit the existing unit tests of design.md "Existing tests this change edits" for web-content-items R2, R7, R12, R13 as modified; no assertion dropped, no THEN weakened; a further file is named before it is edited.
- [x] 2.4 Edit the existing Playwright specs named there: entries, `nth` indexes, Tab runs and counts. Measure the picker panel with thirteen entries and raise each viewport height that no longer fits, recording the measured numbers in the slice report.
- [x] 2.5 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh`, and `items`, `itemWordBox`, `itemSort`, `itemReorder`, `russianFit`, `typeCatalogueFit` and `itemVideo` on `desktop-chromium`.

## 3. End to end

- [x] 3.1 `frontend/e2e/embedStub.ts`, which routes `https://wordwall.net/**` and `https://learningapps.org/**` with `page.context().route` to a local page, and `frontend/e2e/itemEmbed.spec.ts` against the real backend on the three projects: web-item-embed/R1-S8, R1-S9, R1-S10, R3-S4, R3-S8, R4-S2 and R4-S3, the stub set before any navigation; the Back check of R3-S4 runs at 360 CSS px. If a project does not route the frame request, report it; no test may reach a provider.
- [x] 3.2 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run `itemEmbed` on `desktop-chromium`, then on `phone-chrome` and `phone-safari` once.

## 4. Shots and proofs

- [x] 4.1 Capture the shot list of design.md "UI design" into `frontend/screenshots/ui-item-embed/` by `.agents/zshots.md`, the providers stubbed; verify each of the thirteen shots exists.
- [x] 4.2 Write the live-check items of design.md for the PR, and under Proofs record one real Wordwall game and one real LearningApps app loading in a real browser behind the CSP at the bare address the view builds (`https://wordwall.net/embed/<embedId>` with no `themeId`, `https://learningapps.org/watch?app=<embedId>`). Record there too the constitution §10 live check of both providers from Russia and from the EU. If nobody has run one of them, Proofs says so and leaves it to the engineer; no agent claims a run it did not see.

## 5. Merge of main

- [x] 5.1 Merge `origin/main` into the branch with a plain merge commit and resolve the conflicts by keeping both sides, `linkEntry` before `embedEntry` in `ITEM_TYPES`; a clash of behaviour is not guessed.
- [x] 5.2 Bring counts, indexes, Tab runs, lists and picker viewport heights to fourteen entries (design.md "Existing tests this change edits", the places merged with no conflict included), the `embed` entry tests to index 13 after "Link"; measure the panel and record the numbers in the slice report. Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh --strict` and the Playwright specs named there.
- [x] 5.3 F4: in `frontend/src/items/embed/Editor.test.tsx` check the focus inside `waitFor`; verify the file passes.
- [x] 5.4 The `test-runner` runs the full 3-project Playwright suite on the merged head.
- [ ] 5.5 Retake the shots of design.md "Shot list" that the merge changed (12, the picker, by the retake rule of `.agents/zshots.md`) on the merged head.

## Workflow follow-up

- A fresh `reviewer` checks the diff of the existing tests at the code phase (D18).
- Run the code review gate (`code-gate-reviewer` and `visual-reviewer` together) after the full 3-project `test-runner` run.
- Do the live check of design.md "UI design", the check from Russia and the EU included; put design.md "Decisions to check" and the proposal's ENGINEER MUST LOOK items in the PR block "Engineer must look".
- Archive the change in the same PR after code approval (ADDED `web-item-embed` R1-R4; MODIFIED `web-content-items` R2, R7, R12, R13) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
