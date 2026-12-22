# Tasks: ui-auth-session

Frontend only: no "Failing tests" section; each group lands its tests, one per scenario, with the
scenario ID at the start of the title. Paths are under `frontend/`. Existing tests are changed only
as named here, and no assertion is weakened. Targeted Playwright runs use `--project
desktop-chromium` (with `--grep-invert zshots` while a temporary zshots spec exists) against the
stack of compose project `teachdash-c` (web port 28081, backend port 28080, set in the root `.env`,
which nobody reads; never ports 8080 or 8081).

## 1. Replaced sessions (items 1, 2)

- [x] 1.1 Add the session epoch to `src/api/client.ts` and bump it in `src/auth/AuthProvider.tsx` on
  login, set-password, visitor join and logout; guard `updateProfile`. Vitest for web-auth/R6-S5
  (the late 401, all bump cases; the ignored request
  still rejects with its 401), R6-S8 and R6-S9; the 401-exempt sets are unchanged (diff review).
  Keep a sign-in counter for Log out and ignore a late Log out answer after a newer sign-in; Vitest
  for web-auth/R6-S11.
- [x] 1.2 Pass the path at request start to the session-end handler. Vitest for web-auth/R6-S6.
  `src/api/client.test.ts`: the handler tests change because the handler gains an argument.
- [x] 1.3 Write the handler's ref in the same call as `setState`. No scenario can express it: prove
  it with a Vitest case in `src/auth/AuthProvider.test.tsx` where a 401 of the new session arrives
  right after `login` resolves and still ends the session; `AuthProvider.test.tsx` and
  `sessionEnded.test.tsx` stay green.

## 2. Startup request and set-password (items 3, 4, comment 1)

- [x] 2.1 Add the 10 s current-user helper and use it at startup; ignore an answer of a moved
  epoch. Vitest with fake timers for web-auth/R2-S8. The late startup answer has no visible path:
  prove it with a Vitest case in `src/auth/AuthProvider.test.tsx` where `setPassword`, and in a
  second run `login`, resolves through the auth context while the startup `me` is held, which then
  answers 401, a network error or an admin, and the new user stays.
- [x] 2.2 Make `SetPasswordPage` wait (loading, error with retry, focus). Vitest for web-auth/R5-S11
  and R5-S12.
- [x] 2.3 Tighten `src/ruPages.test.tsx` R15-S3 (set-password): it waits only for the h1, which now
  also heads the loading screen, so it must wait for the password field before "no English". Check
  that the set-password rows of `languageSwitch.test.tsx` and `frame.test.tsx` need no field, and
  make those that do wait for it. In `e2e/skeleton.spec.ts` `expectFitsPhoneScreen` for
  `/set-password#token=abc` waits for any heading: make that row wait for the password field, so it
  measures the form. Playwright: `e2e/auth.spec.ts` set-password tests pass, including
  web-client/R36-S10, with no change to their assertions.

## 3. No duplicate current-user request on /login (item 5)

- [x] 3.1 Remove the on-load check from `src/api/useReachability.ts`. Vitest for web-client/R12-S5
  and the new trigger of R12-S2 and R12-S4.
- [x] 3.2 Give the tests that relied on the on-load check an `online` (or visibility) trigger, with
  the same assertions: `src/pages/pages.test.tsx` (R12-S2, R12-S4 and the hook tests),
  `src/ruPages.test.tsx` (the login messages), `e2e/skeleton.spec.ts` (R12-S1, and R12-S3, which waits for two
  `me` requests), `e2e/publicFrame.spec.ts` (both R43-S6 runs) and `e2e/russianFit.spec.ts`
  ("first `me` 401, second aborts" no longer produces the warning). The "no warning" checks would
  pass with no request sent: give web-client/R12-S1 and the negative test of `pages.test.tsx` (no
  request after unmount, and its reachable check before it) an `online` or visibility trigger.
  Targeted Playwright of the three specs passes.

## 4. 403 after a role switch (item 6)

- [x] 4.1 Add the 403 handler to the client and the shared check to `AuthProvider` (epoch bump on
  a role switch). Vitest for web-auth/R2-S11, R6-S7, R6-S10 and R6-S12 (a role switch does not
  make a Log out answer stale).
- [x] 4.2 Skip the list reload on 403 `FORBIDDEN` in the link request of `AdminTeachersPage` and
  `StudentsPage` only; moves, Deactivate and Reactivate reload as today. Focus the submit button of
  the "Add teacher" dialog after a 403 `FORBIDDEN`. Vitest for web-auth/R2-S10, R2-S12 and
  web-admin-teachers/R5-S7, with a case per site (the two link requests, the lesson move of
  `CoursePage`, the part and item moves of `LessonPage`), each asserting one alert, focus on the
  pressed control and the reload or its absence.
- [x] 4.3 Focus the h1 after a role switch in `AppFrame`, and the title on `/join`. Vitest or
  Playwright for web-auth/R2-S9, R2-S13, R2-S14; Playwright with two tabs for
  web-admin-teachers/R5-S6. `CoursePage.test.tsx`, `ItemDialogs.test.tsx` and
  `PartDialogs.test.tsx` answer 403 `FORBIDDEN`: adding a `me` answer to their mocks is not
  needed: the app mocks of the first two already answer `me` with the teacher, and
  `ItemDialogs.test.tsx` renders the dialog without `AuthProvider`, so no `me` is sent. `AdminTeachersPage.test.tsx` R5-S5 (`CSRF_INVALID`) stays unchanged.

## 5. Log out busy state and banner (items 7, 8, comment 2)

- [x] 5.1 Add `header.loggingOut` to `en.json` and `ru.json`, and to `BUSY_KEYS` in
  `src/i18n/busyLabels.test.ts` (its title's count changes with it). Parity and copy-rule tests pass.
- [x] 5.2 Busy state and double-press guard (`AppFrame`, `Rail`, `Menu`). Vitest or Playwright for
  web-client/R36-S30 at both widths.
- [x] 5.3 Store the failure without the click-time view and language, clear it on a pathname or
  layout change or a new attempt, add `FrameBanner` to lesson preview and student results. Tests at
  both widths for web-client/R36-S31, R36-S32 (including the lesson rename replace), R36-S33, and
  extend the R36-S11 test in `frame.test.tsx` to the two new pages; R36-S16 and R20-S7 stay
  unchanged. R29-S1 to S7 stay green.

## 6. Integration

- [x] 6.1 `npm run lint`, `npx vitest run` and `scripts/check-scenario-coverage.sh` pass.
- [x] 6.2 After the last slice the `test-runner` role runs the full Playwright suite on all 3
  projects (desktop-chromium, phone-chrome, phone-safari); it passes, except for one flaky test that fails as often on
  `main` (`partsPhone.spec.ts` web-content-structure/R12-S9, about 1 run in 10, noted on #817).
- [x] 6.3 After the last slice take the final shots of the design's shot list (1280x800, en).

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
