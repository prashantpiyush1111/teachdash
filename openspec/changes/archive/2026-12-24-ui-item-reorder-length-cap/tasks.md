# Tasks

Frontend only: no "Failing tests" section and no test review. The group lands its own tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Read design.md first.

## 1. The total-length cap in the reorder editor (frontend)

- [x] 1.1 `limits.ts` and `messages.ts` (design.md decisions 1 to 3) with the two keys in `en.json` and `ru.json`. Tests: web-item-reorder/R2-S40 in `messages.test.ts`, and the U+00A0 case of R2-S39 in `copy.test.ts`. Verify: they pass.
- [x] 1.2 The conditional counter in `Editor.tsx` (design.md decision 4). Tests in `Editor.test.tsx`: web-item-reorder/R2-S39, R2-S41, R2-S42 (stubbed 400), R2-S43. Verify: they pass, and the existing tests pass unchanged.
- [x] 1.3 Run lint, format check, unit tests (`--maxWorkers=4` while another clone runs e2e), build, `scripts/check-scenario-coverage.sh` and `itemReorder.spec.ts` on `desktop-chromium` with `--grep-invert zshots`. Verify: all pass.

## 2. Full suite, shot and live check (frontend)

- [x] 2.1 The `test-runner` role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`). Verify: it reports no failure of this change. Result on 2db180efe (full local run, 3 projects): 3557 passed, 0 failed, 0 flaky, 682 skipped, 21.0 min.
- [x] 2.2 Take the shot of design.md "Shot list" into `frontend/screenshots/ui-item-reorder-length-cap/` by `.agents/zshots.md`; the temporary `zshots` spec is not committed. Verify: the shot exists.
- [x] 2.3 Write the PR "Live check" block from design.md "Live-check items". The change-orchestrator, not the implementer, also writes the "Decisions to check" block with `scripts/flow/pr-block decisions` (design.md "Risks / Trade-offs"). Verify: the PR description has both blocks.

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
