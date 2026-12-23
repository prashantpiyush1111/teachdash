# Tasks

Frontend only: no "Failing tests" section and no test review. Each group lands its own tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots` while the temporary zshots spec exists. Read design.md before the first group (twins: `items/matching/` for the check and messages, `items/sort/` for select-then-place, `items/rowList/` for the rows).

## 1. Type, draft, picture rows and outline row (R1)

- [x] 1.1 Add `web-item-label-pictures` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`.
- [x] 1.2 Token `--thumbnail-width` (design.md decision 14): `tokens.css`, `tokens.test.ts`, the row in `design-code.md`; `scripts/check-design-index` passes. If a permission prompt denies the `design-code.md` edit, report it and do not work around it.
- [x] 1.3 The copy keys of R1 in `en.json` and `ru.json`; `PictureFrame`; the rows of `Editor.tsx` (ids, resync, upload, replace, keep, busy, add, move, remove dialog; design.md decisions 2 to 5 and 8), the `Editor` key and the busy reset in `ui/EditorPane.tsx` (existing Discard and "Load saved version" tests pass unchanged) and the plain mode radios (their behaviour is group 2). Component tests: web-item-label-pictures/R1-S2 to R1-S4, R1-S6 to R1-S11, R1-S13, R1-S15.
- [x] 1.4 `entry.tsx` with `outlineText` and a minimal `project` and View (completed in group 3); append the entry to `ITEM_TYPES`. Tests: R1-S1, R1-S12.
- [x] 1.4a PR #925 is merged (proposal Clarifications 26 and 27): `origin/main` merged with a plain merge commit; registry, catalogue, i18n and `FRONTEND_CAPABILITIES` hold both Embed and Picture labels.
- [x] 1.4b The deltas are redone on the merged main specs (with `web-client` R24, Clarifications 28) and the spec gate is requested again (`frontend-spec-critic` on the new deltas, gate request "spec", GATE spec); go on only after approval.
- [x] 1.5 Edit the existing unit and e2e tests of design.md "Existing tests this change edits" (web-content-items R2, R7-S1, R12-S6, R12-S9, R13-S4; web-item-sort/R4-S1; web-item-word-box/R4-S1) under its rule; name any further edit.
- [x] 1.6 `frontend/e2e/itemLabelPictures.spec.ts` against the real backend: R1-S5, R1-S14.
- [x] 1.7 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and targeted Playwright: `itemLabelPictures`, `items`, `russianFit`, `itemWordBox`, `itemSort`, `typeCatalogueFit`.

## 2. Modes, extra labels, uploads and Save (R2)

- [x] 2.1 Mode group, extra label rows, warning, removal, restore and payload shape (design.md decision 10). Tests: web-item-label-pictures/R2-S1 to R2-S6.
- [x] 2.2 `messages.ts`, the registered check, the 400 mapping, upload areas (decisions 6, 7, 9) and the busy rules. Tests: R2-S7 to R2-S20 (mocked 400s for R2-S18 and R2-S19).
- [x] 2.3 Real backend: R2-S21.
- [x] 2.4 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and `itemLabelPictures` on `desktop-chromium`.

## 3. View of the type and pick modes (R3)

- [x] 3.1 `project.ts` and `View.tsx` for type and pick, the frame grid, reset rules (decisions 11, 12); every UI string and image fallback name sets the UI `lang`. Tests: web-item-label-pictures/R3-S1 to R3-S7 (R3-S6 as a Playwright test: the frame size needs a real browser).
- [x] 3.2 Real backend and browser: R3-S8 to R3-S10.
- [x] 3.3 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and `itemLabelPictures` on `desktop-chromium`.

## 4. Drag mode view (R4)

- [x] 4.1 Drag mode in `View.tsx` (list, picture buttons, "Start again", status, focus; UI `lang` as in 3.1). Tests: web-item-label-pictures/R4-S1 to R4-S7 (R4-S7 as a Playwright test: Tab order and key activation need a real browser).
- [x] 4.2 Real backend: R4-S8.
- [x] 4.3 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh --strict` and `itemLabelPictures` on `desktop-chromium`, then on `phone-chrome` and `phone-safari` once.

## 5. Full run, shots, live check, review

- [x] 5.1 Before the full run, fetch and, if `origin/main` moved, merge it with a plain merge commit (no rebase, no force-push): a mechanical conflict keeps both sides, a clash of behaviour parks the issue with the files named.
- [x] 5.2 The `test-runner` role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`); fix what fails. One failure, `web-content-items/R2-S22`, also fails on `main` and belongs to #937 (proposal Clarifications 29).
- [x] 5.3 Capture the final shots of design.md "Shot list" (1280x800) by `.agents/zshots.md`.
- [x] 5.4 Write the live-check content of design.md "Live-check items" for the PR block.

## Workflow follow-up

- [ ] Code review gate: `code-gate-reviewer` and `visual-reviewer`; a fresh `reviewer` checks the diff of the existing tests against their scenarios.
- [ ] Archive the change in the same PR (ADDED `web-item-label-pictures` R1 to R4; MODIFIED `web-content-items`, `web-item-sort`, `web-item-word-box`, `web-client`) and verify scenario coverage.
- [ ] Mark the PR ready for the final code owner review.
