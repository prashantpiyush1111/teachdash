# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Each group lands its
own tests with `[web-client/R<n>-S<m>]` at the start of the title; tests and code are reviewed
together at the code gate. Targeted Playwright runs use `desktop-chromium` with
`--grep-invert zshots`. Each group is one slice for the `frontend-implementer`. `web-client` is
already in `FRONTEND_CAPABILITIES`. An edit to an existing test not named in design.md "Tests"
is a run decision named in the slice report. The local stack of this clone is compose project
`teachdash-c`, web port 28081, backend 28080 (root `.env`); never 8081 or 8080.

## 1. The time zone field

- [x] 1.1 Zone text, order, search and cache (design.md decisions 1-3) with Vitest cases for the text forms, the offset forms of web-client/R2-S9 (negative, minutes, "+3" not matching "+13") and the order (negative offsets included).
- [x] 1.2 `ui/TimeZoneSelect` (a fieldset with a legend; the status region mounted on the search input's first focus) with its CSS module, the optional `id` of `Select`, and the `timeZone.*` keys in `en` and `ru` (design.md decision 4, "UI design"); use it in the four forms. Verify by 1.3.
- [x] 1.3 Vitest tests for web-client/R2-S6, R2-S8, R2-S9, R2-S10, R2-S13 and R2-S14 (option and hint), R2-S15, R2-S16, and the request part of R2-S12; R2-S6 has the July run with a fixed clock, R2-S9 fixes the browser's zone and focuses the input before typing.
- [x] 1.4 Playwright tests for web-client/R2-S11 (all four forms) and R2-S12 (pick by search, save, reload `/profile`).
- [x] 1.5 Update the existing tests of design.md "Tests" that the field changes (translations, option text, the label and control lists of `StudentsPage` R2-S2 and `JoinPage` R7-S5, descriptions), with no fewer assertions.
- [x] 1.6 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and the targeted Playwright specs (the new one, `adminTeachers`, `adminDialogs`, `profile`, `students`, `join`, `fieldErrors`, `selectArrow`, `chevron`, `fieldStates`).

## 2. The table rows

- [x] 2.1 `ui/TimeZoneCell` with its CSS module (design.md decision 5), used in `AdminTeachersPage`, `StudentsPage` and `AdminTeacherPage`. Verify by 2.2.
- [x] 2.2 Tests: web-client/R2-S7 (Vitest for the text in en and ru, Playwright for 360 wrapping and no side scroll) and the row parts of R2-S13 and R2-S14 (Vitest, in tests titled with those IDs).
- [x] 2.3 Update the cell texts in `AdminTeacherPage.test.tsx`, `StudentsPage.test.tsx` and `AdminTeachersPage.test.tsx` with no fewer assertions.
- [x] 2.4 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and the targeted Playwright specs (the new one, `adminTeachers`, `adminTeacher`, `students`, `dataTable`).

## 3. One-letter words in Russian

- [x] 3.1 The Vitest-only transform in `vite.config.ts` (design.md decision 7). Verify: the unit tests pass, and `npm run build` output keeps the U+00A0.
- [x] 3.2 Put U+00A0 after every one-letter word in `ru.json`, except inside «ст о л» (design.md decision 6); extend the `[web-client/R15-S5]` test in `copyRules.test.ts` to read the raw file and check the rule and the single exception, with a synthetic failing and passing case. Verify: it fails on the file from `main` and passes after.
- [x] 3.3 Add to `.agents/design/design-code.md` "Copy and languages" exactly one line: "In Russian copy a one-letter word is followed by a non-breaking space (U+00A0)." Verify: the diff of that file is one added line.
- [x] 3.4 Extend `[web-client/R43-S7]` in `e2e/publicFrame.spec.ts` to 1280 and 360: the U+00A0 is there and no line ends on a one-letter word.
- [x] 3.5 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh --strict` and the targeted Playwright specs (`publicFrame`, `russianFit`, the `*Fit` specs, and any spec with a regex or `textContent` comparison over Russian text).

## 4. Shots, live check, review

- [x] 4.1 Capture the final shots of the shot list of design.md "UI design" in `frontend/screenshots/ui-i18n-names-and-spacing/` by `.agents/zshots.md`, with the before shots from `main`; the states the backend cannot produce or hold (shots 8-11) use `page.route` answers.
- [x] 4.2 Put the live-check items of design.md into the PR block.
- [ ] 4.3 Code review gate with `code-gate-reviewer` and `visual-reviewer`; a fresh test-diff `reviewer` checks the edits to existing tests and the transform; the `test-runner` role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`).
- [ ] 4.4 Fix round 1 of the code gate (proposal.md, Clarifications 26-30): `visual-reviewer` F1-F4 (design.md decisions 4 and 5) and `code-gate-reviewer` F1 (the R2-S6 legend assertion). Verify: Vitest for the visible count of web-client/R2-S9, the targeted Playwright specs, and retaken shots of design.md "UI design" for the gap, the icon and the id breaks.

## Workflow follow-up

- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
