# Tasks: ui-forms-i18n-cleanup

Frontend only: no "Failing tests" section; each group lands its tests, one per scenario, with the
scenario ID at the start of the title. Paths are under `frontend/`. Existing tests are changed only
as named here, and no assertion is weakened; a changed test keeps its checks, with the new text or
order. Targeted Playwright runs use `--project desktop-chromium` (with `--grep-invert zshots` while a
temporary zshots spec exists) against this worktree's compose stack (ports from the root `.env`,
which nobody reads).

## 1. Empty fields and wording (items 1, 2, issue comment)

- [x] 1.1 Add `src/userRules.ts` and use it in `AdminTeachersPage`, `ProfileForm`, `PasswordForm` and
  `AddStudentDialog` (all empty fields at once, no request, D5). Add `clearError` to
  `pages/useSubmit.ts` and call it in Add student before the check (D18). Verify: a unit test in
  `src/pages/StudentsPage.test.tsx` for the empty Add student submit (all three marked, focus on
  name, no request; after a failed create whose banner is shown, an empty submit removes the
  banner); the existing Add teacher, Profile and password tests stay green.
- [x] 1.2 `ui/Form.tsx` always sets `noValidate`; remove the prop and every call-site attribute.
  Verify: `npm run build` (type check) passes and `grep -rn noValidate src` shows only `ui/Form.tsx`,
  `ui/EditorPane.tsx` (its own `<form>`) and tests.
- [x] 1.3 Login empty check. Tests in `src/App.test.tsx` for web-auth/R1-S7 and R1-S8 (R1-S7 also
  asserts `ru`, and has the run with a password of spaces only, which sends one request). Verify: they
  pass, with web-client/R29-S7 in the same file.
- [x] 1.4 Set password empty check before the password rules, with the repeat field's key, error and
  `clear`. Tests in `src/pages/SetPasswordPage.test.tsx` for web-auth/R5-S13 and R5-S14; rewrite
  `[web-profile/R6-S4]` in `src/pages/ProfilePage.test.tsx` to the new scenario (it asserted native
  validation). Verify: both files and `src/pages/PasswordHints.test.tsx` pass.
- [x] 1.5 Join empty check, the same way, with `clearError` before it (D18). Tests in
  `src/pages/JoinPage.test.tsx` for web-auth/R7-S18 (with the banner gone after a 429, and the run
  with a name of spaces and passwords of eight spaces) and R7-S19. web-client/R14 has no new scenario:
  its focus sentence is proven by R5-S14, R7-S18 and the existing web-profile/R6-S5 test. Verify: the
  file passes.
- [x] 1.6 Reword `fieldErrors.REQUIRED`, `INVALID_FORMAT`, `INVALID_TYPE` and `languages.required` in
  `src/i18n/en.json` (design "Copy"). Update the quoted text in `src/ui/useFieldErrors.test.tsx`,
  `src/items/gapFill/ControlledView.test.tsx`, `src/pages/StudentLessonPage.test.tsx`,
  `e2e/items.spec.ts` (both mocked messages) and `e2e/studentLesson.spec.ts`. Verify: the three
  Vitest files pass, the i18n tests pass, and
  `grep -rnE 'Please (fill|choose a native)|not valid\. Please' src e2e` finds nothing (the
  other "Please" banners are out of scope).
- [x] 1.7 Targeted Playwright of `e2e/auth.spec.ts`, `e2e/join.spec.ts`, `e2e/joinFrame.spec.ts`,
  `e2e/items.spec.ts` and `e2e/studentLesson.spec.ts`. Verify: they pass.

## 2. Native-language order (item 7)

- [x] 2.1 Sort a copy of the codes by the shown name in `ui/LanguageSelect.tsx` (D6). Tests: `en`,
  `ru` and switch cases in `src/ui/LanguageSelect.test.tsx`; `[web-profile/R2-S16]` in
  `src/pages/ProfilePage.test.tsx`; `[web-auth/R7-S20]` in `src/pages/JoinPage.test.tsx`. Verify:
  they pass.
