# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title (`[web-item-matching/R<n>-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized under about 150k of agent context. The gap-fill and dropdown tests (design.md "Tests") must pass unchanged after every group; an edit to any other existing test is a run decision named in the slice report. `web-item-matching` is already in `FRONTEND_CAPABILITIES`, so no script task is needed. No code or tests are written at the spec stage.

## 0. Dependency

- [ ] 0.1 After PR #824 (#531, `ui-item-dropdown-answer`) is merged into `main`, merge `origin/main` into the branch with a merge commit (no rebase, no force-push); check that `frontend/src/items/registry.ts` has `check?`, `frontend/src/ui/AnswerFrame.tsx` calls it and web-student-content R4-S18 is on `main`. No code of this change starts before.

## 1. The controlled View and the check

- [ ] 1.1 `frontend/src/items/matching/entry.tsx`: the answer type `(string | null)[]`; the `View` controlled by `answer`, `onAnswer`, `disabled` and `errors` (pairs derived from `answer`, a text that is not a right item, not a string or repeated leaves its left item unpaired; the fitted null-filled array reported on mount and when the left count changes, as the dropdown View's `latest` ref and `lastPick` guard do; without `onAnswer` the local state of R3 unchanged); the numbers of pairs that arrive from outside dense in left order, pairs made by presses the lowest free number; vanished pairs dropped; the View's live region silent on a change from outside. Cover web-item-matching/R5-S1 and R6-S5 (the component part: numbers, silence).
- [ ] 1.2 The entry's `check` (`REQUIRED` for every left item with no valid pair; nothing when all are paired) and the pending pick left as it is. Cover web-item-matching/R5-S2 (component part) and R5-S3 (component part).
- [ ] 1.3 Run lint, format check, unit tests (every gap-fill and dropdown test unchanged, said in the slice report), build and `scripts/check-scenario-coverage.sh`.

## 2. Marks, messages and busy

- [ ] 2.1 `entry.tsx` and `entry.module.css`: the marked item (`aria-invalid="true"`, `aria-describedby`, the `--border-width-strong` danger border with padding minus one border width, after the pending rule), the message under the item inside its list entry with `FieldError`, the clearing when an item's pair changes (the `errors` identity compared in render, not in an effect; making an item pending does not clear), `.item:disabled` (`--opacity-disabled`, `cursor: not-allowed`, no hover change; `aria-pressed` and badge kept). Cover web-item-matching/R5-S3, R5-S4 and R5-S9 (component and style parts).
- [ ] 2.2 The 400 mapping in the View: `REQUIRED`, the tailored not-valid text for INVALID_FORMAT, INVALID_TYPE and a code with no `fieldErrors` key, the `fieldErrors.<code>` text alone for the others; a 400 at `answer` and the other failures stay the frame's banners. The `en` and `ru` keys of design.md "Copy" (`items.matching.unitErrors.*`; the bundle and copy-rule tests pass). Cover web-item-matching/R5-S5, R5-S6 and R5-S7 (component part: busy, held, focus after a send).
- [ ] 2.3 Edit the existing tests that the new behaviour contradicts, as a run decision named in the slice report (design.md "Tests"): `frontend/src/items/matching/entry.test.tsx` (R1-S1: an `AnswerResult` and a `check`, no `answerBody`) and `frontend/src/items/matching/StudentPage.test.tsx` (R4-S6: the form and "Send"). Cover web-item-matching/R1-S1 and R4-S6.
- [ ] 2.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. `AnswerResult` and the rows

- [ ] 3.1 `entry.tsx` and `entry.module.css`: `AnswerResult` (design.md decision 8: the `<ol>` named by `items.matching.result.perPair`, a row per left item with the mark icon, the hidden word, the left text, "Your match" or "Not paired" and, for a wrong mark, "Right answer"; nothing when the inputs do not line up), the copied CSS (design.md decision 11), the keys `items.matching.result.*` in `en` and `ru`; registered as the entry's `AnswerResult`. Cover web-item-matching/R6-S1, R6-S2, R6-S3 and R6-S4 (component and unit tests over the page and the entry).
- [ ] 3.2 Component tests over the page for the stored answer: the reload with the stored pairs, their numbers and the result, `[]`, the held frame, and `itemChanged` with its note and the dropped pairs (web-item-matching/R6-S5 and R6-S6), and the teacher's results page over `AnswerResultItem` with `lang` `''` and `en` (web-item-matching/R6-S8).
- [ ] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 4. Real-backend Playwright

- [ ] 4.1 A spec against the real backend (`frontend/e2e/itemMatchingAnswer.spec.ts`; read `itemMatching.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts` for the seeding and helpers first; no change to the gap-fill or dropdown specs), on `desktop-chromium`, `phone-chrome` and `phone-safari`: R5-S2 (send, the stored array), R5-S3 (unpaired items, no request, marks and focus), R5-S5 (the held `PUT`: disabled items, "Sending…", focus), R5-S6 (a teacher rewords a right item through the API: the 400 message at the item), R6-S5 (a reload shows the stored pairs and the result), R6-S6 (the teacher edits the item: the note and the dropped pair), R6-S1 and R6-S2 (the rows against the real marks), R6-S3 (change and send again). Run the existing R3-S7 test of `itemMatching.spec.ts` (student page) and edit only what the new structure forces.
- [ ] 4.2 The layout claims jsdom cannot prove, in the same spec: R5-S8 (25 unpaired pairs with 100-letter sides at 360 and 320 in en and ru: the messages wrap, no side scroll, the focused item not hidden by the tab bar), R5-S9 (the accessibility tree and the borders) and R6-S7 (25 wrong pairs at 360 and 320 in en and ru).
- [ ] 4.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the new spec, `studentLesson`, `itemMatching`, `itemGapFill` and `itemDropdown` on `desktop-chromium` with `--grep-invert zshots`, then the new spec on `phone-chrome` and `phone-safari` once.

## 5. Shots, live check, review

- [ ] 5.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-matching-answer/` by `.agents/zshots.md`, including the before crop from `main`.
- [ ] 5.2 Write the live-check content for LC1 to LC13 of design.md (LC7 with the VoiceOver and NVDA check of `aria-invalid` on a button) for the PR block (not carried out in an unattended run); the bug hunt of the code phase runs as the brief says.
- [ ] 5.3 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together (the review range, the screenshot folder and the live-check plan); a fresh test-diff `reviewer` checks the diff of every existing test named in design.md "Tests" against its scenarios (no assertion dropped, no THEN weakened) and that no gap-fill or dropdown test changed.

## Workflow follow-up

- Run the code review gate as 5.3 says, and the full 3-project `test-runner` run after the last slice.
- Report in the PR the itemChanged edge (design.md Risks R-a), the ARIA note of M1 (R-c) and the textual overlap with PR #818 in `frontend/src/items/registry.ts` and the i18n json files.
- Issue #825 (extract shared result rows and unit messages into `src/ui/`) already has the matching comment of 2026-12-22; no new issue is needed.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-item-matching` R5, R6; MODIFIED R1, R4) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
