# Tasks

This is a frontend-only change: tests and code are reviewed together at the code gate; there is no tests gate. No production code is written before the spec review gate.

## 1. Answer-frame recovery

- [x] 1.1 Update `AnswerFrame.handleFailure`: after a 404 submit and a successful lesson re-read, show `answerInvalid` instead of `sendFailed`; preserve the existing 404 and failed-re-read outcomes.
- [x] 1.2 Extend `StudentLessonPage.test.tsx` for R4-S12: cover a removed item with a successful re-read, the localized `answerInvalid` banner and Reload action in English and Russian, and the refreshed page with the deleted item absent. Keep the closed-lesson and failed-re-read assertions.
- [ ] 1.3 Run the frontend build, lint, format check, Vitest suite, scenario coverage check and targeted Playwright tests for the student lesson flow. Not run in this environment: no local checkout or test runtime is available; awaiting CI on the pushed branch.

## Workflow follow-up

- Code review gate: run the code-gate review, then the engineer reviews the code.
- Archive the change and sync the modified R4 requirement in the same PR.
- Mark the PR ready for final code-owner review.

The engineer requested no PR in this task; no PR will be created by this work.
