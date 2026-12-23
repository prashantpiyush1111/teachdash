# Fix the e2e flakes with a proven cause

## Clarifications

Unattended run (orchestrator mode). Every decision below is "decided by the change-orchestrator in the unattended run on the engineer's delegation; the engineer was not asked". Source: `.agents/reports/e2e-phone-safari-flakes/clarify.md`.

1. No product bug was proven, so only files under `frontend/e2e` change (`skip_specs: true`). If a fix turns out to need `frontend/src`, the implementer stops and reports.
2. A test is fixed only with a proven cause (see "What changes" for the list and the strength of each proof).
3. The same race at sibling places is closed with the same wait: (a) one shared helper in `frontend/e2e/itemSetup.ts` that waits until the new draft's autofocus has landed (Title focused), called at the end of `pickTest`, `pickTrueFalse`, `pickWordBox`, `pickDropdown`, `pickGapFill`, `pickMatching`, `pickNumeric`, `pickReorder`, `pickSort`, `pickFreeText`, and in `pickDraft` of `itemDraft.spec.ts` for whatever that stub's draft really focuses (`LessonPage.tsx:1474-1487`: Title, or the editor heading when there is no Title input). Inline picks that go on to type get it too. (b) The three `online` dispatches in `publicFrame.spec.ts` use the same helper as `russianFit.spec.ts`. (c) The other dialog closes followed by a focus move get the "opener is focused" wait after the dialog's `toHaveCount(0)`: `parts.spec.ts:757` (R9-S40) and `:852` (R9-S41), where the opener is the pressed "Rename: Dialogues" or "Delete: Dialogues" button, and `courseAssign.spec.ts:151` (R1-S18), where it is "Assign student".
4. The `online` helper is an init script that tracks the app's live `online` listeners (added and removed); the test waits until one is live before it dispatches the event. The removal half was not tested in research and matters at `publicFrame.spec.ts:410`, where the login page is mounted again without a reload; the implementer proves it there.
5. No longer timeout, retry, skip, fixed sleep, dropped or weaker assertion. `page.mouse.move(0, 0)` in `partsPhone` is a real user state (no tooltip under the pointer). That the first Escape dismisses a visible tooltip is required by web-client R32-S7 and stays.
6. Proof per fix: in a temporary, uncommitted copy or patch of the real changed test, the forced order of the research fails without the fix with the original error at the original assertion and passes with it (same project, same hold); for `partsPhone` also `--repeat-each=200 --workers=12` on desktop-chromium. Then the full 3-project local suite, and a manual Linux run `gh workflow run ci.yml --ref e2e-phone-safari-flakes` on the final head before the code gate. A green Linux run shows no regression only: it does not prove that a rare flake is gone. Sibling places: see 11.
7. The tests changed are approved tests. This is a run decision for "Decisions to check"; a fresh test-diff `reviewer` checks in the code phase that no assertion is removed or loosened.
8. Not proven, not touched, stay in #817 with what was learned (one issue comment): `fieldStates` :61 and :183, `courses` :186 and :208, `parts` R12-S3 (:552), `lessons` :136, `adminTeachers` :355, `auth` R36-S10 (:120). `pr-draft` writes `Closes #817`; the main agent reopens the issue after the merge.
9. Open PRs of a colleague (#860, #863, #871, #878, #882) do not change any of these causes. Edits in files they also change (`itemTest`, `itemNumeric`, `itemFreeText`, `studentResults` specs) stay a few lines each.
10. Real users are not affected. For the focus and listener races this is an inference (the action would have to fall inside one browser task); for the others the behaviour is intended.
11. Spec critic round 1 (F1-F5): accepted. F1: the waits of 3 (c). `courseAssign` can fail, so it gets a forced order as `parts` R9-S41; if that does not make it fail, this is recorded and the wait stays. At the two `parts` places the race makes a check pass for the wrong reason, not fail, so their only proof is that the test stays green. F2: the inline picks that then type are named. F3: the holds are named in tasks.md; `clarify.md` is their source. F4: `npm --prefix frontend run build` is added to the checks. F5: in `partsPhone` the pointer move is the fix; the "Close tooltip hidden" assertion states the premise and is no guard.
12. Found in the code phase (the code is right, the plan was not): the four "inline picks" of 3 (a) and 11 F2 come after a `pick*` helper that already waits, so they get no second wait; in `courseAssign` R1-S18 the focus goes to "Try again", because the failed re-read removes "Assign student", so the wait is for "Try again" (its forced order fails without the wait).
13. Decided in the code phase after the code-gate review: the row tap below 64rem waits for the editor heading focus (`openSecond`, `itemGapFill` R11-S1 and R11-S4, `itemFreeText`), and the h1 focus wait of `profile` R5-S6 moves into `goToProfile`. `fieldStates`, `fieldErrors` and the other `goToProfile` callers get it only as a sibling place, not as a proven fix of their failures. A 600 ms wait before Escape showed no tooltip race in `parts` R9-S40, R9-S41 and `partsPhone` (desktop-chromium; `partsPhone` in en and ru), so nothing changed there.

## Research

Three angles, chosen for the unattended run. Line numbers are at 4703469d.

- R1, lost text and course dialogs: the lost text is proven (`itemTest` R2-S9, `itemTrueFalse` R3-S15, `itemWordBox` R2-S18, one cause). The others are not proven.
- R2, focus and Escape: `partsPhone` R12-S9, `parts` R9-S41 and `profile` R5-S6 are proven; `parts` R12-S3 is not.
- R3, remaining failures: `russianFit` R15-S6, `studentResults` R5-S10 and `studentCourses` R1-S2 are proven by a forced order; `auth` R36-S10 was not run.
- Limits: no Linux WebKit run; the research fixes ran in temporary copies, not in the real files.

## Why

Issue #817: e2e tests fail at random, mostly on WebKit and phone projects. For the tests below the test acts before the page has finished something, or its mock does not cover what it opens. This is PR 2 of 2 for #817.

## What changes

| Test | Fix | Strength of the proof |
| --- | --- | --- |
| `itemTest` R2-S9, `itemTrueFalse` R3-S15, `itemWordBox` R2-S18 | wait for the draft's autofocus | forced order; the CI snapshot of run 51123424211 shows the text in Title |
| `russianFit` R15-S6 | wait for the `online` listener | forced order; that the two CI failures were this race is inferred |
| `parts` R9-S41 | wait for the focus return after the dialog | forced order only |
| `profile` R5-S6 | wait for the h1 focus before `blur()` | forced order; the CI snapshot of run 51197095921 shows the h1 active |
| `studentResults` R5-S10, first load | hold the 401 until the address is checked | forced order only |
| `partsPhone` R12-S9 | move the pointer away before Escape | forced order, and reproduced without one |
| `studentCourses` R1-S2 | mock the new tab too | forced order only |

Sibling places with the same race get the same wait (Clarifications 3): the draft picks, the `online` dispatches, and the dialog closes at `parts.spec.ts:757` and `:852` and `courseAssign.spec.ts:151`.

## Out of scope

Any change under `frontend/src`, any spec text, CI files, and the unproven tests of Clarifications 8.

## Impact

Test-only. No backend, no migration, no dependency, no product behaviour.
