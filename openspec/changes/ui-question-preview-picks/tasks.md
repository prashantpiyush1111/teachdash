# Tasks: ui-question-preview-picks

A frontend-only change: no "Failing tests" section and no test review task. Design: design.md (decision numbers below). In each slice the tests are written first and seen to fail for the missing behaviour. Slice runs use targeted Playwright on `desktop-chromium` (with `--grep-invert zshots` while the temporary zshots spec exists). Existing tests change only as design.md decision 7 lists.

## 1. Preview picks by identity

- [ ] 1.1 Tests in `items/test/Preview.test.tsx` over the real `EditorPane`: flip and extend the "Down: Question 1" test of R4-S1 (decision 7), with the radio `name`s of the moved question unchanged; retitle the typed-option test of R4-S1 (decision 7, no assertion changes); add tests titled `[web-item-test/R4-S7]` (its seven runs) and `[web-item-test/R4-S8]` (Save 200, first Save, move then Discard, the sent payload, no `data-*`; after the Save answer of the first run wait past `PREVIEW_DEBOUNCE_MS` before asserting, no bare `waitFor`). Verify: they fail on the old code for the missing behaviour (the parts that hold today may pass).
- [ ] 1.2 Add `items/test/identity.ts`, link in `items/test/Editor.tsx` during render after the resync block, copy the ids in `project` and key `TestView` by them (decisions 1, 2, 4). Verify: `items/test/` unit tests pass, with the tests of R3-S3, R3-S4 and R3-S8 unchanged.
- [ ] 1.3 Verify: `npm run lint`, the build, and `e2e/itemTest.spec.ts` and `e2e/itemTestAnswer.spec.ts` on `desktop-chromium` pass with no edit.

## 2. Numeric dialog body

- [ ] 2.1 Take the "before" crop of the numeric remove dialog (shot list, 2) on the unchanged code. Verify: the image exists.
- [ ] 2.2 Change the two `body` strings and the raw-text comparison of `[web-item-numeric/R1-S9]` in `items/numeric/Editor.test.tsx` (decision 7). Verify: the test fails on the old body.
- [ ] 2.3 Set `items.numeric.removeDialog.body` in `en.json` and `ru.json` (U+00A0 after «и») and pass the number in `items/numeric/Editor.tsx`. Verify: the `items/numeric/` and i18n tests pass.

## 3. Checks

- [ ] 3.1 Verify: `npm run lint`, the unit tests, the build and `scripts/check-scenario-coverage.sh` pass.
- [ ] 3.2 The test-runner runs the full Playwright suite on all 3 projects. Verify: its summary has no failure caused by this change.
- [ ] 3.3 Take the final shots of the shot list (crops 1 and 2). Verify: the images exist and match design.md.
- [ ] 3.4 Write the "Live check" block of the PR description from design.md "Live-check items". Verify: every item is in the block.
- [ ] 3.5 A fresh `reviewer` checks the diff of the existing tests against design.md decision 7 and the scenarios (O8). Verify: its report has no open finding.

## Workflow follow-up

- Code review gate.
- Archive in the same PR. After the sync, rename the titles of web-item-test R3-S8 and R4-S1 in `openspec/specs/web-item-test/spec.md` as design.md decision 8 says, and check `openspec validate --specs --strict` for that capability.
- Mark the PR ready for the final code owner review. This change finishes #753.
