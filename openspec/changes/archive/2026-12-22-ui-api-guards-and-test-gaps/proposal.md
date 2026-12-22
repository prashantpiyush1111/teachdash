# Proposal

## Why

The admin teacher page casts each student of the answer without a check, so a missing field renders as "undefined" (issue #570). Several behaviours that the specs require have no test, or a test that would still pass if they broke.

## Clarifications

All answers below are decided by the main agent on the engineer's delegation (unattended run); each is easy to undo.

1. Which path? A frontend-only change: one pass, spec gate and code gate, no "Failing tests" section and no test review. Not `skip_specs`, because it touches `frontend/src`. Decided by the main agent on the engineer's delegation.
2. What changes in the specs? One MODIFIED requirement, `web-admin-teachers` R7, where only R7-S4 changes: a list with a malformed student is also a load error. No added requirement or scenario ID. Decided by the main agent on the engineer's delegation.
3. Which students are malformed? No usable id, or a `name`, `email` or `timeZone` that is not a string. `active` stays lenient (not rendered, R7-S4), `nativeLanguage` stays optional (R7-S2). Decided by the main agent on the engineer's delegation.
4. What about the other items? Tests of existing behaviour under their existing scenario tags; pure api and hook tests have no tag. Decided by the main agent on the engineer's delegation.
5. Which items are already done on main? In `fieldErrors.spec.ts`: the scoped "no form-level message" checks (R17-S6, S7), the R17-S7 header assertion and the R17-S2 split. No edit. The two hook timing tests are still added. Decided by the main agent on the engineer's delegation.
6. Do the lesson dialogs' inertness checks change a spec? No: a shared `expectInert` helper in the existing R8-S3 test. Decided by the main agent on the engineer's delegation.
7. How does R2-S1 check for English? No Latin letters in the text and `aria-label`s of each dialog state and of `main` (with the loaded table, after each status, and in the empty and load-error states). Decided by the main agent on the engineer's delegation.
8. How far do the CSRF and R11-S1 and R5-S5 items go? CSRF: only `auth.spec.ts`. R11-S1: spy on the real entry's `View` and check the prop keys. R5-S5: link state in `initialEntries`. Decided by the main agent on the engineer's delegation.
9. What about #565 (PR #864)? No new status or alert assertion depends on whether an empty `role="status"` element exists, and new tests are placed away from the lines of #864 and #851. A real defect found by a new test is fixed here if small and inside the item; anything else is reported. Decided by the main agent on the engineer's delegation.
10. UI design? None, no screenshots and no live-check items. Decided by the main agent on the engineer's delegation.
11. May existing tests change? Yes, each is named in design.md and no assertion gets weaker. Decided by the main agent on the engineer's delegation.

## Research

Two angles (agreed by the main agent on the engineer's delegation).

- `frontend-researcher`, the Vitest items: all open; the only production gap is `toTeacherStudent`; no rendered UI change.
- `researcher`, the Playwright items: inertness, the English check, CSRF and the R2-S2 walk are open; the `fieldErrors.spec.ts` points are closed on main, two hook timing cases are missing.

## What Changes

- A teacher's student list with a malformed student is a load error on the teacher page.
- New and stronger Vitest and Playwright tests for the items of issue #570 and its comments.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-admin-teachers`: R7 (R7-S4 covers a malformed student).

## Out of scope

- Changes to behaviour other than the student guard, unless a new test shows a defect (Clarification 9).
- CSRF token code in other e2e files.
- The scope of #565 (PR #864) and PR #851.

## Impact

`frontend/src/api/adminTeachers.ts`, Vitest tests under `frontend/src`, Playwright tests and helpers under `frontend/e2e`. No backend, API, copy, migration or dependency change.
