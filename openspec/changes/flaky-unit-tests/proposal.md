# Proposal: flaky-unit-tests (#911)

## Why

Unit tests in `frontend/` fail now and then in CI and in local runs under load, and pass on a
rerun. A red `main` or PR from such a test costs a rerun and hides real failures.

## What Changes

- `frontend/src/test-setup.ts`: RTL's `asyncWrapper` drains one `setImmediate`, so `findBy*` and
  `waitFor` return after React's passive effects.
- Local test fixes only where the wrapper does not hold a test under the forced order.
- `JoinPage.test.tsx` web-auth/R7-S12 and R7-S20: the measured cost is removed.
- `frontend/vite.config.ts`: `test.env.TZ = 'UTC'`.

`skip_specs: true`: no product code, no spec delta, no scenario added, removed or changed, no new
dependency.

## Out of scope

Product code (a cause that is a product defect becomes an issue); raised timeouts, retries,
removed or weaker assertions; e2e and screenshots; reformatting outside the fixes.

## Clarifications

Unattended run; the engineer was away. D1-D7 were decided by the main agent on the engineer's
delegation, D8-D16 by the orchestrator on the same delegation.

- D1. `skip_specs: true`. Only Vitest tests, `frontend/src/test-setup.ts` and the `test` section
  of `frontend/vite.config.ts`: no product code, no scenario. "Nothing under frontend/src" for
  tooling is about product behaviour; precedents: 2026-12-18-flaky-tests-fix and PR #927. A cause
  that is a product defect becomes an issue and is not fixed here.
- D2. Central fix: drain one `setImmediate` in RTL's `asyncWrapper` in test-setup.ts, only after a
  temporary forced-order setup file made the OLD tests fail with the CI errors and the wrapper
  made them pass under the same forced order. The file is not committed; its text and the numbers
  go into Proofs. A test the wrapper does not hold gets its local fix from the research.
- D3. JoinPage web-auth/R7-S12 and R7-S20: remove the measured cost (short time zone list, scoped
  option query); no assertion removed, no timeout raised. Measure before and after.
- D4. `TZ=UTC` for the whole Vitest run in the config. CI and local results stay the same.
- D5. free-text StudentPage web-item-free-text/R4-S6 is not proven: run it under the forced order.
  If it does not reproduce, say so in Proofs and in a comment on #911; the main agent files what
  is left as a separate small issue.
- D6. No raised timeouts, retries, removed or weaker assertions. No e2e, no screenshots.
- D7. No reformatting or reordering outside the fixes. No open PR edits the files of this change
  (checked 2026-12-24 with `gh pr list`).
- D8. The newest comment of #911 (PR #951) names two more tests. `StudentLessonPage.test.tsx`
  web-student-content/R4-S6 (not D5's test) passed under the forced order without the wrapper
  (the `await act(async () => {})` in `ready()` does not wait for a scheduled React task, so it is
  not the reason). Not reproduced, cause unknown, reported.
  `ui/InlineAnswerInput.props.test.tsx` is fully synchronous, so D2 cannot be its cause, and no
  error text was recorded: no change, reported under D5's rule.
- D9. JoinPage uses the existing helper `fewTimeZones()` of `frontend/src/test-timezones.ts`, no
  new stub.
- D10. Proof of D4: the full suite under a machine zone of Pacific/Auckland, before and after.
  The baseline had no zone-dependent failure, so the setting is a guard; a temporary test showed
  that it takes effect (the worker reports UTC).
- D11. The wrapper runs in every test file, so the full suite is run before and after, and its
  counts and duration are compared.
- D12. The tests of the first issue comment join the plan: `LessonPage.test.tsx` R16-S11 and
  R16-S12 (pass forced both ways: load timeouts, cause not proven) and the reorder
  `Editor.test.tsx`. The forced order is run on the whole suite, without and with the wrapper,
  not on a hand list; every failure of both runs is listed, and none with the wrapper stays
  unexplained. This replaces the neighbour list as the proof.
- D13. The forced-order file captures `setTimeout` at load too, so that fake timers cannot swallow
  React's work.
- D14. If the wrapper does not hold a test that has no local fix in the research, its local fix is
  a `waitFor` around the same, unchanged assertion or its precondition, except as in D15.
- D15. `StudentLessonPage.test.tsx` web-student-content/R4-S4, `items/matching/Marks.test.tsx`
  web-item-matching/R5-S7 and `items/reorder/Answer.test.tsx` web-item-reorder/R5-S8 fail under
  the forced order also with the wrapper: a chain of two tasks (the View reports its first answer
  in a passive effect, the frame re-renders one task later), and the wrapper drains one. Fix: the
  existing `await act(async () => {})` before the action becomes an explicit drain of one
  `setImmediate` inside `act`. Not D14's `waitFor`: the wrong body is already sent when the
  assertion runs, and the precondition is not visible in the DOM. No assertion changed. The three
  were never seen failing in CI.
- D16. AdminTeachersPage web-admin-teachers/R6-S9 "A search is announced once" fails under the
  forced order with and without the wrapper only because of the forced file (its 30 ms delay is
  longer than the test's 20 ms response; with 10 ms it passes). No change.

## Research

- Race of `findBy*`/`waitFor` with passive effects: mechanism proven in a node harness and
  reproduced in Vitest in the spec critic's scratch copy (5 failures without the wrapper, 25 of 25
  selected tests passing with it); task 2 is the recorded proof. No user-visible defect (inferred).
- JoinPage timeouts: cost of the 420-option time zone list and of the option query, measured.
- Time zone: the Vitest config pins none.
- Video `Editor.test.tsx:770` is fixed by #927; `ItemEditor` R7-S1 is not flaky (a failure of
  PR #932's own branch).
