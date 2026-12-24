# Tasks: flaky-unit-tests

Tooling change (`skip_specs: true`): no "Failing tests" section and no test review. Each task says
how it is proven; the numbers go into the PR block "Proofs". Vitest runs use `--maxWorkers=4`
while another clone runs e2e.

## 1. Baseline

- [x] 1.1 Before any change: full Vitest; full Vitest with `TZ=Pacific/Auckland`; `JoinPage.test.tsx`
      timings. Proof: file and test counts and duration, the list of zone-dependent failures (or
      "none"), the durations of web-auth/R7-S12 and R7-S20.

## 2. Forced order on the old tests

- [x] 2.1 With the temporary setup file of design.md, run the whole suite without the wrapper.
      Proof: every failure listed with its error text, next to the CI error for the tests of the
      design table; which table tests did not fail.

## 3. Wrapper

- [x] 3.1 Add the wrapper to `frontend/src/test-setup.ts`; run the whole suite under the forced
      order again. Proof: counts, every failure listed, and the result of each table test.
- [x] 3.2 Local fixes only where the decision rule needs them. Proof: each fails without the fix
      and passes with it under the forced order; "none needed" otherwise. Result: none needed.
- [x] 3.3 Account for the failures of 2.1 and 3.1 (rerun after 3.2 if it changed a file). Proof:
      each failure with the wrapper is explained; none is left unexplained.

## 4. JoinPage

- [x] 4.1 `fewTimeZones()` in web-auth/R7-S12 and R7-S20 with restore in `afterEach`; scoped option
      query in R7-S20. Proof: the file passes, durations of both next to the baseline, the diff
      removes no assertion and raises no timeout.

## 5. Time zone

- [x] 5.1 `test.env.TZ = 'UTC'` in `frontend/vite.config.ts`. Proof: the full suite with
      `TZ=Pacific/Auckland` has no zone-dependent failure.

## 6. Checks

- [x] 6.1 Full Vitest, `npm run lint`, type check (`npm run build`),
      `scripts/check-scenario-coverage.sh`. Proof: results; counts and duration next to 1.1.
- [x] 6.2 The forced-order file and its config lines are gone. Proof: `git status` and
      `git diff origin/main` show neither.

## 7. PR

- [ ] 7.1 PR blocks: "Proofs" (the forced-order file text, the numbers, each test's result) and
      "Decisions to check". Proof: the blocks in the PR.
- [ ] 7.2 Comment on #911 (`scripts/flow/issue-comment`) with what did not reproduce or was left
      unchanged. Proof: the comment link.

## Workflow follow-up

- [ ] Code review gate
- [ ] Archive the change in the same PR
- [ ] Mark the PR ready for the final code owner review
