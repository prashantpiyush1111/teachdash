## Context

`AnswerFrame` (`frontend/src/ui/AnswerFrame.tsx`) draws the unit errors and, in a layout effect keyed on `restore`, focuses the first `[aria-invalid="true"]` control. The motivation is in `proposal.md`.

**Root cause** (#835): the focus runs in the commit that draws the unit messages, so the layout is dirty when `focus()` is called. WebKit then defers the scroll of that focus to a later layout and on Linux sometimes drops it. Matching and word box each read `offsetHeight` in a child layout effect, which runs before the frame's effect.

A second cause, found in the code phase (D8): Linux WebKit scrolls a focused text input only as far as its caret line, not its box (the quirk `keepFieldClear` in `ui/EditorPane.tsx` handles).

## Goals / Non-Goals

**Goals:** the focused first invalid input is scrolled into view for every answer type, with one mechanism in the frame.

**Non-Goals:** see "Out of scope" in `proposal.md`.

## Decisions

### 1. A layout read before the focus and `scrollIntoView` after it

Both, in the restore effect:

- Right after `if (restore === 0) return`, `void form.current?.offsetHeight` with a short comment that says why the read is there (WebKit drops the scroll of a focus made on a dirty layout). It covers both `focus()` calls of that effect: the first invalid unit, and the return to the control or "Send".
- Right after `invalid.focus()`, `invalid.scrollIntoView({ block: 'nearest' })`, for the marked unit only (D8). Where the browser already shows the whole unit, nothing moves.

Options considered:

- **Both (chosen, D8).** The read keeps the browser's own focus scroll (`scroll-padding-bottom` honoured); the call brings in the part of a text field that Linux WebKit leaves out. Where it has to scroll, the unit can land flush at an edge (no `scroll-margin`) with its focus ring cut; a flush field is better than a clipped one.
- A layout read only (first choice, D1). Rejected in the code phase: the new R4-S10 run failed 96 of 96, the field 10.8 px above the window.
- `scrollIntoView` only, without the read. Rejected: when WebKit drops the focus scroll, the unit always lands flush at an edge, a different landing place from other browsers.
- Loosening the new R4-S10 test to "not entirely hidden". Rejected (D8): it would accept a clipped field.

### 2. Remove both workarounds

- `items/matching/entry.tsx`: the `view` ref, its layout effect and comment, and `ref={view}`; the `useLayoutEffect` import only if nothing else uses it.
- `items/wordBox/entry.tsx`: the layout effect and its comment only; `root` and `useLayoutEffect` are used elsewhere.

### 3. Tests

- **Vitest** (`StudentLessonPage.test.tsx`), titled `[web-student-content/R4-S10]` (a 400, gap fill) and `[web-student-content/R4-S18]` (an entry's check): spy on the `offsetHeight` getter of `HTMLElement.prototype` and on `focus`, and assert that a read happened while `[aria-invalid="true"]` was in the DOM and before that unit's `focus()`. Written first and seen red. A further assertion, also seen red first: `scrollIntoView` (stubbed, jsdom has none) is called on the marked unit with `{ block: 'nearest' }` after its `focus()` (D8). Both prove the order only, never the scroll: for R4-S18 the browser proof of the scroll is matching's R5-S8 ("Send" with nothing paired, a client check). Neither case uses an entry that has its own read.
- **Playwright** (`studentLesson.spec.ts`), the second run of R4-S10: 360 CSS px, a gap fill with a long text, a stubbed 400. Precondition: with focus on "Send", "Gap 2" is out of the window, above it. Then "Gap 2" is focused and in view clear of the tab bar.
- **D7 race** in the R5-S8 tests: matching and dropdown read the box of "Send" after `button.focus()` without waiting; both get `await expect.poll(() => notHidden(button)).toBe(true)` before the box is read, in place of the one-time `expect(await notHidden(button)).toBe(true)`. The word-box R5-S8 already has this poll, so it needs no edit. All other assertions stay.

### 4. Linux WebKit loop

A one-off repeated run, not a committed test (D6). The script is `.agents/reports/answer-frame-focus-scroll/linux-loop.sh` (gitignored; arguments `<mode> <repeat> <workers> <grep> <spec>`). It runs phone-safari in the Playwright image against the stack on 8081, built from the code under test:

```
docker run --rm --network host --ipc host \
  -v <clone>/frontend:/repo:ro \
  -v <clone>/infra/dev.env:/w/infra/dev.env:ro \
  -v <clone>/.agents/reports/answer-frame-focus-scroll:/probe:ro \
  mcr.microsoft.com/playwright:v1.64.1-noble \
  bash /probe/linux-loop.sh base 48 4 web-item-matching/R5-S8 itemMatchingAnswer.spec.ts
```

`<repeat>` multiplies the number of tests that `<grep>` matches. Mode `base` leaves the page unpatched. Mode `off` patches the page so that reading `offsetHeight` does no layout and `scrollIntoView` does nothing, which takes away the effect of the fix without a source change; it is the control. The script is not in git, so this is the `off` patch, appended to the spec file:

```ts
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 0 })
    Element.prototype.scrollIntoView = () => {}
  })
})
```

The PR Proofs block repeats it with the results, and D6 is listed in the PR block "Decisions to check".

**Pass criterion** on the final code: no failure at any assertion about the focused marked unit. Every failure's assertion line, expected and received values are captured. Any other failure is explained or rerun, and named; none is counted as D7 without its captured line.

**What it can show.** Only matching R5-S8 is shown to detect the dropped scroll, and only in some runs. The new R4-S10 run detects the clipped field on Linux deterministically (96 of 96 failed with the read only), so it guards the `scrollIntoView` call; it is not shown to detect a missing read. The word-box and dropdown runs show no regression only. The R4-S10 run is also looped once in mode `off`, and the result is recorded.

### Evidence so far, and its limits

Playwright image v1.64.1-noble, phone-safari, 4 workers, stack on 8081; an init script, no source change. Runs of matching's R5-S8 unless said otherwise:

| Page | Result |
|---|---|
| workaround neutralised | 8 of 48 and 38 of 192 failed (the first set at the `toBe(true)` form of assertion, as #835 describes) |
| neutralised, layout read right before the focus of the marked unit | 48/48, 191/192, 480/480 passed |
| neutralised, `scrollIntoView` nearest after the focus | 192/192 passed |
| `main` as it is | 48/48 and 479/480 passed (the one failure is D7) |
| word box and dropdown, with and without the read | 96/96 passed each: they do not reproduce it |
| code phase, real code with the read only | matching 480/480, word box 96/96, dropdown 96/96 passed |
| code phase, the same, new R4-S10 run | 96 of 96 failed at `toBeInViewport({ ratio: 1 })` of "Gap 2", received ratio 0.754 (`studentLesson.spec.ts:1165`) |
| code phase, new R4-S10 run, `off` as it was then (read neutralised) | 96 of 96 failed |
| code phase, probe: the read plus `scrollIntoView` nearest (init script) | 48/48 passed |
| final code (read and `scrollIntoView`) | matching 480/480, word box, dropdown and R4-S10 96/96 each passed |
| final code, mode `off` | matching 57 of 192 failed, R4-S10 24 of 24 failed, all at the assertion about the marked unit |

Limits: the experiment tested the read at the focus call, through the init script; at the top of the effect it is measured on the real code (480/480). The `scrollIntoView` call is measured on the final code too. The one failure of the 191/192 run was a `toBeLessThanOrEqual` whose detail was not captured; the only such failure captured is D7, on `main`. The 1 of 192 is unexplained. Real iOS behaviour is not known.

## UI design

UI design: none, no markup, style, copy or component changes; only when the existing focus scroll takes effect, and that the focused first invalid input is brought wholly into view (D8).

No screenshots: no rendered change.

Live-check items:

- `/student/courses/<c>/lessons/<l>`, student, a real iPhone (Safari), en: a matching item with many pairs, "Send" with nothing paired: the page scrolls so the first item is in view above the tab bar. Reason: CI is Linux WebKit, not iOS.
- Same route: dropdown and word box with a long text, "Send" empty from below the first gap: the first gap is in view and its ring complete (where the engine first showed only the caret line, the gap is flush at the edge and its ring may be cut); with the gap already in view the page does not jump. Reason: not shot, engine behaviour.
- Same route: a gap fill with a long text and more than 200 characters in the first gap, "Send" from below it (the server answers 400): the whole field is in view; its ring may be cut at the edge of the window. Reason: the only type where the clipped field was seen, on Linux WebKit.

## Risks / Trade-offs

- The fix depends on engine behaviour: a WebKit update could drop the scroll despite the read. -> The `scrollIntoView` call scrolls the marked unit anyway; no test is shown to detect a failing read behind it.
- Without its own read, the word-box R5-S8 depends on the frame. -> It is in the loop, which shows no regression only.
- #847 adds a copy of the workaround to `items/test/entry.tsx` and #850 to `items/reorder/entry.tsx`; neither edits `AnswerFrame.tsx`, and their marked units are focusable groups that the frame's read and call are expected to cover (not tested). -> A copy merged later is redundant code, not a failure; the note on #835 is posted in the code phase (task 2.2).

## Migration Plan

No Flyway migration, no new dependency. A normal frontend deploy; rollback is a revert.
