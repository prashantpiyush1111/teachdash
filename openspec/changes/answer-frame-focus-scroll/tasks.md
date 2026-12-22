## 1. The answer frame scrolls to the first invalid input

- [x] 1.1 Write the Vitest tests in `frontend/src/pages/StudentLessonPage.test.tsx`, titled `[web-student-content/R4-S10]` and `[web-student-content/R4-S18]`: a layout read (`offsetHeight`) happens while the mark is in the DOM and before that unit's `focus()`. Run them and see them fail before 1.2
- [x] 1.2 Add the layout read with its short comment to the restore effect of `frontend/src/ui/AnswerFrame.tsx`, right after `if (restore === 0) return` (design.md decision 1)
- [x] 1.3 Remove the workaround from `frontend/src/items/matching/entry.tsx` (`view` ref, effect, `ref={view}`, the import only if unused) and from `frontend/src/items/wordBox/entry.tsx` (the effect only)
- [x] 1.4 Add the Playwright test of the second run of R4-S10 to `frontend/e2e/studentLesson.spec.ts`, titled `[web-student-content/R4-S10] ...` with a phrase of its own for `--grep`: 360 CSS px, a gap fill with a long text, a stubbed 400; precondition that "Gap 2" is out of the window with focus on "Send"; then "Gap 2" is focused, in view and clear of the tab bar
- [x] 1.5 In the R5-S8 tests of `itemMatchingAnswer.spec.ts` and `itemDropdownAnswer.spec.ts`, wait with `expect.poll(() => notHidden(button)).toBe(true)` before reading the box of "Send"; confirm that `itemWordBoxAnswer.spec.ts` already does. Remove or weaken no assertion
- [x] 1.6 Run Vitest, lint, type check, `scripts/check-scenario-coverage.sh` and the touched Playwright specs on desktop-chromium
- [x] 1.7 On a stack built from the final code, run the Linux WebKit loop with no patched page (mode `base`, design.md decision 4): matching R5-S8 at least 192 runs; word-box R5-S8, dropdown R5-S8 and the new R4-S10 run at least 96 each. Pass: no failure at any assertion about the focused marked unit (design.md decision 4). Capture the assertion line, expected and received values of every failure; explain or rerun and name any other failure, and count none as D7 without its captured line
- [x] 1.8 Control: run the same matching loop with the fix taken away (mode `off`, which now returns 0 for `offsetHeight` and makes `scrollIntoView` a no-op, design.md decision 4). It must fail in some runs, which shows that the loop detects the bug; if it does not, say so and do not count 1.7 as proof. Also run the new R4-S10 loop once in mode `off` and record the result; it is expected to fail, as it did with the read only (D8)
- [x] 1.9 Put the run counts and failures of 1.7 and 1.8 and the `off` patch of design.md decision 4 in the PR Proofs block, saying that only matching R5-S8 is shown to detect the dropped scroll, that the R4-S10 run detects the clipped field (failed 96 of 96 with the read only) and that the word-box and dropdown runs show no regression only; list D6 in the PR block "Decisions to check"
- [ ] 1.10 Run the full suite on desktop-chromium, phone-chrome and phone-safari (`test-runner` role) on the final code; name any failed test and the result of its rerun
- [x] 1.11 Add `scrollIntoView` nearest after the focus of the marked unit in AnswerFrame, with a Vitest assertion seen red first (D8)

## 2. Workflow follow-up

- [ ] 2.1 Code review gate
- [x] 2.2 Note on #835 that the copies of the workaround in #847 and #850 are redundant
- [ ] 2.3 Archive the change in the same PR
- [ ] 2.4 Mark the PR ready for the final code owner review
