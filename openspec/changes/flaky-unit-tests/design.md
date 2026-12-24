# Design: flaky-unit-tests

Paths are under `frontend/src/`. Line numbers are those of the research base (e33c2ffe6).

## The race

`findBy*` and `waitFor` resolve after React has committed but before its passive effects have run.
RTL then drains with `setTimeout(0)`, while React schedules the effects with `setImmediate`. Under
load the timer can fire first, so the next line of the test runs before the effect: a listener is
not yet added, a registration is missing, a focus restore lands later.

Status: proven in a node harness and reproduced in Vitest in a scratch copy of `frontend/` (spec
critic): under the forced order 5 failures without the wrapper (sort R2-S11 :1097, CoursePage
R5-S5 twice, StudentLessonsPage R49-S2, ruPages R15-S3), 25 of 25 selected tests passing with it.
Task 2 is the recorded proof.

## The fix (`test-setup.ts`)

```ts
import { configure, getConfig } from '@testing-library/react'

const prev = getConfig().asyncWrapper
const later = setImmediate
configure({
  asyncWrapper: (cb) =>
    prev(async () => {
      const r = await cb()
      await new Promise((res) => later(res))
      return r
    }),
})
```

- `later` is captured when the setup file loads: a test that turns on fake timers replaces the
  global `setImmediate`, and a wait on the fake one would hang.
- The import from `@testing-library/react` (not from `@testing-library/dom`) matters: RTL sets its
  own `asyncWrapper` when it is imported, so it must be imported before `configure`, or it would
  replace this one later. `prev` keeps RTL's act-environment handling.

## Forced order (temporary, never committed)

A second setup file, with exactly this text, loaded **before** `test-setup.ts` (before `react-dom`
loads and captures `setImmediate`):

```ts
import timers from 'node:timers'
const st = setTimeout
const slow = ((f: any, ...a: any[]) => st(f, 30, ...a)) as any
globalThis.setImmediate = slow
timers.setImmediate = slow
```

Both the global `setImmediate` and the one of `node:timers` are slowed, because React's `act` ends
with the latter and would otherwise overtake React's work, which gives false failures.

It makes React's effects always lose against RTL's drain. It is added first to `test.setupFiles`
with `test.sequence.setupFiles: 'list'` (parallel loading gives no order), and both edits are
reverted after the runs. Under it `later` is the slowed function too, so the wrapper's wait is
queued behind React's work, which is what is checked. `setTimeout` is captured at load too, so a
test with fake timers cannot swallow React's work into the fake queue. A test that fails only
because of this file is reported as such, with the reason.

The forced order runs on the **whole suite**, without and with the wrapper. Every failure of both
runs is listed, and none with the wrapper stays unexplained.

## Decision rule

