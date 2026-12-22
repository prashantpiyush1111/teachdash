# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section, no Red step, no tests gate. Each task ends with "Proof: ...": the command and the expected result; the proofs go to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`). Only `frontend/e2e/itemWordBox.spec.ts` and `frontend/e2e/itemDropdownAnswer.spec.ts` change. Commands run in `frontend/`. If a fix needs `frontend/src`, stop and report to the main agent (design.md, Context).

## 1. Part A: R4-S1 viewport height (#830)

- [x] 1.1 In `[web-item-word-box/R4-S1]` change both `840` to `910`: the `fresh(phone ? 360 : 1280, 840)` call and `page.setViewportSize({ width, height: 840 })`. Also change the two comments that say 840 in that test (about lines 2083 and 2134) to 910. Update the comment near the check with the Linux figures (panel about 839 en / 857 ru, room = height - 16, minimum 855 / 873). No tolerance, no assertion change. Proof: `git diff` shows only these two numbers and the comments in that test, and no `840` is left in the R4-S1 test (a grep of the test's lines finds none).
- [x] 1.2 Local targeted run. Proof: `npx playwright test e2e/itemWordBox.spec.ts --project=desktop-chromium -g "R4-S1"` green for en and ru (2 passed). Limit, said in "Proofs": macOS has 128 / 92 px spare, so this shows no regression only; task 5.1 is the Linux proof.

## 2. Part B: the helper and the two calls (#832)

- [x] 2.1 Add a local `withoutTransitions(page, item)` to `itemDropdownAnswer.spec.ts`: `page.emulateMedia({ reducedMotion: 'reduce' })`, then `await expect(item).toHaveCSS('transition-duration', '0s')`; a comment says it mirrors `itemMatchingAnswer.spec.ts` of PR #826, to be deduplicated when #826 merges. Proof: `npm run lint` passes.
- [x] 2.2 Call it right before the hover at site A (`[web-item-dropdown/R5-S3]`, about lines 446-448) and site B (`busy()` in `[web-item-dropdown/R5-S5] While busy or held`, about lines 520-521), on the select being hovered. No `canHover` guard, no assertion removed or loosened. Proof: `git diff` shows only the helper and two calls.
- [x] 2.3 Targeted run. Proof: `npx playwright test e2e/itemDropdownAnswer.spec.ts --project=desktop-chromium -g "R5-S3\] Empty gaps|R5-S5\] While busy"` green.
- [x] 2.4 Mutation proof, site A: in `src/ui/InlineSelect.module.css` drop `:not(.invalid)` from `.select:hover:enabled:not(.invalid)`; run the command of 2.3. Proof: the R5-S3 check after the hover fails; output recorded.
- [x] 2.5 Mutation proof, site B: drop `:enabled` from the same rule; run the command of 2.3. Confirm the mutation flips the R5-S5 check; if `:hover` on a disabled element under `force` does not match, pick another mutation that still changes what `:hover` applies to the disabled select (only the hover rule's selector or its declarations); a mutation that changes the border without the hover is not allowed. If no such mutation flips the check, record "site B not provable by mutation" with the reason in "Proofs" and log the run decision in "Decisions to check". Proof: the R5-S5 check fails with output recorded, or the "not provable" record exists.
- [x] 2.6 Revert both mutations. Proof: `git status` shows no change under `frontend/src`; `git diff --stat` lists only the two e2e files.
- [x] 2.7 Run on all projects. Proof: `npx playwright test e2e/itemDropdownAnswer.spec.ts` green on desktop-chromium, phone-chrome and phone-safari.

## 3. Checks

- [x] 3.1 Lint and format of the changed files. Proof: `npm run lint` and `npx prettier --check e2e/itemWordBox.spec.ts e2e/itemDropdownAnswer.spec.ts` (or `npm run format:check`) pass.
- [x] 3.2 The diff touches no file under `frontend/src` and no assertion is removed or loosened. Proof: `git diff --stat main...HEAD -- frontend/src` is empty; the test-diff `reviewer` (group 4) checks the assertions.

## 4. Review of the changed approved tests

- [ ] 4.1 A fresh test-diff `reviewer` reads the diff of both e2e files against the approved scenarios (`web-item-word-box/R4-S1`, `web-item-dropdown/R5-S3`, `web-item-dropdown/R5-S5`): no assertion removed or loosened, the new waits only strengthen. Proof: the reviewer's report under `.agents/reports/fix-word-box-picker-e2e/` with no open finding to fix in the PR.

## 5. Linux proof and Proofs block

- [ ] 5.1 On the final head before the code gate the orchestrator runs `gh workflow run ci --ref fix-word-box-picker-e2e` and reads the e2e jobs. Proof: R4-S1 en and ru green on desktop-chromium; `itemDropdownAnswer.spec.ts` green on desktop-chromium, phone-chrome and phone-safari; the run URL is in "Proofs". If the dispatch is refused, only the main run after the merge proves it, named as a risk.
- [ ] 5.2 Write the proofs of groups 1-5 (commands, counts, both mutations with the failing output, the Linux run URL, the limit of 1.2) to a file and publish it with `scripts/flow/pr-block proofs <file>`. Also publish "Decisions to check" and "Engineer must look" (strengthening of approved tests, Part A's fixed 910 and its #766 risk, `Closes #832` added by the main agent). Proof: the PR description shows the blocks.
