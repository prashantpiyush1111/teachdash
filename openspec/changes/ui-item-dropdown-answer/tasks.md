# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title (`[web-item-dropdown/R<n>-S<m>]` or `[web-student-content/R4-S18]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized under about 150k of agent context. The gap-fill tests (design.md "Tests") must pass unchanged after every group; an edit to any other existing test is a run decision named in the slice report. `web-item-dropdown` is already in `FRONTEND_CAPABILITIES`, so no script task is needed. No code or tests are written at the spec stage.

## 1. `InlineSelect` props and the frame's check hook

- [x] 1.1 `frontend/src/ui/InlineSelect.tsx` and its CSS module: the props `disabled` (native, `--opacity-disabled`, `cursor: not-allowed`, the chevron dimmed with it), `invalid` (`--border-width-strong` `--color-danger-text` border, the padding reduced by one border width so nothing moves) and `describedBy` (`aria-describedby`); tokens only, no new token; hover only on an enabled, unmarked select (a marked one keeps its danger border under hover, a disabled one does not react); the existing width and margin rules and tests unchanged. Vitest cases in `InlineSelect.test.tsx`, with the browser parts (computed styles, the chevron not moving) proven by R5-S3 and R5-S5 in group 4. Covers web-item-dropdown/R5-S3 and R5-S5 (the select states).
- [x] 1.2 `frontend/src/items/registry.ts`: the optional `check?(value: A, content: C)` on the entry type, returning unit errors by index or nothing. `frontend/src/ui/AnswerFrame.tsx`: `submit` calls it after the busy guard and before the request; with errors it clears any earlier banner or unit errors, sets the unit errors, uses the existing unit focus and sends nothing, never entering the busy state (errors that draw no control are the entry's duty, no new frame behaviour); without a `check`, or with a result of `{}` or `undefined`, the old path runs unchanged. Test cases in `StudentLessonPage.test.tsx` over a test registry (an entry with a `check` and the gap-fill entry). Covers web-student-content/R4-S18.
- [x] 1.3 Run lint, format check, unit tests (every gap-fill test unchanged, said in the slice report), build and `scripts/check-scenario-coverage.sh`.

## 2. The controlled View, the check and the messages

- [ ] 2.1 `frontend/src/items/dropdown/entry.tsx`: the answer type `(number | null)[]`; the `View` controlled by `answer`, `onAnswer`, `disabled` and `errors` (fitted array, reported on mount and on a gap count change, "Choose" for an index with no option; without `onAnswer` the local state of R3 unchanged); `InlineSelect` with `disabled`, `invalid`, `describedBy`; the message block under the text with the twin's markup; the D5 clearing when a gap's choice changes; the entry's `check` (`REQUIRED` for every gap with no valid choice). Cover web-item-dropdown/R5-S1, R5-S2 (component part), R5-S3 and R5-S4, including the re-empty case: a gap picked (mark hidden), emptied again, then Send marks it again because the `View` resets its changed-set on a new `errors` value, derived during render and not in an effect (one-gap case: marked again, focus on it, no banner).
- [ ] 2.2 The 400 mapping in the View: `REQUIRED` and the tailored text for INVALID_FORMAT and INVALID_TYPE, "Gap n: <field message>" for other codes; a 400 at `answer` and the other failures stay the frame's banners. The `en` and `ru` keys of design.md "Copy" (`items.dropdown.unitErrors.*`; the bundle and copy-rule tests pass). Cover web-item-dropdown/R5-S6, R5-S7 and R5-S5 (the component part: busy, held, focus after a send).
- [ ] 2.3 Edit the existing tests that the new behaviour contradicts, as a run decision named in the slice report (design.md "Tests"): `frontend/src/items/dropdown/entry.test.tsx` (R1-S1: an `AnswerResult` and a `check`, no `answerBody`) and `frontend/src/items/dropdown/StudentPage.test.tsx` (R4-S6: the form and "Send"). Cover web-item-dropdown/R1-S1 and R4-S6.
- [ ] 2.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. `AnswerResult` and the rows

- [ ] 3.1 `frontend/src/items/dropdown/entry.tsx` and `entry.module.css`: `AnswerResult` (design.md decision 5: the `<ol>` named by `items.dropdown.result.perGap`, a row per gap with the mark icon, the hidden word, "Gap n", the option looked up by index in a `lang` span, "Right answer: <text>" for a wrong gap; nothing when the inputs do not line up), the copied CSS of D9, the keys `items.dropdown.result.*` in `en` and `ru`; registered as the entry's `AnswerResult`. Cover web-item-dropdown/R6-S1, R6-S2, R6-S3 and R6-S4 (component and unit tests over the page and the entry).
- [ ] 3.2 Component tests over the page for the stored answer: the reload with the stored choices and the result, `[]`, the held frame, and `itemChanged` with its note and the unchosen gaps (web-item-dropdown/R6-S5 and R6-S6), and the teacher's results page over `AnswerResultItem` with `lang` `''` and `en` (web-item-dropdown/R6-S8).
- [ ] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 4. Real-backend Playwright

- [ ] 4.1 A spec against the real backend (`frontend/e2e/itemDropdownAnswer.spec.ts`, or `itemDropdown.spec.ts`; read `itemDropdown.spec.ts`, `studentLesson.spec.ts` and `itemGapFill.spec.ts` for the seeding and helpers first; no change to the gap-fill specs), on `desktop-chromium`, `phone-chrome` and `phone-safari`: R5-S2 (send, the stored `[2, 0]`), R5-S3 (empty gaps, no request, the marks and focus), R5-S5 (the held `PUT`: disabled selects, "Sending…", focus), R5-S6 (a teacher removes a picked option through the API: the 400 message at the gap), R6-S5 (a reload shows the stored choices and the result), R6-S6 (the teacher edits the item: the note and the unchosen gap), R6-S1 and R6-S2 (the rows against the real marks), R6-S3 (change and send again).
- [ ] 4.2 The layout claims jsdom cannot prove, in the same spec: R5-S8 (25 empty gaps, a 100-letter option and a 500-letter word at 360 and 320 in en and ru: the messages wrap, no side scroll, the focused select not hidden by the tab bar) and R6-S7 (25 wrong gaps at 360 and 320 in en and ru).
- [ ] 4.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the new spec, `studentLesson`, `itemGapFill` and `itemDropdown` on `desktop-chromium` with `--grep-invert zshots`, then the new spec on `phone-chrome` and `phone-safari` once.

## 5. Shots, live check, review

- [ ] 5.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-dropdown-answer/` by `.agents/zshots.md`, including the before crop from `main`.
- [ ] 5.2 Write the live-check content for L1 to L13 of design.md for the PR block (not carried out in an unattended run); the bug hunt of the code phase runs as the brief says.
- [ ] 5.3 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together (the review range, the screenshot folder and the live-check plan); a fresh test-diff `reviewer` checks the diff of every existing test named in design.md "Tests" against its scenarios (no assertion dropped, no THEN weakened) and that no gap-fill test changed.

## Workflow follow-up

- Run the code review gate as 5.3 says, and the full 3-project `test-runner` run after the last slice.
- Report in the PR the D7 edge case (design.md Risks R-a) and the textual overlap with PR #818 in `frontend/src/items/registry.ts` and the i18n json files.
- The orchestrator files one follow-up issue to extract the shared result rows and unit messages into `src/ui/` (D9), after a search of the open issues.
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-item-dropdown` R5, R6; MODIFIED `web-item-dropdown` R1, R4 and `web-student-content` R4) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
