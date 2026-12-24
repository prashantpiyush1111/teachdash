# Tasks

Frontend only: no "Failing tests" section and no test review. Each group lands its own tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots` while the temporary zshots spec exists. Read design.md before the first group (twins: `items/labelPictures/` for the upload control in an Editor, the focus wrapper and `PictureFrame`; `items/link/` for a draft type with plain fields and `outlineText`; `items/video/` for the View's link).

## Run rules

- **Merge rule.** After the last slice and before the test-runner's full run, fetch and, if `origin/main` moved, merge it into the change branch with a plain merge commit (never a rebase, never a force-push). A mechanical conflict (a shared list, i18n keys, a registry entry, a count in a test) is resolved by keeping both sides; a real clash of behaviour is not guessed: return it with the files named. After the PR-level reviews start, `main` is merged again only when the engineer asks.
- **Machine load.** Every Vitest run sets `VITEST_MAX_WORKERS=4`. A full Vitest run (`npm --prefix frontend run test`) goes through `lockf -k /tmp/teachdash-unit.lock`. The test-runner's full 3-project Playwright run goes through `lockf -k /tmp/teachdash-e2e.lock`, in the background. Targeted Playwright runs take no lock and use `--workers=2`.
- **PR #940** edits `ui/MediaUpload.tsx` (about lines 188 to 211): this change does not edit `MediaUpload.tsx`.

## 1. Registry field, entry, outline text and `project` (R1-S1, R4-S1, R4-S5, web-content-items R7, R15)

- [x] 1.1 Add `web-item-image` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh` (done with the proposal; `scripts/check-scenario-coverage.sh` lists it).
- [x] 1.2 Edit only the images clause of the "Lesson" line of `.agents/design/design-code.md` (done with the proposal; `scripts/check-design-index` passes and `git diff` of `.agents/design/` shows that one line).
- [x] 1.3 The optional `draftFocus?: 'editor'` field of the registry entry type and its use when a draft opens (`pages/LessonPage.tsx`: the first tabbable control of the Editor's region after it mounted (the `tabindex="-1"` wrapper is skipped), else the Title field; design.md decision 3). Tests: web-content-items/R7-S8 (type test), R7-S18, R15-S9; R15-S1, R15-S3, R15-S5 and R2-S14 keep the Title focus for entries without the field.
- [x] 1.4 `items/image/project.ts` (`mediaUrl`, `project`, `outlineText`, `limits.ts`) and a minimal `entry.tsx` (names and icon from the catalogue, `initialPayload` `null`, `draftPayload`, `draftFocus: 'editor'`, a placeholder Editor and View completed in groups 2 to 4); append the entry to `ITEM_TYPES` (sixteenth). Tests: web-item-image/R1-S1, R4-S1, R4-S5.
- [x] 1.5 Edit the existing unit and e2e tests of design.md "Existing tests this change edits" (web-content-items R2, R7-S1, R12-S6, R12-S9, R13-S4) under its rule; name any further edit in the PR.
- [x] 1.6 Run lint, format check, `VITEST_MAX_WORKERS=4` unit tests of the touched files, build, `scripts/check-scenario-coverage.sh` and targeted Playwright (`items`, `russianFit`, `itemWordBox`, `itemSort`, `typeCatalogueFit`, `itemLabelPictures`, `itemEmbed`) with `--workers=2`.

## 2. The Editor: upload, image, fields (R1)

- [x] 2.1 The copy keys of the copy table in `en.json` and `ru.json`; `ImageFrame` (placeholder, loaded, failed with a retry, reset by URL); the upload area (control, "Replace image", "Keep the current image", the announcement and the focus rules, `onBusy` only from handlers, design.md decision 5); the Caption and Alt text fields with the hint; the payload (blank dropped, nothing trimmed) and the reset on Discard and "Load saved version". Tests: web-item-image/R1-S2, R1-S4, R1-S6 to R1-S12, R1-S15 (Vitest); R1-S3 and R1-S13 are Playwright tests of 2.2.
- [x] 2.2 `frontend/e2e/itemImage.spec.ts`: against the real backend R1-S5, and R1-S14 on the phone projects; with routed (held, answered or failed) file requests and a fake upload R1-S3 (paste and drop; a synthetic event, the real clipboard is LC1) and R1-S13 (sizes, ratios, `--thumbnail-width`).
- [x] 2.3 Run lint, format check, unit tests of the touched files (`VITEST_MAX_WORKERS=4`), build, `scripts/check-scenario-coverage.sh` and `itemImage` on `desktop-chromium` with `--workers=2`.

## 3. Errors (R2)

- [x] 3.1 `messages.ts`: the registered check (`payload.mediaId` `REQUIRED`), the 400 mapping, the group wrapper with `aria-invalid` and `aria-describedby`, the focus target, the removal of the image message on a new file (design.md decision 6). Tests: web-item-image/R2-S1, R2-S2, R2-S4, R2-S5 (mocked 400s for R2-S4 and R2-S5).
- [x] 3.2 Real backend: R2-S3; phone projects: R2-S6.
- [x] 3.3 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and `itemImage` on `desktop-chromium`.

## 4. The student View (R3)

- [x] 4.1 `View.tsx` and `View.module.css`: the figure, `ImageFrame` states, the caption, the link, the failed state with `ErrorWithRetry`, the retry and its focus rules, the UI and content `lang` (design.md decisions 8 and 9). Tests: web-item-image/R3-S1 and R3-S4 (Vitest); R3-S2 (including the image below the fold, on `desktop-chromium` and `phone-safari`), R3-S3, R3-S5, R3-S6 and R3-S10 as Playwright tests of `itemImage.spec.ts` (sizes, ratios, the lazy load, the focus ring and the retry need a real browser).
- [x] 4.2 Real backend: R3-S7, R3-S8; phone projects: R3-S9.
- [x] 4.3 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh` and `itemImage` on `desktop-chromium`, then on `phone-chrome` and `phone-safari` once.

## 5. Preview and outline row (R4)

- [x] 5.1 The preview box and the lesson preview page over `project(payload)` (the muted line for no usable image), the outline row text. Tests: web-item-image/R4-S3 (the box, a component test) and R4-S4 (Vitest over the lesson page); Playwright in `itemImage.spec.ts`: R4-S2 (80rem, two columns, the preview box) and the lesson preview page half of R4-S3 over the real backend.
- [x] 5.2 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh --strict` and `itemImage` on `desktop-chromium`.

## 6. Merge, full run, shots, live check

- [x] 6.1 Apply the merge rule of "Run rules": fetch and, if `origin/main` moved, merge it with a plain merge commit; if a MODIFIED requirement of this change changed on `main` meanwhile, return it with the requirement named (the spec writer copies it again). Done: merge 1ef7312d.
- [x] 6.2 The `test-runner` role runs the full suite on all 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`) under the lock of "Run rules"; fix what fails. Done: test-runner full run, one count fix ed435c46.
- [x] 6.3 Capture the final shots of design.md "Shot list" (1280x800) by `.agents/zshots.md`.
- [x] 6.4 Write the live-check content of design.md "Live-check items" (LC1 to LC8) for the PR block.

## Workflow follow-up

- Code review gate: `code-gate-reviewer` and `visual-reviewer`; a fresh `reviewer` checks the diff of the existing tests against their scenarios.
- Archive the change in the same PR (ADDED `web-item-image` R1 to R4; MODIFIED `web-content-items` R2, R7, R12, R13, R15) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
