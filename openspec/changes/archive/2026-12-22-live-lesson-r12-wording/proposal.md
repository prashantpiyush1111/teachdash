# live-lesson R12 wording and a locked answer in R12-S5

## Clarifications

Issue #717 (found by the spec critic of #588, F7 and F8, both low). The run is unattended; the decisions below were taken by the orchestrator on the engineer's delegation.

1. R12 body reworded to 499 characters (decided by the orchestrator on the engineer's unattended delegation): it keeps every meaning ("every stream of the student", "only when ... takes part in", any refused change sends nothing) and adds "with only `{itemId}`", "Other streams get nothing" and "a refused (e.g. 409 `ANSWER_CHANGED`) or rolled-back change sends nothing". To fit, "verdict set or taken back, comment set or removed" became "verdict or comment set or removed" and "A clear with nothing set" became "An empty clear". "in any order" leaves the requirement (R12-S5 THEN keeps it); `answers` R10, R12, R16 are grouped in one parenthesis. Undo: restore the text on main.
2. R12-S5 is changed in place, keeping its ID and title, as the issue title says; no new scenario ID (decided by the orchestrator on the engineer's unattended delegation). "Anna" answers three items, the third locked by homework; one `answer-updated` per item, the locked one included. It adds assertions and weakens nothing. Undo: revert the scenario and its test.
3. No production code and no migration (decided by the orchestrator on the engineer's unattended delegation): the behaviour already holds on main. The changed R12-S5 test is therefore green at once; the tests phase handles that per constitution §2 and `scripts/flow/gate-check`.

## Why

R12 lost three statements of the earlier wording (ids only, a refused 409 `ANSWER_CHANGED` sends nothing, other streams get nothing), and R12-S5 has no homework-locked answered item, so `answer-updated` for a locked answer is not pinned (R11-S3 covers the teacher side only).

## What Changes

- Reword the requirement body of `live-lesson` R12 within 500 characters.
- Change scenario R12-S5: a third, homework-locked item.
- No code, no migration, no API change.

## Capabilities

### Modified Capabilities

- `live-lesson`: R12 (body and scenario R12-S5).

## Impact

- `openspec/specs/live-lesson/spec.md` after archive.
- Test `backend/src/test/java/com/teachdash/live/api/LiveAnswerUpdatedApiTest.java` (R12-S5), helper `lockByHomework` of `LiveAnswerChangeApiTest`.