A test counts as **fixed** only if, under the forced order, it fails without the wrapper with the
CI error and passes with it. If the wrapper does not hold it, it gets its local fix from the
research and the same check (fails without, passes with); with no local fix in the research, that
fix is a `waitFor` around the same, unchanged assertion or its precondition. If it never
reproduces, it is reported (Proofs and the #911 comment), not claimed fixed.

## Tests

| Test | Cause | How sure | Planned fix |
|---|---|---|---|
| `pages/StudentLessonsPage.test.tsx:1190` web-client/R49-S2 | `load()` runs in an effect; the h1 found at :1181 exists before it | mechanism proven (harness), this test inferred | wrapper; else `waitFor` around :1190 |
| `items/sort/Editor.test.tsx:1097` web-item-sort/R2-S11 | `press()` right after `openSaved`; the check is registered in an effect (`Editor.tsx:178-186`) | inferred | wrapper |
| `items/sort/Editor.test.tsx:1070` web-item-sort/R2-S11 | same as :1097 | inferred | covered by the wrapper, not reproduced |
| `ruPages.test.tsx:779` web-client/R15-S3 | `online` fires before `api/useReachability.ts:76` adds the listener | inferred | wrapper |
| `ruPages.test.tsx:810` web-client/R15-S3 | same as :779 | inferred | covered by the wrapper, not reproduced |
| `pages/CoursePage.test.tsx:392` and `:427` web-content-structure/R5-S5 (CI error at :334) | the focus restore of the failed move lands after `retry.focus()` | inferred | wrapper; else wait for focus on that Up button first |
| `items/free-text/StudentPage.test.tsx:184` web-item-free-text/R4-S6 | suspect `entry.tsx:133` `onAnswer('')`; 150 fuzzed runs passed | unknown | forced-order run only (D5) |
| `pages/StudentLessonPage.test.tsx:976` web-student-content/R4-S6 | unknown: passed forced without the wrapper | unknown | none, reported as not reproduced (D8) |
| `pages/StudentLessonPage.test.tsx:906` web-student-content/R4-S4 | only the first forced file (D15) | proven (passes with both slowed) | none |
| `items/matching/Marks.test.tsx:705` web-item-matching/R5-S7 | only the first forced file (D15) | proven (passes with both slowed) | none |
| `items/reorder/Answer.test.tsx:675` web-item-reorder/R5-S8 | only the first forced file (D15) | proven (passes with both slowed) | none |
| `pages/AdminTeachersPage.test.tsx:3112` web-admin-teachers/R6-S9 | only the forced file: 30 ms delay, 20 ms response (D16) | proven (passes at 10 ms) | none |
| `pages/JoinPage.test.tsx:639` web-auth/R7-S12 | timeout: about 420 time zone options per render (240 ms per iteration, 115 ms with 3) | proven (measured) | short zone list |
| `pages/JoinPage.test.tsx:1492` web-auth/R7-S20 | timeout: `getByRole('option')` over the whole form, 91 ms per call | cost measured, gain inferred | short zone list, scoped option query |
| `ui/InlineAnswerInput.props.test.tsx` | fully synchronous, no error text recorded | unknown | none, reported (D8) |
| `pages/LessonPage.test.tsx:5244`, `:5280`, `:5334` web-content-structure/R9-S42 | failed forced without the wrapper, passed with it (spec critic) | reproduced | wrapper |
| `pages/LessonPage.test.tsx:5390` web-client/R49-S4 | same | reproduced | wrapper |
| `pages/LessonPage.test.tsx:5624` web-content-structure/R21-S5 | same | reproduced | wrapper |
| `pages/LessonPage.test.tsx:3640` and `:3813` web-content-items/R16-S11, R16-S12 | load timeouts; pass forced both ways | not proven | none, reported (D12) |
| `items/reorder/Editor.test.tsx` (no test named in the issue) | timeouts or failed lookups under load | not proven | whole-suite run; else reported (D12) |
| `items/video/Editor.test.tsx:770` | done by #927 | - | none |
| `ItemEditor` R7-S1 | not flaky: failure of PR #932's own branch | - | none |

## JoinPage

Both tests call `fewTimeZones()` of `test-timezones.ts` and restore its spy in `afterEach`, as the
helper's comment asks. Neither asserts a zone. In R7-S20 the wait for "German" also looks only in
the native language select, not in the whole page. Assertions and timeouts stay as they are.

## Time zone

`test.env.TZ = 'UTC'` in `frontend/vite.config.ts`. CI already runs in UTC, so CI does not change.
The existing `TZ` stub in `CourseStudents.test.tsx` stays. The baseline under Pacific/Auckland had
no zone-dependent failure, so the setting is a guard; a temporary test showed that it takes effect
(the worker reports UTC).

## Risks

- The wrapper changes timing in the whole suite: a test that relied on the gap between commit and
  effects could now fail. The full suite runs before and after; such a test is fixed only without
  weakening it, and is named in Proofs.
- Slower runs: each `findBy*`/`waitFor` waits for one more macrotask. Durations are compared.
