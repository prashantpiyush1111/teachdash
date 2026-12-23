## 1. Failing tests of the two product bugs

- [x] 1.1 In `frontend/e2e/items.spec.ts` add a second test titled `[web-content-items/R2-S22] ...` with a phrase of its own for `--grep`, on a page with nothing to scroll, resizing 1280 to 1100 and back (design.md decision 4). In the present test, resize to 1100x1440 and assert "Add item" is in view after it; every present assertion stays (D12)
- [x] 1.2 In `frontend/e2e/mediaUpload.spec.ts` add a second test titled `[web-media/R3-S8] ...`, where the request fails as soon as the row `photo.png` appears (design.md decision 5), with the THEN assertions of the present test. The present test stays
- [x] 1.3 On a stack built from the old product code, run both new tests and see them fail for the expected reason (a gap of 228; "Choose file" not focused). Record the output. If either passes, STOP: the cause is wrong and is searched again (D3)

## 2. Product fixes

- [x] 2.1 `frontend/src/ui/ItemPicker.tsx`: add `useMediaQuery(TREE_IN_PLACE_QUERY)` to the dependencies of the placement effect. The new R2-S22 test passes
- [x] 2.2 `frontend/src/ui/MediaUpload.tsx`: clear `focusRef` only in the two branches that use it. The new R3-S8 test passes; record both passing outputs

## 3. Test fixes

- [x] 3.1 R6-S2 in `contentRender.spec.ts`: one-line texts, the plain paragraph asserted to be one line, `toBe` kept, both heights printed (design.md decision 1)
- [x] 3.2 R4-S3 in `mediaPrepare.spec.ts`: probe the engine for WebP encoding, expect that type from the product, pin the probe per platform (design.md decision 2)
- [x] 3.3 R1-S1 in `mediaUpload.spec.ts`: a permanent `page.on('filechooser')` listener from the start of the test, exactly one chooser per press, 6 in total (design.md decision 3)

## 4. CI step

- [x] 4.1 In `.github/workflows/ci.yml`, step "Install browser system deps", add the lines of design.md decision 6 before `install-deps`; keep `timeout-minutes: 8`. Proof: task 6.3

## 5. Local checks

- [x] 5.1 Run Vitest, lint, type check, `scripts/check-scenario-coverage.sh`, and the touched Playwright specs (`items`, `mediaUpload`, `mediaPrepare`, `contentRender`) on desktop-chromium, phone-chrome and phone-safari, after `docker compose up --build --wait`
- [x] 5.2 Full local e2e on the 3 projects, started by the main agent only; name any failed test and its cause. Result: 3505 passed, 0 failed, 680 skipped, on a trial merge of ec58160a and main 55ddf52d

## 6. Linux proof, before the code gate

- [x] 6.1 Run `gh workflow run ci.yml --ref ci-main-green` twice on the final code head; both full runs are green with all 6 e2e shards (D13). Name every failure with its cause; nothing is called flaky without evidence
- [x] 6.2 Record the measured R6-S2 heights. They decide D10: only if unequal, add `.content :not(pre) > code { line-height: 0; }` to `frontend/src/ui/Content.module.css`, run again and record the new values
- [x] 6.3 Check that "Install browser system deps" logs the mirror list and shows no azure lines on any shard; record its time per shard
- [x] 6.4 List every dispatched run with its failures. Explain a red one; after any code or test change the count of 6.1 starts again, so no earlier green run counts. Result: 51459318204 and 51459324087 on ec58160a, both all green
- [x] 6.5 Put every dispatched run id with its failures, the outputs of 1.3 and 2.2, the heights, the step times and the reason of D6 in the PR block "Proofs" with `scripts/flow/pr-block proofs <file>`; report the pattern of D11 and the change of the present R2-S22 test (D12) in the PR block "Decisions to check"

## 7. Workflow follow-up

- [x] 7.1 Code review gate
- [x] 7.2 Archive the change in the same PR
- Mark the PR ready for the final code owner review
- Handed to the main agent, not done in this PR. After the merge: see a full CI run of `main` green, then close #908, #909, #910, #915, #933, #934, #918, #922, #930, #896, and check the older #788, #814, #838, #839, #842, #875, #876
