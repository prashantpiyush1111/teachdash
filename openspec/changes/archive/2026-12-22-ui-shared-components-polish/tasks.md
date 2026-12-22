# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Each group lands its own tests; a scenario test has its scenario ID, such as `[web-client/R35-S7]`, at the start of its title. Tests and code are reviewed together at the code gate. `web-client` and `web-content-structure` are already in `FRONTEND_CAPABILITIES`. Three slices for the `frontend-implementer`, in order. Changed existing tests keep the same number of assertions or more (D16, design.md "Callers and existing tests").

## 1. Button: width, type, row icon

- [x] 1.1 Before any production change, take the "before" shots of design.md shot list items 1, 2, 3, 4, 6 and 8 into `frontend/screenshots/ui-shared-components-polish/before/` by `.agents/zshots.md`; verify the files exist.
- [x] 1.2 `ui/Button.tsx` reserves `busyLabel` while idle (decision 1); drop the `reserveLabel` of `EditorFooter.tsx` and `AnswerFrame.tsx`; update the R29-S1 idle test in `Button.test.tsx` (reserved label, not in `textContent` or name). Verify `Button.test.tsx` passes.
- [x] 1.3 Tighten `busyButton.spec.ts` to equal width for R29-S2. Verify it passes on `desktop-chromium`.
- [x] 1.4 Type `ariaDisabled` (decision 3), `ErrorWithRetry.tsx` with its spread, `variant="muted"` in the `ariaDisabled` cases of `Button.test.tsx`. Verify with the type check, and that `cssRules.test.ts` R27-S2 passes.
- [x] 1.5 The row icon rule (decision 6), with a new Playwright test that the icon and label centres of an admin row action differ by at most 1 CSS px, idle, busy, on "Deactivate" and on a wrapped `ru` label at 360 (there the icon is centred on the label's block within 2 CSS px), and the label stays on the name's baseline on the wide screen. Verify that test passes on `desktop-chromium`, then the type check, lint, format check and the whole Vitest suite.

## 2. Start edge

- [x] 2.1 `.startEdge` and `.startEdgeTree` in `Button.module.css`, on the groups of decision 2 (`BuilderHeader`, `PartOutline`, `ItemPicker` on `.picker` with its panel width, `LessonTree`, `ButtonRow`, `CoursePage`). Add to the R2-S7 test of `itemsPhone.spec.ts` a check at 320 CSS px with the panel open: its width is at most the part's 296px and its right edge at most 300px (within 0.5px; no assertion removed). Verify the type check and the Vitest suite pass, and `itemsPhone.spec.ts` (R2-S7) and `items.spec.ts` on all 3 projects.
- [x] 2.2 `lessonMarks.spec.ts`: update the R20-S1, S12 and S13 tests to their scenarios (S12 and S13 include the part actions, "Add item", "Add part", "Show lessons", the course page's "Assign student"; in S1 the box offset per pointer, the icon centres for both and the label check on a fine pointer only). Verify `lessonMarks.spec.ts`, `courses.spec.ts` and `courseAssign.spec.ts` pass on `desktop-chromium` with `--grep-invert zshots`, and `scripts/check-scenario-coverage.sh` passes.

## 3. Menu, dialog, link, long names, design code

- [x] 3.1 `ui/Menu.module.css` (decision 4) with the R35-S7 tests (on projects whose input hovers): in `menu.spec.ts` the pointer, keyboard and resting-pointer runs and the pressed fill of a keyboard-focused item held down by the pointer; in `rail.spec.ts` the held-logout run on the real Profile menu. Verify `menu.spec.ts` and `rail.spec.ts` (R36-S30) pass on all 3 projects.
- [x] 3.2 `ui/Dialog.tsx` (decision 5) with a Vitest case in `Dialog.test.tsx` (Escape is default-prevented while busy and not when idle, also from `<body>`), and extend the R32-S3 test of `adminDialogs.spec.ts`: three presses, also with focus on `<body>`, no `cancel` or `close` event, then the scripted close, and a failed create after which one Escape closes. Verify both pass (`adminDialogs.spec.ts` on `desktop-chromium`).
- [x] 3.3 not needed now: PR #865 is not on this branch; this change's R32-S3 test is the proof. The D8 note goes on the PR.
- [x] 3.4 `text-underline-offset` in `TextLink.module.css` with a rule test in `cssRules.test.ts`; verify it passes.
- [x] 3.5 In `join.spec.ts`, a regression test of the real `/join` page at 360, signed in as a student, with an 80-letter teacher name without spaces: the "Join" button wraps and the page has no horizontal scroll (D5; if it fails, fix it in this change). Verify it passes on `desktop-chromium`.
- [x] 3.6 The three wording edits of `.agents/design/design-code.md` (decision 7); verify by the diff that only those three places change. Then the type check, lint, format check, the whole Vitest suite, `openspec validate ui-shared-components-polish --strict` and `scripts/check-scenario-coverage.sh`.

## 4. Checks and shots

- [x] 4.1 `test-runner`: the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` passes; record the result and commit here. Result on e0e32a78: 3339 tests, 2676 passed, 663 skipped, 0 failed.
- [x] 4.2 Capture the shots of design.md "Shot list" in `frontend/screenshots/ui-shared-components-polish/` by `.agents/zshots.md`, and hand the live-check items for the PR block to the main agent. Verify the files of items 1 to 10 exist and `zshots.spec.ts` is deleted.
- [x] 4.3 A fresh `reviewer` checks the diff of the changed existing tests against their scenarios; verify its report says none is weakened, and list the changes under "Engineer must look".

## Workflow follow-up

- File one follow-up issue for the D12 points, after a search of the open issues.
- "Engineer must look": D1, D3, D6, D12, D15, D16; the D8 note if the #865 test is not on the branch.
- Code review gate with `code-gate-reviewer` and `visual-reviewer`.
- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
