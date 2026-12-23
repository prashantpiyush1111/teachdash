# Tasks

Frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the title (`[web-item-video/R<n>-S<m>]` or `[web-content-items/R<n>-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots` while the temporary zshots spec exists. The full suite on all 3 projects is the `test-runner` role's, after the last slice. No test loads YouTube.

## 1. The parser, the copy, the view and the projection

- [x] 1.1 Add `web-item-video` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`; verify the script runs and lists the new scenarios as uncovered.
- [x] 1.2 `frontend/src/items/video/youtube.ts` (design.md decision 1), `limits.ts` (2000, 200) and `project` with `outlineText` (decision 7); Vitest tests of web-item-video/R3-S6, R3-S7 and R4-S4, with the tables of item-video R1-S8, R1-S9 and R2-S4 to R2-S8.
- [x] 1.3 The keys of design.md "Copy" in `en.json` and `ru.json` under `items.video`; the `INVALID_FORMAT` text is that of D19; verify the bundle parity and copy-rule tests pass and a test reads the U+00A0 by character code.
- [x] 1.4 `frontend/src/items/video/View.tsx` and its CSS module (decision 6, design.md "Visual plan": UI `lang` on the link and the empty line, the link start-aligned); Vitest tests of web-item-video/R3-S1, R3-S2, R3-S3, R3-S5 and the component part of R3-S4 (`load` fired by the test).
- [x] 1.5 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 2. The editor, the registration and the tests it breaks

- [ ] 2.1 `TextInput.inputMode` gains `'url'` (decision 9); `frontend/src/items/video/messages.ts` and `Editor.tsx` (decisions 2 to 5); Vitest tests of web-item-video/R1-S2 to R1-S7 and R2-S1 to R2-S6 in `en` and `ru`, over `EditorPane` where focus, the banner, "Discard changes" or a 409 is asserted; the status is emptied and its timer cancelled as R1-S7 says.
- [ ] 2.2 `entry.tsx` (decision 8) and `videoEntry` appended last in `ITEM_TYPES`; tests of web-item-video/R1-S1, R4-S1 (the preview on a saved item; a draft keeps the shared line until the first Save) and R4-S5.
- [ ] 2.3 Edit the existing unit tests of design.md "Existing tests this change edits" for web-content-items R2, R7, R12 and R13 as modified; no assertion dropped, no THEN weakened; a further file is named before it is edited.
- [ ] 2.4 Edit the existing Playwright specs named there: entries, Tab runs and counts in `items.spec.ts`, `itemWordBox.spec.ts`, `russianFit.spec.ts`. Measure the picker panel with twelve entries and raise each viewport height that no longer fits, recording the measured numbers in the slice report.
- [ ] 2.5 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh`, and `items`, `itemWordBox`, `russianFit`, `typeCatalogueFit` on `desktop-chromium`.

## 3. End to end

- [ ] 3.1 A helper that stubs `https://www.youtube-nocookie.com/**` with `page.context().route` to a local page, and `frontend/e2e/itemVideo.spec.ts` against the real backend on the three projects: web-item-video/R1-S8, R1-S9, R1-S10, R3-S4, R3-S8, R4-S2 and R4-S3, setting the stub before any navigation; the Back check of R3-S4 runs at 360 CSS px. If a project does not route the iframe request, report it; no test may reach YouTube.
- [ ] 3.2 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run `itemVideo` on `desktop-chromium`, then on `phone-chrome` and `phone-safari` once.

## 4. Shots and proofs

- [ ] 4.1 Capture the shot list of design.md "UI design" into `frontend/screenshots/ui-item-video/` by `.agents/zshots.md`, the player stubbed; verify each of the ten shots exists.
- [ ] 4.2 Write the live-check items of design.md for the PR, and under Proofs record that the real player playing in Chrome and in Safari behind the CSP (start time honoured, no error 153) is a live-check item people do: agents' tests never load YouTube, so no agent claims it.

## Workflow follow-up

- Run the code review gate (`code-gate-reviewer` and `visual-reviewer` together) after the full 3-project `test-runner` run.
- Put design.md "Decisions to check" in the PR block "Engineer must look".
- Archive the change in the same PR after code approval (ADDED `web-item-video` R1-R4; MODIFIED `web-content-items` R2, R7, R12, R13) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
