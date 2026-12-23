# Tasks

Frontend-only change: no "Failing tests" section and no test review task. Each group lands its own tests with "[web-client/R<n>-S<m>]" at the start of the title; tests and code are reviewed together at the code gate. Machine rules for every task that runs tests: every Vitest run sets `VITEST_MAX_WORKERS=4`; a full Vitest run goes through `lockf -k /tmp/teachdash-unit.lock`; the full 3-project Playwright run goes through `lockf -k /tmp/teachdash-e2e.lock`, in the background; targeted Playwright runs take no lock, use `--project=desktop-chromium --workers=2` and add `--grep-invert zshots` while the temporary zshots spec exists. Never rebase and never force-push.

No existing test file is expected to change (design.md "Existing tests this change edits"); a slice that must change one names it and the reason first.

## 1. "More" in the bar and its menu

- [x] 1.1 Add `rail.more` ("More" / «Ещё») to `frontend/src/i18n/en.json` and `ru.json`; verify the bundle parity and copy-rule tests pass with `VITEST_MAX_WORKERS=4`.
- [x] 1.2 `Menu.tsx` and `Menu.module.css`: the current link item and the optional role line (design.md decision 3, D2); verify `frame.test.tsx` passes unchanged with `VITEST_MAX_WORKERS=4`.
- [x] 1.3 `Rail.tsx` and `Rail.module.css`: `links`, `TAB_BAR_MAX_COLUMNS`, the "More" trigger and menu, the navigation helper, the 4-column rule, the press key (decisions 1, 2, 4, 5); verified by 1.4.
- [x] 1.4 Vitest component test `frontend/src/ui/Rail.test.tsx`: web-client/R47-S1, R47-S2, R47-S3, R48-S2, R48-S5 (a registered page with unsaved changes: the question and "Keep editing"), R48-S6, and the attribute parts of R48-S1 and R48-S7; verify it passes with `VITEST_MAX_WORKERS=4`.
- [x] 1.5 Run lint, format check, the full unit tests (`VITEST_MAX_WORKERS=4`, under the unit lock), build and `scripts/check-scenario-coverage.sh`.

## 2. Focus, navigation and the layout switch in the app

- [x] 2.1 `frontend/src/moreMenu.test.tsx`, which mocks `./ui/Rail` to pass five links to the real `Rail` (decision 6): web-client/R48-S3, R48-S4, R48-S9 and the "Discard changes" run of R48-S5 (the h1 is focused); verify with `VITEST_MAX_WORKERS=4`.
- [x] 2.2 Vitest test of web-client/R47-S4 for the three real lists (in `Rail.test.tsx` or `moreMenu.test.tsx` without the added links); verify with `VITEST_MAX_WORKERS=4` that it and `frame.test.tsx` pass.

## 3. Layout in a browser and the design code

- [x] 3.1 `frontend/e2e/fixtures/rail.tsx` and `mountRail.ts` (decision 6, with the `../i18n` alias; `fixtureI18n.ts` gains exports only, or a separate alias file) and `frontend/e2e/railMore.spec.ts`: web-client/R47-S5 (360 and 320 px, `en` and `ru`; the two bar links carry `rail.teachers` and `rail.students`; "More" and Profile asserted fully visible), R48-S8 (also the held press on a current "More"), and the layout parts of R48-S1 (menu above the bar, inside the inset, open fill) and R48-S7 (both markers and the focus rings); verify with `railMore`, `rail` and `menu` targeted, `--workers=2`.
- [x] 3.2 Edit `.agents/design/design-code.md` (D12): in "Rail and phone tab bar", columns 2 to 4, never more than 4; the first two links, "More", Profile and the rest in its menu; the "More" head is a title without a role line, the current link in that menu has the start-edge bar, weight 600 and accent icon, and "More" has no chevron. In "States", the focus line: the current menu item's ring is inset past its bar. In "Components/Menu": the head sentence (the "More" menu has a title and no role line) and a sentence for the current link item. Verify by `git diff` that nothing else under `.agents/design/` changed and `scripts/check-design-index` passes.
- [x] 3.3 Run lint, format check, unit tests (`VITEST_MAX_WORKERS=4`, under the unit lock), build and `scripts/check-scenario-coverage.sh --strict`.

## 4. After the last slice

- [x] 4.1 If `origin/main` moved, merge it with a plain merge commit; a mechanical conflict keeps both sides, a clash of behaviour is not guessed. Verify lint and build pass.
- [x] 4.2 Full test run: unit tests (`VITEST_MAX_WORKERS=4`, under the unit lock), then the `test-runner` runs the full 3-project Playwright suite under the e2e lock, in the background; all green.
- [x] 4.3 Final shots: a temporary zshots spec over `mountRail` takes `more-bar-rest.png`, `more-menu-open.png`, `more-menu-current.png` and `more-menu-bar-current.png`, and after the visual review `more-current-closed.png`, `more-focus.png`, `more-pressed.png` and `more-hover.png` (D5, D11, D14, design.md "Shot list"); verify the eight files exist and the spec is deleted and not committed.
- [x] 4.4 Write the live-check items of design.md for the PR, including the Profile menu head, saying that "More" itself cannot be live-checked until later issues add links.

## Workflow follow-up

- Run the code review gate (`code-gate-reviewer` and `visual-reviewer` together) after the full test run and the final shots.
- Put the proposal's ENGINEER MUST LOOK items (D1, D5, D11, D12) in the PR block "Engineer must look".
- Archive the change in the same PR after code approval (ADDED `web-client` R47, R48; MODIFIED R36) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
