# Tasks: ui-auth-session

Frontend only: no "Failing tests" section; each group lands its tests, one per scenario, with the
scenario ID at the start of the title. Paths are under `frontend/`. Existing tests are changed only
as named here, and no assertion is weakened. Targeted Playwright runs use `--project
desktop-chromium` (with `--grep-invert zshots` while a temporary zshots spec exists) against the
stack of compose project `teachdash-c` (web port 28081, backend port 28080, set in the root `.env`,
which nobody reads; never ports 8080 or 8081).

## 1. Replaced sessions (items 1, 2)

- [ ] 1.1 Add the session epoch to `src/api/client.ts` and bump it in `src/auth/AuthProvider.tsx` on
  login, set-password, visitor join and logout; guard `updateProfile`. Vitest for web-auth/R6-S5
  (the late 401, all bump cases; the ignored request
  still rejects with its 401) and R6-S8; the 401-exempt sets are unchanged (diff review).
- [ ] 1.2 Pass the path at request start to the session-end handler. Vitest for web-auth/R6-S6.
  `src/api/client.test.ts`: the handler tests change because the handler gains an argument.
- [ ] 1.3 Write the handler's ref in the same call as `setState`. No scenario can express it: prove
  it with a Vitest case in `src/auth/AuthProvider.test.tsx` where a 401 of the new session arrives
  right after `login` resolves and still ends the session; `AuthProvider.test.tsx` and
  `sessionEnded.test.tsx` stay green.

## 2. Startup request and set-password (items 3, 4, comment 1)

- [ ] 2.1 Add the 10 s current-user helper and use it at startup; ignore an answer of a moved
  epoch. Vitest with fake timers for web-auth/R2-S8 and R5-S13.
- [ ] 2.2 Make `SetPasswordPage` wait (loading, error with retry, focus). Vitest for web-auth/R5-S11
  and R5-S12.
- [ ] 2.3 Tighten `src/ruPages.test.tsx` R15-S3 (set-password): it waits only for the h1, which now
  also heads the loading screen, so it must wait for the password field before "no English". Check
  that the set-password rows of `languageSwitch.test.tsx` and `frame.test.tsx` need no field, and
  make those that do wait for it. Playwright: `e2e/auth.spec.ts` set-password tests pass, including
  web-client/R36-S10, with no change to their assertions.

## 3. No duplicate current-user request on /login (item 5)

- [ ] 3.1 Remove the on-load check from `src/api/useReachability.ts`. Vitest for web-client/R12-S5
  and the new trigger of R12-S2 and R12-S4.
- [ ] 3.2 Give the tests that relied on the on-load check an `online` (or visibility) trigger, with
  the same assertions: `src/pages/pages.test.tsx` (R12-S2, R12-S4 and the hook tests),
  `src/ruPages.test.tsx` (the login messages), `e2e/skeleton.spec.ts` (R12-S3, which waits for two
  `me` requests), `e2e/publicFrame.spec.ts` (both R43-S6 runs) and `e2e/russianFit.spec.ts`
  ("first `me` 401, second aborts" no longer produces the warning). Targeted Playwright of the
  three specs passes.

## 4. 403 after a role switch (item 6)

- [ ] 4.1 Add the 403 handler to the client and the shared check to `AuthProvider` (epoch bump on
  a role switch). Vitest for web-auth/R2-S11 and R6-S7.
- [ ] 4.2 Skip the list reload on 403 `FORBIDDEN` in the row actions of `AdminTeachersPage` and
  `StudentsPage`, the lesson move of `CoursePage` and the part and item moves of `LessonPage`, with a
  Vitest case per site. Vitest for web-auth/R2-S10, R2-S12, web-admin-teachers/R5-S7.
- [ ] 4.3 Focus the h1 after a role switch in `AppFrame`, and the title on `/join`. Vitest or
  Playwright for web-auth/R2-S9, R2-S13, R2-S14; Playwright with two tabs for
  web-admin-teachers/R5-S6. `CoursePage.test.tsx`, `ItemDialogs.test.tsx` and
  `PartDialogs.test.tsx` answer 403 `FORBIDDEN` inside the app and now get a `me` call: add that
  answer to their mocks. `AdminTeachersPage.test.tsx` R5-S5 (`CSRF_INVALID`) stays unchanged.

## 5. Log out busy state and banner (items 7, 8, comment 2)

- [ ] 5.1 Add `header.loggingOut` to `en.json` and `ru.json`, and to `BUSY_KEYS` in
  `src/i18n/busyLabels.test.ts` (its title's count changes with it). Parity and copy-rule tests pass.
- [ ] 5.2 Busy state and double-press guard (`AppFrame`, `Rail`, `Menu`). Vitest or Playwright for
  web-client/R36-S30 at both widths.
- [ ] 5.3 Store the failure without the click-time view and language, clear it on a pathname or
  layout change or a new attempt, add `FrameBanner` to lesson preview and student results. Tests at
  both widths for web-client/R36-S31, R36-S32 (including the lesson rename replace), R36-S33, and
  extend the R36-S11 test in `frame.test.tsx` to the two new pages; R36-S16 and R20-S7 stay
  unchanged. R29-S1 to S7 stay green.

## 6. Integration

- [ ] 6.1 `npm run lint`, `npx vitest run` and `scripts/check-scenario-coverage.sh` pass.
- [ ] 6.2 After the last slice the `test-runner` role runs the full Playwright suite on all 3
  projects (desktop-chromium, phone-chrome, phone-safari); it passes.
- [ ] 6.3 After the last slice take the final shots of the design's shot list (1280x800, en).

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
