# Tasks

Frontend-only change: no "Failing tests" section and no test review task. Three slices for the frontend-implementer. Each lands its own tests, with "[<scenario ID>]" at the start of the title. Targeted Playwright runs are on `desktop-chromium` with `--grep-invert zshots`; a task that names WebKit behaviour also runs its own test on `phone-safari`. No assertion is removed without a stronger or equal one in its place.

## 1. Forms

- [x] 1.1 Before any production change, take the "before" crops of design.md "Shot list" (shots 1-3, 6 and 9) into `frontend/screenshots/ui-focus-after-request/` by `.agents/zshots.md`. Done when the PNGs exist.
- [x] 1.2 Add the optional `onEnd` to `useSubmit.run` and wire `rememberFocus`/`endRequest` into login, set-password, "Add teacher", "Create course", "Rename course" and `TitleDialog` (design.md "Form focus restore"); in "Add teacher" use `useRefocusAfterError` plus the 403 effect. In `ui/useFieldErrors.ts` treat focus on the form's enclosing `<dialog>` as "not moved" (D19), with a unit test `[web-client/R29-S9]` in `ui/useFieldErrors.test.tsx`: focus on the dialog is restored to the target, focus on another control is kept. Done when it, the existing unit tests of these forms and web-auth/R2-S12 pass.
- [x] 1.3 Disable the fields of login, set-password and "Add teacher" while pending. Unit tests assert it for web-client/R29-S9 and web-admin-teachers/R2-S5. Done when they pass.
- [x] 1.4 Change `App.test.tsx` `[web-client/R29-S7]`: replace "focus stays on the password field" (jsdom keeps focus on a disabled input, so it proves nothing) with "both fields are disabled while held and no other control has focus"; keep the announcement and field-error assertions. Done when it passes.
- [x] 1.5 Change `e2e/adminDialogs.spec.ts` `[web-client/R32-S3]`, create run: replace `input.focus()` and `toBeFocused()` on the email field (a disabled field takes no focus) with: the fields are disabled, the dialog stays the open modal, also after the scripted close, and focus is on no control outside it; after the failed request focus is on "Create teacher". The deactivate run is unchanged. Add the R32-S5 and R2-S6 focus target to their tests. Done when they pass.
- [x] 1.6 Add one e2e test `[web-client/R29-S9]` per form component (login, set-password, "Add teacher", "Create course", "Rename course", `TitleDialog`) with a held request then a 500 (`e2e/hold.ts`), by click and by Enter; the login test also moves focus to the interface language select while held and finds it still there; each dialog test also clicks blank dialog space while held, in one run, and still finds focus restored. No `test.skip` for `phone-safari`. Done when each passes on `desktop-chromium` and `phone-safari`.
- [x] 1.7 Replace the sentence in `.agents/design/design-code.md` with the text of design.md "`design-code.md`". Done when `git diff` shows that one sentence only in `.agents/design/`.
- [x] 1.8 Run lint, the format check, the unit tests, the build and `scripts/check-scenario-coverage.sh --strict`. Done when all pass.

## 2. Retries

