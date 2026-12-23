# Tasks: ui-issued-link-fixes

A frontend-only change: no "Failing tests" section and no test review task. Tests are written with the code; each test title starts with its scenario ID in brackets. Design: design.md (decision numbers below). Slice runs use targeted Playwright on `desktop-chromium` (with `--grep-invert zshots` while the temporary zshots spec exists), except 1.5.

Process rules for every Playwright or stack run: wait for a free Playwright queue (another run is never interrupted); this clone's web port is 18081 (`TEACHDASH_WEB_PORT=18081`); never `pkill` or `killall`; do not touch the `teachdash` and `teachdash-c` clones, their containers or `immich_*`.

## 1. The issued-link box

- [x] 1.1 Before the first code change, take the crop `before/students-join-link-field-en` per `.agents/zshots.md`.
- [x] 1.2 `ui/IssuedLink.tsx`: the field starts at the beginning on mount and on focus restore, and after a failed copy the whole link is selected with its start visible (decision 2). Tests in `ui/IssuedLink.test.tsx`: `[web-admin-teachers/R3-S12]` (with `field.select` a no-op; selection `0..length`) and `[web-admin-teachers/R3-S13]` (restore through `focusMemoryRef`). Both check that `scrollLeft` is set to 0 with a spy on its setter, not by reading the value (decision 5).
- [x] 1.3 `ui/IssuedLink.tsx`: `CopyStatus` carries its link and the pending-press cleanup becomes a layout effect (decision 3). Regression test `[web-admin-teachers/R3-S11]` in `ui/IssuedLink.test.tsx`: an owner harness holds `writeText`, swaps the link and settles the write, for resolve and for reject. With `key={link}` (a new box, as the owners mount it), in one `act` and after the swap: no status, no selected text, no focus moved into the new field. On one reused element: no status and no selected text only. It must fail on the old code.
- [x] 1.4 The existing tests of `ui/IssuedLink.test.tsx` near lines 161 (dropped repeated Copy) and 211 (dropped slow first Copy) stay, with their titles, steps and assertions; the only edit is the one forced by the new type in the first: the expected call `['copied']` becomes `[{ link: LINK, result: 'copied' }]`. The 100 ms tests pass.
- [x] 1.5 `e2e/studentsJoinLink.spec.ts`: `[web-teacher-students/R4-S14]` (caret and `scrollLeft` after "Create link" and after a retried load) and `[web-teacher-students/R4-S17]` (rejecting `writeText`), with a link longer than its field, run on all three projects: `desktop-chromium`, `phone-chrome`, `phone-safari` (decision 5). Also a Vitest case `[web-teacher-students/R4-S14]` in `pages/StudentsJoinLink.test.tsx` (selection `0..0`).
- [x] 1.6 Commit.

## 2. The join-link panel

- [x] 2.1 `ui/IssuedLink.tsx`: add `bare`, remove `children`. `pages/JoinLinkPanel.tsx`: one `Panel` for all states with the fixed status region and the alert beside it (decision 1). Update the comment at the top of `ui/Panel.tsx`, which says the panel is only for states with no link. Keep the edit to the render part; do not touch the two error-text lines #878 edits.
- [x] 2.2 Tests in `pages/StudentsJoinLink.test.tsx`: `[web-teacher-students/R4-S15]` (the same status element and box from loading to "off") and `[web-teacher-students/R4-S16]` (after an error alert, both runs). The existing tests, R31-S7 and R31-S11 included, pass unchanged.
- [x] 2.3 Commit.

## 3. `/join` without signed-in navigation

- [x] 3.1 Extend the `[web-client/R36-S27]` test in `frame.test.tsx` over `/join` for anonymous, student, teacher and admin at both widths: no rail, title bar, tab bar or Profile menu; the band language select is present (decision 4). Commit.

## 4. Checks

- [x] 4.1 `npm --prefix frontend run lint`, the unit tests, the build and `scripts/check-scenario-coverage.sh` pass.
- [x] 4.2 Take the final shots of the agreed set per `.agents/zshots.md`, all of them (a `src/ui` change retakes the full set), into `frontend/screenshots/ui-issued-link-fixes/`, keeping `before/`: `students-join-link-created-en` (full), `students-join-link-off-en` (full), `students-join-link-loading-en` (crop), `students-join-link-load-error-en` (crop), `students-join-link-replace-failed-en` (crop), `students-join-link-create-failed-en` (crop, added after code review and taken in 5.4), `students-join-link-copied-en` (crop), `admin-issued-link-copy-failed-en` (crop, with a link longer than its field).
- [ ] 4.3 The test-runner runs the full local Playwright suite on all 3 projects.
- [ ] 4.4 Publish the "Live check" block (`scripts/flow/pr-block live-check <file>`) with the text below. The checks are a person's and are not done in this run.
- [ ] 4.5 Publish the "Decisions to check" block (`scripts/flow/pr-block decisions <file>`) with the text below.

