# Design: flaky-unit-tests

Paths are under `frontend/src/`. Line numbers are those of the research base (e33c2ffe6).

## The race

`findBy*` and `waitFor` resolve after React has committed but before its passive effects have run.
RTL then drains with `setTimeout(0)`, while React schedules the effects with `setImmediate`. Under
load the timer can fire first, so the next line of the test runs before the effect: a listener is
not yet added, a registration is missing, a focus restore lands later.

Status: **proven in a node harness, not yet in Vitest**. Task 2 is the proof in Vitest.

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
const si = setImmediate; globalThis.setImmediate = (f, ...a) => setTimeout(f, 30, ...a)
```

It makes React's effects always lose against RTL's drain. It is added first to `test.setupFiles`
with `test.sequence.setupFiles: 'list'` (parallel loading gives no order), and both edits are
reverted after the runs. Under it `later` is the slowed function too, so the wrapper's wait is
queued behind React's work, which is what is checked. A test that hangs only under this file with
fake timers is an artifact of the file and is reported as such.

## Decision rule

A test counts as **fixed** only if, under the forced order, it fails without the wrapper with the
CI error and passes with it. If the wrapper does not hold it, it gets its local fix from the
research and the same check (fails without, passes with). If it never reproduces, it is reported
(Proofs and the #911 comment), not claimed fixed.

## Tests

| Test | Cause | How sure | Planned fix |
|---|---|---|---|
| `pages/StudentLessonsPage.test.tsx:1190` web-client/R49-S2 | `load()` runs in an effect; the h1 found at :1181 exists before it | mechanism proven (harness), this test inferred | wrapper; else `waitFor` around :1190 |
| `items/sort/Editor.test.tsx:1070` and `:1097` web-item-sort/R2-S11 | `press()` right after `openSaved`; the check is registered in an effect (`Editor.tsx:178-186`) | inferred | wrapper |
| `ruPages.test.tsx:779` and `:810` web-client/R15-S3 | `online` fires before `api/useReachability.ts:76` adds the listener | inferred | wrapper |
| `pages/CoursePage.test.tsx:427` web-content-structure/R5-S5 (fails at :334) | the focus restore of the failed move lands after `retry.focus()` | inferred | wrapper; else wait for focus on that Up button first |
| `items/free-text/StudentPage.test.tsx:184` web-item-free-text/R4-S6 | suspect `entry.tsx:133` `onAnswer('')`; 150 fuzzed runs passed | unknown | forced-order run only (D5) |
| `pages/StudentLessonPage.test.tsx:976` web-student-content/R4-S6 | submits right after `await ready()` | inferred | wrapper (D8) |
| `pages/JoinPage.test.tsx:639` web-auth/R7-S12 | timeout: about 420 time zone options per render (240 ms per iteration, 115 ms with 3) | proven (measured) | short zone list |
| `pages/JoinPage.test.tsx:1492` web-auth/R7-S20 | timeout: `getByRole('option')` over the whole form, 91 ms per call | cost measured, gain inferred | short zone list, scoped option query |
| `ui/InlineAnswerInput.props.test.tsx` | fully synchronous, no error text recorded | unknown | none, reported (D8) |
| `items/video/Editor.test.tsx:770` | done by #927 | - | none |
| `ItemEditor` R7-S1 | not flaky: failure of PR #932's own branch | - | none |

Neighbours that the wrapper covers, run under the forced order too:
`pages/StudentLessonsPage.test.tsx` (:182-183, :553), `pages/StudentCoursePage.test.tsx` (:343,
:644), `pages/CabinetPage.test.tsx` (:434), `pages/CourseStudents.test.tsx` (:493-494, :819,
:1311), `frame.test.tsx` (:527, :735), every `items/*/Editor.test.tsx` (Save right after open).

## JoinPage

Both tests call `fewTimeZones()` of `test-timezones.ts` and restore its spy in `afterEach`, as the
helper's comment asks. Neither asserts a zone. In R7-S20 the wait for "German" also looks only in
the native language select, not in the whole page. Assertions and timeouts stay as they are.

## Time zone

`test.env.TZ = 'UTC'` in `frontend/vite.config.ts`. CI already runs in UTC, so CI does not change.
The existing `TZ` stub in `CourseStudents.test.tsx` stays.

## Risks

- The wrapper changes timing in the whole suite: a test that relied on the gap between commit and
  effects could now fail. The full suite runs before and after; such a test is fixed only without
  weakening it, and is named in Proofs.
- Slower runs: each `findBy*`/`waitFor` waits for one more macrotask. Durations are compared.
