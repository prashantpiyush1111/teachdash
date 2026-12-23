# Tasks: ui-question-list-shell

A frontend-only change: no "Failing tests" section and no test review task. Design: design.md (decision numbers below). Slice runs use targeted Playwright on `desktop-chromium` (with `--grep-invert zshots` while the temporary zshots spec exists). "Allowed edits" are those of design.md decision 9: no expected value changes except the two dialog body texts, shell-owned classes (negative assertions included) read `rowStyles`, and one assertion is added in R1-S11.

## 1. The shell and the test editor

- [x] 1.1 Take the "before" shots of the shot list (full screens 1-5, crops C1-C7) on the unchanged code.
- [x] 1.2 Add `items/rowList/`: `rows.ts`, `useRowFocus.ts`, `RemoveRowDialog.tsx`, `RowList.tsx`, `RowList.module.css`, `messageHelpers.ts` (decisions 1, 2, 4, 5, 6).
- [x] 1.3 Add `items/rowList/RowList.test.tsx`: Add and Remove disabled at the limits and a list over the maximum not truncated; focus after a move at both ends; focus after Add with and without scroll; cancel focus, confirm focus and the fallback after the rows shrink; the copy functions get the row's 0-based position; no status region without `status`.
- [x] 1.4 Move the shell parts of `items/test/Editor.tsx` and its CSS to `items/rowList/`, make its `messages.ts` (which stays) use the shared helpers, and delete its `RemoveQuestionDialog.tsx`; the dialog body text stays as it is in this task.
- [x] 1.5 Proof: `items/test/` unit tests and `e2e/itemTest.spec.ts` pass with only the allowed edits (class import and the counter loop); `messages.test.ts` unchanged. Commit.

## 2. The numeric editor

- [x] 2.1 Move the shell parts of `items/numeric/Editor.tsx` and its CSS to the shell, make its `messages.ts` use the shared helpers, and delete its dialog file; `entry.tsx` and the dialog body are not touched.
- [x] 2.2 Proof: `items/numeric/` unit tests and `e2e/itemNumeric.spec.ts` pass with only the allowed edits; `messages.test.ts` unchanged. Commit.

## 3. The true-false editor

- [x] 3.1 Move the shell parts of `items/true-false/Editor.tsx` and its CSS to the shell, make its `messages.ts` use the shared helpers, and delete its dialog file; `entry.tsx` is not touched.
- [x] 3.2 Proof: `items/true-false/` unit tests and `e2e/itemTrueFalse.spec.ts` pass with only the allowed edits; `messages.test.ts` unchanged. Commit.

## 4. The reorder editor

- [x] 4.1 Move the shell parts of `items/reorder/Editor.tsx` and its CSS to the shell (scroll after Add, extra head and block classes), make its `messages.ts` use the shared helpers, and delete its dialog file. The total counter takes the shell's `--space-inline` here.
- [x] 4.2 Proof: `items/reorder/` unit tests and `e2e/itemReorder.spec.ts` pass with only the allowed edits (the negative `over` and `listEnd` assertions on `rowStyles`); `messages.test.ts` unchanged. Commit.

## 5. The sort editor

- [x] 5.1 Move the shell parts of `items/sort/Editor.tsx` and its CSS to the shell (focus on `title`, fallback `input`, scroll after Add, adjacent list-end gap), make its `messages.ts` use the shared helpers, and delete its dialog file.
- [x] 5.2 Proof: `items/sort/` unit tests and `e2e/itemSort.spec.ts` pass with only the allowed edits (the negative total-counter `over` assertions on `rowStyles`); `messages.test.ts` unchanged. Commit.

## 6. Small slips

- [x] 6.1 Test dialog body: `items.test.removeDialog.body` in `en.json` and `ru.json` (U+00A0 after «и») with the number passed; change the two body strings in `items/test/Editor.test.tsx`, whose test titles keep `[web-item-test/R1-S11]`, and make its `getByText(body)` line compare the raw text with `{ normalizer: (s) => s }` (decision 9), the `ru` string with U+00A0. Proof: that test passes in `en` and `ru`, and the i18n tests pass.
- [x] 6.2 Reorder: `.count` `gap: var(--space-inline)` and the chip icon on the first line (decision 8). Proof: crops C2-C4 after, against the before ones.
- [x] 6.3 Remove the layout effect and the `view` ref in `items/test/entry.tsx`. Proof: the existing tests of web-item-test R5-S9 pass, `npx playwright test e2e/itemTestAnswer.spec.ts --project=phone-safari` included. The Safari live check is not done here: it is a person's item of the live-check list (design.md).
- [x] 6.4 Commit each slip separately.

## 7. Checks

- [x] 7.1 `npm run lint`, the unit tests, the build and `scripts/check-scenario-coverage.sh` pass.
- [x] 7.2 The diff of the existing test files holds only the edits of design.md decision 9. No negative class assertion in the five `Editor.test.tsx` (`not.toContain`, `classList.contains`, a `toBeNull` or empty-list query) can pass vacuously: each takes its class from the module whose CSS file declares it for that element.
- [x] 7.3 The test-runner runs the full Playwright suite on all 3 projects.
- [x] 7.4 The final shots of the shot list (full screens 1-5, crops C1-C7) are taken. The live check is not done here: it is a person's, listed in the PR "Live check" block.

## Workflow follow-up

- [x] Code review gate (a fresh reviewer checks the test diff, O5).
- [x] Archive in the same PR.
- [x] Mark the PR ready for the final code owner review. #753 stays open for PR 2 (O12, O13; proposal, Impact).
