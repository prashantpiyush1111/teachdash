# Tasks: ui-join-page-fixes

A frontend-only change: no "Failing tests" section and no test review task. Tests are written with the code; each test title starts with its scenario ID in brackets. Design: design.md (decision numbers below). Slice runs use targeted Playwright on `desktop-chromium` (with `--grep-invert zshots` while the temporary zshots spec exists); the focus and link-change tests of 1.6 run on all three projects.

Process rules for every Playwright or stack run: work only in this clone; never `pkill` or `killall`, stop only your own processes by id; do not touch the `teachdash` and `teachdash-c` clones, their containers or `immich_*`.

## 1. The join page

- [x] 1.1 Before the first code change, take the before crops of the shot list per `.agents/zshots.md`: the `/join` form while sending, the join-link panel with a retry pending, the issued link on `/admin` after a failed Copy.
- [x] 1.2 `pages/JoinPage.tsx`: outer view with the token and the three-state hold, keyed inner view, title focus, also on the startup error after a join that worked (decision 1). Tests in `pages/JoinPage.test.tsx`: `[web-auth/R7-S21]`, `[web-auth/R7-S22]`, `[web-auth/R7-S23]`, `[web-auth/R7-S24]`, `[web-auth/R7-S25]`, `[web-auth/R8-S8]` (including the retry that finds no session, as in `[web-auth/R7-S24]`). Extend `[web-auth/R7-S16]` (focus on the title) and `[web-auth/R8-S1]` (the run with a failed session load).
- [x] 1.3 `EMAIL_TAKEN` goes on typing (decision 2). Extend `[web-auth/R7-S9]`.
- [x] 1.4 Focus restore and disabled fields, and the `<Form>` around the signed-in button (decision 3). Extend `[web-auth/R7-S12]` (network run; focus after a click, after Enter, and when the person moved focus), `[web-auth/R7-S13]` (disabled and enabled again) and `[web-auth/R8-S5]`; blur the control while the request is held (decision 6).
- [x] 1.5 web-auth R7-S5 is a wording change: check that the existing tests of `[web-auth/R7-S5]` and `e2e/joinFrame.spec.ts` assert the full width below `64rem` only, and record the result in the slice report.
- [x] 1.6 `e2e/join.spec.ts` (or a neighbour): `[web-auth/R7-S12]` and `[web-auth/R8-S5]` focus after a stubbed failure, and `[web-auth/R7-S21]` a same-document link change, with focus on the title and no request URL holding the new token; run on `desktop-chromium`, `phone-chrome` and `phone-safari`.
- [x] 1.7 Commit.

## 2. The join-link panel and the issued-link box

- [x] 2.1 `pages/JoinLinkPanel.tsx`: the pending retry (decision 4). Change the existing `[web-teacher-students/R4-S10]` load test in `pages/StudentsJoinLink.test.tsx`: hold the retry, the alert and the same button stay, `aria-disabled`, focused, no "Loading…", a second press sends nothing; after a new failure the same element keeps focus.
- [x] 2.2 `ui/IssuedLink.tsx`: the pending copy moves with `focusMemoryRef` (decision 5). Tests in `ui/IssuedLink.test.tsx`: `[web-admin-teachers/R3-S14]` (success and failure; focus inside and outside the box; a repeated press in its 100 ms wait; a second move before the write settles; in the moved box, "Close", another link and a newer press while the write is pending; one run under `StrictMode`).
- [x] 2.3 The new copy-by-hand text in `i18n/en.json` and `i18n/ru.json` (design.md "Copy"); `[web-admin-teachers/R3-S14]` checks it in `en` and `ru`.
- [x] 2.4 The mutant runs (decision 6): `[web-admin-teachers/R3-S13]` moves the box after a successful "Copy" (fails with `result !== undefined`); a `[web-admin-teachers/R3-S11]` run that fails without `repeatWaiting.current = false` in the drop effect. Then break each new and each untested branch of `ui/IssuedLink.tsx` by mutation, also these two, the focus-inside check before selecting, `index >= 0`, following only once when the memory effect re-runs and the same-link match; run `ui/IssuedLink.test.tsx` for each, add a run where none fails, restore the code and record each mutation and its result in the implementer's report.
- [x] 2.5 Commit.

## 3. Checks

- [x] 3.1 `npm --prefix frontend run lint`, the unit tests, the build and `scripts/check-scenario-coverage.sh` pass.
- [x] 3.2 The test-runner runs the full local Playwright suite on all 3 projects.
- [x] 3.3 Take the final shots of design.md "Shot list" per `.agents/zshots.md` into `frontend/screenshots/ui-join-page-fixes/`, keeping `before/`.
- [x] 3.4 Publish the "Live check" block (`scripts/flow/pr-block live-check <file>`) with the items of design.md "Live-check items". The checks are a person's.
- [x] 3.5 Publish the "Decisions to check" block (`scripts/flow/pr-block decisions <file>`) with the text below.

### Decisions to check block

- **Engineer must look.** `design-code.md`, "Components/Data table", is out of date about `Panel`; no agent edits `.agents/design/`. The exact new sentence is in the proposal, "Out of scope".
- Typed values are dropped when a new link arrives; a running join holds the new link; a failed join releases it (D2, D3).
- After a join that worked a new link stays held, until a retried session load finds no session (C3).
- `main` with #889 and #880 was merged in; #889 brought the "every form" sentence of `design-code.md`, and the join page ends its focus request through the `onEnd` it added (C6, C7).
- The join form's fields are disabled while the join runs; this goes beyond the issue's text (D7).
- A second identical failure of the panel's "Try again" is not announced again, as on the other pages (D8).
- After a failed retry the panel focuses "Try again" only when focus has not moved elsewhere (C8).
- The copy-by-hand text no longer says that the link is selected (D9).
- A changed existing test: web-teacher-students R4-S10 asserts that the same "Try again" stays, not a new one.
- #563 can close at the merge; the pointers of "Out of scope" are recorded: the `Panel` sentence and the notes cap (https://github.com/teachdash-org/teachdash/issues/816#issuecomment-7983768285), the 7px step and web-client R31-S11 (https://github.com/teachdash-org/teachdash/issues/899), a second link on `/set-password` (https://github.com/teachdash-org/teachdash/issues/158#issuecomment-7983769789), focus after a retry that loads (https://github.com/teachdash-org/teachdash/issues/900).

## Workflow follow-up

- [x] Code review gate (the reviewer checks the existing-test diff of 2.1).
- [x] Archive in the same PR.
- [x] Mark the PR ready for the final code owner review.
