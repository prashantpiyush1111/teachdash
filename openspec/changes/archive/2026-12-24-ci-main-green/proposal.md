## Clarifications

This is an unattended run. D1 to D15 were decided by the main agent on the engineer's delegation.

- **D1, one change.** One change and one PR for all of #937: the proof is one full green CI run on the branch (the number of runs: D13). It touches `frontend/src`, so it is not `skip_specs`.
- **D2, test defects.** web-content-items R6-S2, web-media R4-S3 and web-media R1-S1 are fixed in the tests. No longer timeouts, retries, removed or weaker assertions. If Linux shows that a line with inline code is really taller, the CSS is fixed to meet the existing scenario, not the test.
- **D3, product bugs.** The two suspected product bugs, the ItemPicker popover placement after a breakpoint change (web-content-items R2-S22) and the lost focus in MediaUpload (web-media R3-S8), are fixed in the product. Each first gets a deterministic failing test with a forced order. If that test does not fail on the old code, the cause is wrong and must be found again before a fix.
- **D4, spec.** Smallest possible delta: web-media R3 as one MODIFIED requirement with a clause for the forced order in R3-S8. web-content-items R2 is not modified: the open PR #932 changes that capability, and R2-S22 already requires "placed again"; its new test carries the existing ID.
- **D5, CI step.** Remove the azure mirror from the runner's apt mirror list before `install-deps`, safely when the file or the line is missing, and log the list. The 8-minute limit stays.
- **D6, `video/Editor.test.tsx:770`.** Already fixed by #927: no code change, recorded.
- **D7, screenshots.** No visible design change is expected, so no screenshots are taken.
- **D8, MediaUpload.** `focusRef` is cleared only inside the two branches that use it. R3-S8 keeps its present case and gets a second run: the request fails as soon as the control shows the file as uploading, with the same THEN. The present test stays; the forced order is a new Playwright test with the same ID. Its trigger is the exact row `photo.png` (the uploading row), not the progress bar, which appears while the picture is still being prepared.
- **D9, ItemPicker.** `useMediaQuery(TREE_IN_PLACE_QUERY)` joins the dependencies of the placement effect. The new test (R2-S22) uses a page with nothing to scroll and asserts that, so no scroll event can hide the bug. The present test changes too (D12).
- **D10, R6-S2.** The two texts are first shortened to one line, keeping code, link and the exact height comparison. The CSS rule `.content :not(pre) > code { line-height: 0; }` is added only if Linux then still shows unequal heights. The measured values are recorded either way.
- **D11, sibling pattern.** The same pattern in `ui/overlayPosition.ts` (a tooltip can lag after a pure shift) is reported, not fixed here: outside the issue and not reproduced.
- **D12, present R2-S22 test.** Its resize goes to 1100x1440 instead of 1100x1000, so that "Add item" stays in view as the GIVEN of the scenario requires, and the test asserts that it is in view after the resize. Every present assertion stays. The height alone hides the product bug, so the new no-scroll test is required and must be seen failing on the old code. This is a change of an existing test that adds an assertion and weakens none; it goes to "Decisions to check".
- **D13, Linux proof.** Two full dispatched runs on the final code head, both all green. Every dispatched run is listed in Proofs with its failures; a red run is explained, and after any code or test change the count starts again.
- **D14, both directions.** The new R2-S22 test also goes back from 1100 to 1280 with the same no-scroll assertion and gap 4.
- **D15, R3-S8 wording.** The second run is the same, except that the request fails as soon as the control shows the file as uploading.
- **D16, wait for the move.** Decided by the orchestrator on the main agent's delegation. A gap poll right after the resize can read the old, right gap before React removes the tree, so the new R2-S22 test first passed on the old code (measured: 4 at once, 228 after 500 ms). Both R2-S22 tests therefore wait until "Add item" has moved before they poll the gap. The cause in D9 is confirmed; no assertion is removed.
- **D17, D10 applies.** Linux run 51452695809 measured one-line heights with code against plain: desktop-chromium 27.46875 / 27.1875, phone-safari 27.828125 / 27.1875, phone-chrome equal. The rule of D10 is therefore added to `Content.module.css`; the test keeps its exact comparison.
- **D18, code review fixes.** R1-S1 also counts the clicks of the file inputs, so a second picker cannot hide. A new test for web-media R2-S10 guards the clear in the "cancel" branch of D8: focus moved while the picture is prepared is not pulled back. The other button shifts found in the review ("Hide" or "Show lessons" during a create) are older than this change and are in #952. Tasks 5.2 and 6.1 to 6.5 are ticked after the runs, in the archive phase, so that the runs, the code gate and the reviewed head are one commit.

Research angles and conclusions (logs and code only, nothing was run):

- Red e2e tests: two test defects proven (R6-S2 wraps; R4-S3 keys on the project name), one test defect inferred (R1-S1), two product bugs inferred (R2-S22, R3-S8). Later a comment on #937 reproduced the R2-S22 cause on macOS and found a second defect in its present test; Linux and WebKit were not checked.
- CI step and `Editor.test.tsx:770`: the slow apt mirror is proven from the job logs; the Editor test is already fixed by #927.
- Frontend (`frontend-researcher`): both product causes are possible from the code; the R3-S8 test must trigger on the uploading file row.

## Why

`main` is red (#937): all 8 CI runs read for the research failed. Five e2e tests fail on Linux, some of them not on a Mac, and the step "Install browser system deps" runs into its time limit on a slow apt mirror. Two of the failing tests point at real product bugs: the "Add item" popover can stay 228 px from its button after the lesson tree leaves the layout, and focus can be lost after a failed upload.

## What Changes

- The "Add item" popover is placed again when the window crosses the width at which the lesson tree sits in place.
- The upload control keeps focus on "Choose file" when the upload fails at once.
- web-media R3-S8 gets that second run.
- Four e2e tests are fixed without weakening them: R6-S2, R4-S3, R1-S1 and the present R2-S22 (D12). R6-S2 may also need one CSS rule for inline code (D10).
- The CI step no longer uses the azure apt mirror.
- `video/Editor.test.tsx:770`: no change (D6).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-media`: R3 (scenario R3-S8).

`web-content-items` is not modified: R2-S22 already requires that the popover is placed again, and R6-S2 already requires that a line with inline code is as high as one without (D4).

No screenshots are taken: nothing visible changes, only placement and focus are restored to what the specs say (D7). The change is frontend-only, so it has no tests gate.

## Impact

- Product: `frontend/src/ui/ItemPicker.tsx`, `frontend/src/ui/MediaUpload.tsx`; `frontend/src/ui/Content.module.css` only under D10.
- Tests: `frontend/e2e/items.spec.ts`, `mediaUpload.spec.ts`, `mediaPrepare.spec.ts`, `contentRender.spec.ts`.
- CI: `.github/workflows/ci.yml`.
- No backend, API, database or dependency change.
- The open PR #932 also edits `e2e/items.spec.ts`: a text conflict is possible.

## Out of scope

- The tooltip and menu placement pattern of `ui/overlayPosition.ts` (D11).
- Longer timeouts or retries of any kind.
- The flaky tests of #817 that are not named above.
