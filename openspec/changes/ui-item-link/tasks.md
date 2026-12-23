# Tasks

Frontend only: no "Failing tests" section and no test review. Each group lands its own tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots` while the temporary zshots spec exists. Read design.md before the first group (twins: `items/numeric/` for the draft, the check and the messages; `items/theory/` for no answer; `items/free-text/` for choosing a message).

## 1. Check, copy and coverage script

- [x] 1.1 Add `web-item-link` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`.
- [x] 1.2 `frontend/src/items/link/check.ts` (design.md decisions 2, 3 and 6: the check, the message choice, the host) with Vitest tests of the address cases of web-item-link/R2-S2 to R2-S6 and R3-S2.
- [x] 1.3 The keys of design.md "Copy" in `en.json` and `ru.json` under `items.link.*`; the bundle parity and copy-rule tests pass.
- [x] 1.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh` (IDs of later groups may still be missing).

## 2. Editor, View and entry (not yet registered)

- [x] 2.1 `items/link/Editor.tsx` and `inputMode="url"` in `ui/TextInput.tsx`: fields, emitted payload, registered check, messages. Component tests over `ItemTypesContext` with the entry: web-item-link/R1-S2, R1-S5 to R1-S8, R2-S1 to R2-S9 (R2-S8 and R2-S9 with a mocked 400, since no such 400 is reachable through the UI).
- [x] 2.2 `items/link/entry.tsx` and its CSS: the entry, `outlineText`, `project`, `View`. Tests: web-item-link/R3-S1 to R3-S4, the preview part of R3-S6, and the `outlineText` and row part of R3-S7.
- [x] 2.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. Registration and the existing tests

- [x] 3.1 Append `linkEntry` to `ITEM_TYPES` in `items/registry.ts`. Test web-item-link/R1-S1 over the application's registry.
- [x] 3.2 Edit the existing unit and e2e tests of design.md "Existing tests this change edits" (scenarios: web-content-items R2, R7-S1, R12-S6, R12-S9, R13-S4; web-item-word-box R4-S1), under its rule: only lists, counts, positions after "Theory" and viewport heights change. Name any further edit.
- [x] 3.3 Run lint, format check, unit tests, build, the coverage script, and the targeted Playwright specs `items`, `russianFit`, `itemWordBox`, `itemSort`, `itemReorder` and `typeCatalogueFit`.

## 4. Real-backend Playwright

- [x] 4.1 `frontend/e2e/itemLink.spec.ts` (helpers of `itemSetup` and the student setup of the sibling answer specs): web-item-link/R1-S3, R1-S4, R3-S5, R3-S6 (the lesson preview part), R3-S7 (rows), R3-S8 (360 px, `en` and `ru`) and R3-S9 (keyboard; skipped on WebKit).
- [x] 4.2 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh --strict` and `itemLink` on `desktop-chromium`, then on `phone-chrome` and `phone-safari` once.

## 5. Full run, shots, live check, review

- [x] 5.1 The `test-runner` role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`); fix what fails.
- [x] 5.2 Capture the final shots of design.md "Shot list" (1280x800) by `.agents/zshots.md`.
- [x] 5.3 Write the live-check content of design.md "Live-check items" for the PR block. The live check itself is not run in the unattended run; it is left to the engineer and the final review.
- [x] 5.4 Code review gate: `code-gate-reviewer` and `visual-reviewer`; a fresh `reviewer` checks the diff of the existing tests against their scenarios.

## 6. Merge of main (#901)

- [x] 6.1 Copy the delta specs again from `main` (web-content-items R2, R7, R12, R13 plus this change's words; D16, D17).
- [ ] 6.2 Merge `origin/main`: both types in the registry (`linkEntry` last), lists, counts and picker heights (design.md "Existing tests this change edits"); run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`.
- [ ] 6.3 The `test-runner` runs the full suite on all 3 projects.
- [ ] 6.4 Retake the shots that show the picker or were changed by the merge.
- [ ] 6.5 Code review gate again: `code-gate-reviewer`, `visual-reviewer`, and a fresh `reviewer` on the diff of the existing tests.

## Workflow follow-up

- Run the code review gate as 5.4 says.
- Archive the change in the same PR (ADDED `web-item-link` R1 to R3; MODIFIED `web-content-items`, `web-item-word-box`, `web-item-sort`) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