- [x] 2.2 Update the option order asserted by the existing tests in `src/ui/LanguageSelect.test.tsx`,
  `src/pages/StudentsPage.test.tsx`, `src/pages/AdminTeachersPage.test.tsx` and
  `src/pages/ProfilePage.test.tsx` (R2-S9, R2-S13); the Add teacher and Add student assertions check
  the sorted order. `e2e/joinFrame.spec.ts` picks an option by index and stays valid. Verify: the
  four files and `e2e/joinFrame.spec.ts` pass.
- [x] 2.3 The rest of the `web-admin-teachers` R2 delta, tests only, in
  `src/pages/AdminTeachersPage.test.tsx`: a `ru` run in the R2-S9 test (with 2.2); a new
  `[web-admin-teachers/R2-S25]` test; a second run in R2-S20 (short in code points, over 200 UTF-16
  units, and no badge) and in R2-S22 (the repeated lookup answers without the created id); add the
  no-error assertion to R2-S21 and the "no option but the browser's zones and UTC" one to R2-S2 where
  missing. Already held: each reload repeating the lookup, "Try again" included, by the R2-S8 and
  `[web-admin-teachers/R3-S5]` tests. No product change. Verify: the file passes.

## 3. `errorMessage` helper (item 6)

- [x] 3.1 Add `errorMessage(failure, t)` to `src/api/client.ts` and use it in the 14 places of the
  design, leaving `LessonPage` and `pages/saveErrors.ts`. Verify: a unit test in
  `src/api/client.test.ts` (an `ApiError` and another value), `npm run lint` passes, the hook
  dependency lists keep `t`, and the existing page tests pass with no change.

## 4. `sessionCheck` option (item 4)

- [x] 4.1 Add the option, pass `false` at the six call sites, delete the path sets (design table).
  Reword the exempt-path tests of `src/api/client.test.ts` to "with `sessionCheck: false` the handler
  is not called; without it, it is, on any path". Verify: the file passes; no other assertion in it
  changes.
- [x] 4.2 Add the caller test (mount `AuthProvider`, spy as the session-end handler, answer 401 to
  login, Log out, set password, startup `retry()`, the check after a 403, the `me` after a join and
  reachability on `online`; the spy is never called) and the source-count test (non-test files of
  `src` through `import.meta.glob(..., ?raw)`: `AuthProvider.tsx` 5, `useReachability.ts` 1, no other
  file). Verify: both pass, and each fails when one `sessionCheck: false` is removed or added.
  `src/auth/AuthProvider.test.tsx` and `src/auth/sessionEnded.test.tsx` stay green unchanged.

## 5. `AuthGate` (item 5)

- [x] 5.1 Add `AuthGate` to `src/auth/guards.tsx` and use it in the four guards; `App.tsx` is not
  changed. Verify: the existing web-auth R2 tests and `e2e/auth.spec.ts` pass with no change.

## 6. Login 429 (item 3)

- [x] 6.1 Test `[web-auth/R1-S9]` in `src/App.test.tsx`: mock with a `Retry-After` header, assert the
  exact banner text in `en` and `ru`. No product change. Verify: it passes.

## 7. Integration

- [x] 7.1 `npm run lint`, `npm run build`, `npx vitest run` and `scripts/check-scenario-coverage.sh`
  pass. Scenarios of the quote-only blocks keep their existing tests.
- [ ] 7.2 After the last slice the `test-runner` role runs the full Playwright suite on all 3
  projects (desktop-chromium, phone-chrome, phone-safari). Verify: it passes.
- [ ] 7.3 After the last slice take the final shots of the design's shot list (1280x800, `en`).
  Verify: the five shots exist.
- [ ] 7.4 Record the design's live-check items in the PR live-check block (done or not done). Verify:
  the block lists every item.

## Workflow follow-up

- Code review gate.
- A fresh reviewer checks the test diff of `src/api/client.test.ts` (D13).
- Archive the change in the same PR; copy the MODIFIED blocks again from `main` if it moved.
- Mark the PR ready for the final code owner review.