- [x] 2.1 `Button` gets `onMouseDown`; `ErrorWithRetry` prevents it while busy and focuses the button on click (web-student-teachers/R1-S4). Test on `phone-safari` only (`test.skip` for other engines): start the retry by Enter, then `click({ force: true })`, and expect the button focused; a unit test covers the click focus. Done when both pass and the e2e test fails without the fix.
- [x] 2.2 Pending retry on the course, courses, students and admin teacher lists (design.md "Pending retry on lists"). Tests for web-content-structure/R1-S4, R5-S5, R7-S11, web-teacher-students/R1-S4, R1-S5, web-admin-teachers/R1-S3, R6-S23: alert and same button while held and after a repeated failure, the named target after success, and in at least one test per page a moved focus kept. For D20, in `StudentsPage.test.tsx` `[web-teacher-students/R1-S5]`: add a student while a retry is held, fail the new load, and expect a "Try again" without `aria-disabled` that sends a request; in `[web-content-structure/R5-S5]`: fail the reload after a lesson move or delete, create or rename a lesson while its retry is held, and expect the alert and the same button without `aria-disabled`, and that a press sends the requests. For D21, in `[web-admin-teachers/R6-S23]`: a search typed while the alert is shown removes it at once. In `AdminTeachersPage.test.tsx` `[web-admin-teachers/R6-S23]` replace `not.toBe(first)` with: the same button, focused, `aria-disabled` while held. Done when they pass.
- [x] 2.3 Language retry (design.md "Language retry"). Extend the `[web-admin-teachers/R2-S13]` test with pending, repeated failure, focus on the select and a moved focus; add a case for the shared load of the course dialogs (instruction language select). Add the same pending, repeated-failure and focus assertions, in `[web-admin-teachers/R2-S13]`-titled tests, for "Add student" (`StudentsPage.test.tsx`), the profile form (`ProfilePage.test.tsx`) and the join page (`JoinPage.test.tsx`). The existing tests of web-teacher-students/R2-S4, web-content-structure/R2-S10, web-profile/R2-S13 and web-auth/R7-S17 stay green. Done when they pass.
- [x] 2.4 Startup retry (design.md "Startup retry"). Tests for web-auth/R2-S7: held retry keeps the banner and the secondary button; repeated failure; success from `/teacher`, from `/` and from `/login` focuses the h1; a moved focus is kept; a retry answered 401 from `/login`, `/` and `/teacher` opens the login page with focus on its h1. The tests of web-auth/R2-S8, R5-S12, R7-S15 and web-client/R31-S4 stay green. Done when they pass.
- [x] 2.5 For the sentences moved out of web-admin-teachers R1 and web-content-structure R1 into scenarios (web-admin-teachers/R1-S1, S5, S10, S13; web-content-structure/R1-S4, S6), add an assertion to that scenario's test where none exists, including that each status icon is decorative (web-admin-teachers/R1-S1). Done when each sentence has an assertion.
- [x] 2.6 Run lint, the format check, the unit tests, the build, `scripts/check-scenario-coverage.sh --strict` and the targeted Playwright specs of the touched pages. Done when all pass.

## 3. Browser proof of move, delete and the phone retry

- [x] 3.1 `e2e/lessons.spec.ts` `[web-content-structure/R7-S3]`, mocked lesson list, all three projects: moves at both edges, a second press during a held move sends one `PATCH`, a failed list request keeps focus, "Try again" held then answered focuses "Add lesson"; repeated in `ru` at 360 and 1024. Done when it passes on `desktop-chromium`.
- [x] 3.2 `e2e/lessons.spec.ts` `[web-content-structure/R7-S8]`: delete a middle, the last and the only lesson and check focus. Done when it passes on `desktop-chromium`.
- [x] 3.3 `e2e/itemsPhone.spec.ts` `[web-content-items/R8-S18]`: 409, the list fails, `click()` (not a tap) on "Try again", the list answers, "Save again" is focused; do not assert focus on "Try again" after the click. Share or copy the `openConflicting` mocks of `items.spec.ts`. Done when it passes on `phone-safari`.
- [x] 3.4 Item 4 of the issue (focus on Reactivate after deactivate): no code; proven by the existing `[web-client/R32-S4]` test in `e2e/adminDialogs.spec.ts`. Done when that test passes.

## 4. Full suite, shots and live check

- [x] 4.1 Run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` (test-runner). Done when it passes, with the numbers of the run recorded. Run on head 9d7d4068, all 3 projects: 3074 passed, 0 failed, 670 skipped.
- [x] 4.2 Take the after shots of design.md "Shot list" by `.agents/zshots.md` and carry out its live-check items. Done when every PNG of the list exists and each item's result is recorded. Shots 1-9 taken; live-check items run by a script in Playwright Chromium and WebKit, the parts that need real Safari or a real phone are left for a person (PR "Live check").

## Workflow follow-up

- Run the PR-level reviews (code gate, visual).
- The follow-up comments for the deferred list of proposal.md are posted (#563, #612, #340, #816); check that they still match it.
- Archive the change in the same PR, sync the deltas and verify scenario coverage.
- Mark the PR ready for the final code owner review.
