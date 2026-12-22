## 1. No `lang` on the preview when there is no course language (frontend)

- [x] 1.1 In `frontend/src/pages/LessonPreviewPage.tsx` pass `preview.contentLanguage ?? ''` to the `View`s, updating its comment and removing the then unused UI-language variable, with no other edit; verify with task 1.4.
- [x] 1.2 In `frontend/src/ui/Content.tsx` and `frontend/src/items/gapFill/entry.tsx` (paragraph and inputs) render `lang={lang || undefined}` and correct the `lang` prop comment in `Content.tsx`, which must also hold for `''`; add to `ui/Content.test.tsx` a case that `lang=''` renders no `lang` attribute; verify it passes.
- [x] 1.3 In `frontend/src/items/registry.ts` note on `ViewProps` that `''` means no content language and no `lang` attribute is rendered; verify by reading the comment.
- [x] 1.4 Change the `[web-content-items/R22-S8]` test of the failed course request in `pages/LessonPreviewPage.test.tsx`: add a free-text item beside the theory and gap-fill items, assert as design.md "Testing" says on the theory text, the free-text prompt and field and the gap-fill text and input, keep `en` and `ru`, keep or raise the number of assertions, and rename the title to match. Verify it passes, and fails with task 1.1 or 1.2 undone.
- [x] 1.5 Run the type check (`npm run build`), `npm run lint`, `npm run format:check`, `npm run test` and `scripts/check-scenario-coverage.sh`; verify all pass, including the unchanged R22-S11 test.

## 2. Verification

- [x] 2.1 The `test-runner` runs the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari`; verify it passes. Result on 61b973cb: 2421 passed, 656 skipped, 1 failed (`courses.spec.ts:208`, web-content-structure/R3-S4, on `phone-safari`). That test passed when rerun alone; the cause is not known, this change does not touch that page, and the failure is recorded in #817.
- [x] 2.2 A fresh `reviewer` checks the diff of the changed existing test against R22-S8; verify its report says the scenario is not weakened, and list the change under "Engineer must look".

No final screenshots are needed: only a DOM attribute changes and the inherited language equals the one stamped today, so nothing looks different. The existing Playwright tests cover the unchanged look.

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