### Live-check block

- `/teacher/students`, teacher, en, iPhone Safari: fail Copy (run the stack and `npm --prefix frontend run dev -- --host`, then open `http://<mac-ip>:5173`, where `navigator.clipboard` is absent); the whole link is selected and its start shows. Not a shot: device behaviour.
- `/admin`, admin, en, iPhone Safari: the same on a password link, at the same `http://<mac-ip>:5173` address. Not a shot: device behaviour.
- `/teacher/students`, teacher, en and ru, macOS VoiceOver: "created", "replaced", "off" and "Copied." are each read once, with the focus move. Not a shot: speech.
- `/teacher/students`, teacher, ru, 360: create a link; field starts at the beginning, box look unchanged. Not a shot: phone and locale.
- `/teacher/students`, teacher, en, 1280: fail "Replace link" (offline), go back online, then "Turn off": "off" is read. Not a shot: speech and network state.
- `/join#token=…`, signed-in teacher, en, 1280 and 360: no navigation, band select present. Not a shot: unchanged look, covered by tests.

### Decisions to check block

- **Engineer must look.** The issue's 75 character cap of the notes is left out (D2): no existing token fits and `75ch` would do nothing. Follow-up text:
  - token `--note-width: 50ch` (a measure in the element's own font);
  - `design-code.md` row under `#Tokens/Layout`: `| --note-width | 50ch | max width of a note or hint under a control or in a box |`;
  - web-client R24-S1 count 93 to 94 naming it, R24-S2 value; `styles/tokens.test.ts`;
  - `max-inline-size: var(--note-width)` on `.note` (`ui/IssuedLink.module.css`), on the join panel's no-link text (a `Panel` paragraph rule) and on the question-list group hint of #886 (replaces its `--hint-width`);
  - measure in the browser first.
- One box in the join-link panel; the link state is now a `Panel` too, which departs from one sentence of `design-code.md` with the same look; R31-S11 is read as true for the box's new content (D1).
- After a failed copy the field shows the start of the selected link (D3).
- **Engineer must look.** A changed existing test: `CopyStatus` carries its link, so the expected value at `ui/IssuedLink.test.tsx:161` changes from `['copied']` to `[{ link: LINK, result: 'copied' }]` (D4).
- R36-S27 adds `/join` at both widths (D5). The shot set is the agreed small set (D7).
- web-admin-teachers R3 text is shortened below 500 characters with no behaviour change; R3-S13 states the focus-restore path of the field start.
- **Engineer must look.** An approved scenario changed after code review: web-admin-teachers R3-S13 gets a second run, where a box that moves after a failed copy keeps the whole link selected instead of a caret at the start; the spec gate is asked again.
- #563 stays open for PR 2 (`hashchange`, `EMAIL_TAKEN`, R7-S5 wording, after #878; the web-client R31-S11 cleanup, after #880): keep it open or reopen it at the merge.

## 5. Fix round 1

- [x] 5.1 `ui/IssuedLink.tsx`: a focus restore into the field while the copy-by-hand message is shown (`result === 'manual'`) selects the whole link and shows its start (decision 2, code-gate F1). Test `[web-admin-teachers/R3-S13]` in `ui/IssuedLink.test.tsx` gets the second run, after a failed "Copy", with `HTMLInputElement.prototype.select` stubbed as a no-op, like R3-S12; the first run stays as it is.
- [x] 5.2 Code-gate F2: `[web-teacher-students/R4-S15]` in `pages/StudentsJoinLink.test.tsx` also asserts that the panel's box reserves the height while loading and no longer after the load, also after a failed load.
- [x] 5.3 `reviewer` F1: a regression test `[web-admin-teachers/R3-S11]` in `ui/IssuedLink.test.tsx` that tells the layout-effect cleanup from a passive one (it fails with `useEffect`). `reviewer` F2: the `/join` check of `[web-client/R36-S27]` in `frame.test.tsx` fails when the page has a title bar, also one without a Back button.
- [x] 5.4 Take the new shot `students-join-link-create-failed-en` and the retakes `.agents/zshots.md` asks for (the fix of 5.1 is in `src/ui`, so every shot of the agreed set), keeping `before/`.
- [ ] 5.5 The test-runner runs the full local Playwright suite on all 3 projects again.

## Workflow follow-up

- [ ] Code review gate (the reviewer checks the existing-test diff of 1.4).
- [ ] Archive in the same PR.
- [ ] Mark the PR ready for the final code owner review.
