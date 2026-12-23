# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title (`[web-media/R<n>-S<m>]`, `[web-client/R5-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized under about 150k of agent context. The `web-client` tests that exist must pass unchanged except the new cases. No code or tests are written at the spec stage.

## 1. The client refactor and `uploadMedia`

- [x] 1.1 Add `web-media` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh` and verify `scripts/check-scenario-coverage.sh` lists the `web-media` scenarios as PENDING or covered, not MISSING (open PRs #901 and #902 edit the same line: a text conflict at merge only).
- [x] 1.2 `frontend/src/api/client.ts`: export `readCookie` and one problem parser (status, Content-Type, body text) that `toApiError` calls; `ApiError` gets an optional `limitBytes` (a non-negative whole number, else left out); a response that is not a problem response has none. Cover web-client/R5-S7 and R5-S8 (the `apiRequest` part) in `client.test.ts`; every existing `client` test passes unchanged.
- [x] 1.3 `frontend/src/api/media.ts`: `uploadMedia` (XHR, multipart part `file`, `X-XSRF-TOKEN`, the `Accept` of `headers.ts`, progress callback, abort signal, shared `ApiError`, the 401 handler, the awaited 403 `FORBIDDEN` handler with the same epoch and `CSRF_INVALID` rules as `apiRequest`, status 0) and the limits request. A hand-written fake XHR through `vi.stubGlobal` in `media.test.ts`. Cover web-media/R2-S1 to R2-S6 and web-client/R5-S8 (the `uploadMedia` part).
- [x] 1.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 2. `prepareImage` and the fixture page

- [x] 2.1 `frontend/src/media/prepareImage.ts`: the pure logic (type from the first bytes, target size, output type and fallback) and `prepareImage(file): Promise<Blob>` with `createImageBitmap` and a canvas, never a `blob:` URL; a GIF returned unchanged. Cover web-media/R4-S6, R4-S9 and the stubbed part of R4-S7 in Vitest.
- [x] 2.2 The fixture: `frontend/e2e/fixtures/mountMediaUpload.ts` and `mediaUpload.tsx` built like `mountDataTable.ts` (a page that exposes `prepareImage`; the control is added in group 3). Playwright `frontend/e2e/mediaPrepare.spec.ts` with generated images (a canvas-made JPEG with an EXIF block and orientation, PNG, WebP, GIF, a cut-off JPEG) in `desktop-chromium`, `phone-chrome` and `phone-safari`: web-media/R4-S1 to R4-S5 (R4-S5 on the Chromium projects only, Safari is live check LC3), R4-S7 (cut-off file) and R4-S8.
- [x] 2.3 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and `mediaPrepare` on `desktop-chromium`, then once on `phone-safari`.

## 3. The control: pick, drop, paste, progress, cancel, success

- [x] 3.1 `frontend/src/ui/ProgressBar.tsx` (native `<progress>`) and `MediaUpload.tsx` with css and the `media.upload.*` keys in `en` and `ru` (design.md "Copy"): the label, the group, "Choose file" with a hidden input and `accept`, the zone with drag-over (`dragover` and `drop` always default-prevented in the zone), the formats and limit text, the student variant with its own lists (D26); options `kind`, `endpoint`, `pageWidePaste`, `label`, `onUploaded`, `onBusyChange`. Cover web-media/R1-S1, R1-S9, R1-S10 (component tests), R1-S3, R1-S4 and R1-S14.
- [x] 3.2 Paste (inside the control, page-wide, one file, a file without a name, no file or no image file, `preventDefault` only when a file is taken and the target is not editable; a dropped non-image file refused; a drop or paste while busy ignored) and the one-file notice. Cover web-media/R1-S2, R1-S5, R1-S6, R1-S7, R1-S8, R1-S12 and R1-S13 (paste on Chromium only if WebKit rejects the synthetic event, with the reason in the test, D6).
- [x] 3.3 The upload flow: preparing, uploading (name, bar, percent, "Cancel", natively `disabled` "Choose file" with focus moved to "Cancel", `onBusyChange`), cancel (also while preparing), unmount and late ends (a token per pick), the neutral canceled status, success line, focus rule (D12), announcements. Cover web-media/R2-S7 to R2-S14 and R4-S10.
- [x] 3.4 The fixture: add the control with a fake XHR and a fake limits route injected by `page.addInitScript`/`page.route`; `frontend/e2e/mediaUpload.spec.ts` for the scenarios of 3.1 to 3.3 plus R1-S11 (360 px on `phone-chrome` and `phone-safari`, en and ru). Verify no horizontal scroll.
- [x] 3.5 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and `mediaUpload` on `desktop-chromium` with `--grep-invert zshots`.

## 4. The control: errors, limits and the library line

- [ ] 4.1 The size checks (audio as picked, image as prepared, a GIF as picked, only when limits are known), the limits states (loading, failed, slow) and the library line refreshed after success, keeping its last values when the refresh fails. Cover web-media/R3-S1, R3-S2, R3-S3, R3-S11 and R3-S12.
- [ ] 4.2 The error mapping under the control: 415 (per kind), 413 (with `limitBytes`, from the limits, unknown), 409 (teacher quota, student quota and cap), network failure and any other failure, both with the file name kept and "Try again" sending the same prepared Blob, clearing on the next pick. Cover web-media/R3-S4 to R3-S10.
- [ ] 4.3 Playwright cases for R3-S1 to R3-S12 in `mediaUpload.spec.ts` (en and ru for the copy scenarios, `phone-chrome` and `phone-safari` for the long Russian error at 360 px).
- [ ] 4.4 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh --strict`, and `mediaPrepare` and `mediaUpload` on `desktop-chromium` with `--grep-invert zshots`, then `mediaUpload` once on `phone-chrome` and `phone-safari`.

## 5. Shots and live check

- [ ] 5.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-media-upload/` by `.agents/zshots.md`.
- [ ] 5.2 Write the live-check content LC1 to LC10 of design.md for the PR "Live check" block (not carried out in an unattended run), including that the hand checks of the issue (a real paste and a real drag in Chrome and Safari) are for the engineer and not Proofs.

## Workflow follow-up

- The orchestrator files two follow-up issues: the `design-code.md` Components entry for the upload control (D31), and a Safari WebP-to-PNG size fallback (D34).
- Run the full 3-project `test-runner` run after the last slice; report in the PR the decisions D4 (hand checks), D6 (paste on Chromium only), D12 (the focus deviation from the issue), D2 (Caddy text) and the Risks of design.md.
- Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together.
- Archive the change in the same PR after code approval, sync the deltas (ADDED `web-media` R1-R4, MODIFIED `web-client` R5) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
