# Tasks

Test titles start with "[<scenario ID>]". Frontend-only change: no "Failing tests" section and no test review.

## 1. Data, copy and the tree line (frontend)

- [x] 1.1 `api/lessons.ts`: `ListedLesson` and the lenient count guard for the list (design.md decision 1). Verify with a Vitest unit test of missing, negative, non-integer and non-number values.
- [x] 1.2 `tree.partCount` (value with `{{count, number}}`) in `en` and `ru`; `tree.counts` not needed: web-client R15-S5 requires a Cyrillic letter in every `ru` value, so `LessonTree` joins the two strings with ", ". Verify with the i18n parity and copy-rules tests.
- [x] 1.3 `ui/LessonTree.tsx` and its CSS module: the count line (design.md "UI design"). `LessonPage`: merge on rename, 0 and 0 on create. Vitest for R21-S1, R21-S2, R21-S8 (with the load that started before the create and answers after it) and R21-S10.
- [x] 1.4 Rewrite the "no count" block of the R9-S8 test in `pages/LessonPage.test.tsx`; `npm test` passes.

## 2. The open lesson's counts and end-to-end (frontend)

- [x] 2.1 `LessonPage`: derive the open lesson's counts in one place (design.md decision 3). Vitest for R21-S3, R21-S4, R21-S5, R21-S6, R21-S7, R21-S9, R21-S12, R21-S13 and R21-S14.
- [x] 2.2 Playwright for R21-S11 (in place and drawer); in `e2e/items.spec.ts` scope `getByText('0 items')` to the part head and check other page-wide count matches in the specs that run against the real backend.
- [x] 2.3 Shots of design.md "Shot list", before and after.
- [x] 2.4 `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, `scripts/check-scenario-coverage.sh`, and targeted Playwright (`--grep-invert zshots --workers=2`, desktop-chromium and then all 3 projects): `lessonCounts`, `items`, `parts`, `partsPhone`, `lessons`, `lessonMarks`, `focusRing`, `rail`, `lessonPreview`. The full suite on all 3 projects is the test-runner's and was not run here.
- [ ] 2.5 `.agents/design/design-code.md`, "Tree (lesson tree)": change "a muted state or count on the right" to "a muted state or count on its own line under the name". Verify with `scripts/check-design-index`. If a permission prompt denies the edit, leave it, try no other way and report it (proposal.md, Clarifications 11).

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
