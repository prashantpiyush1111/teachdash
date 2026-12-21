## Context

`live-lesson` R12 announces a teacher's answer change to the student. Today `AnswerResetService.resetItem` and `resetLesson` publish an `AnswerUpdated` per deleted answer with no homework check, and `LiveEventListener.onAnswerUpdated` (after commit) does not filter. A locked answer is therefore announced already.

## Decisions

- Spec-only change: the MODIFIED R12 copies the whole requirement; all scenarios are copied verbatim except R12-S5. The body is 499 characters (limit 500 under `--strict`).
- "in any order" leaves the requirement body and stays in R12-S5's THEN.
- R12-S5 gets a third, homework-locked item, worded as R11-S3 words it. Test: `LiveAnswerUpdatedApiTest` R12-S5 (line 172) uses `lockByHomework` from `LiveAnswerChangeApiTest`.
- The changed approved test adds assertions and weakens nothing. Because the behaviour already holds, it is green at once, with no red proof; the tests phase handles this per constitution §2 and `scripts/flow/gate-check`.

## Risks

- No red proof for the changed test (see above); no production change to prove it against.
