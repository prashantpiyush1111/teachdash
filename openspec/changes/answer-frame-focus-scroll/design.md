## Context

`AnswerFrame` (`frontend/src/ui/AnswerFrame.tsx`) draws the unit errors and, in a layout effect keyed on `restore`, focuses the first `[aria-invalid="true"]` control. The motivation is in `proposal.md`.

**Root cause** (#835): the focus runs in the commit that draws the unit messages, so the layout is dirty when `focus()` is called. WebKit then defers the scroll of that focus to a later layout and on Linux sometimes drops it. Matching and word box each read `offsetHeight` in a child layout effect, which runs before the frame's effect.

## Goals / Non-Goals

**Goals:** the focused first invalid input is scrolled into view for every answer type, with one mechanism in the frame.

**Non-Goals:** see "Out of scope" in `proposal.md`.

## Decisions

### 1. One layout read at the top of the restore effect

Right after `if (restore === 0) return`, add `void form.current?.offsetHeight` with a short comment that says why the read is there (WebKit drops the scroll of a focus made on a dirty layout). It covers both `focus()` calls of that effect: the first invalid unit, and the return to the control or "Send".

Options considered:

- **A layout read before the focus (chosen).** One line; keeps the browser's own focus scroll (no jump when the control is in view, `scroll-padding-bottom` honoured); jsdom can assert the order.
- `scrollIntoView({ block: 'nearest' })` after the focus. Rejected: when WebKit drops the focus scroll it lands the unit flush at an edge (the units have no `scroll-margin`), so the focus ring can be clipped and the message left out of view, a different landing place from other browsers.
- Both. Rejected: the risk of the second with more code, and no observed case that the read misses. Kept only as a fallback if the Linux loop still fails with the read.

### 2. Remove both workarounds

- `items/matching/entry.tsx`: the `view` ref, its layout effect and comment, and `ref={view}`; the `useLayoutEffect` import only if nothing else uses it.
- `items/wordBox/entry.tsx`: the layout effect and its comment only; `root` and `useLayoutEffect` are used elsewhere.

### 3. Tests

- **Vitest** (`StudentLessonPage.test.tsx`), titled `[web-student-content/R4-S10]` (a 400, gap fill) and `[web-student-content/R4-S18]` (an entry's check): spy on the `offsetHeight` getter of `HTMLElement.prototype` and on `focus`, and assert that a read happened while `[aria-invalid="true"]` was in the DOM and before that unit's `focus()`. Written first and seen red. It proves the order only, never the scroll: for R4-S18 the browser proof of the scroll is matching's R5-S8 ("Send" with nothing paired, a client check). Neither case uses an entry that has its own read.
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

`<repeat>` multiplies the number of tests that `<grep>` matches. Mode `base` leaves the page unpatched. Mode `off` patches the page so that reading `offsetHeight` does no layout, which takes away the effect of the fix without a source change; it is the control. The script is not in git, so this is the `off` patch, appended to the spec file:

```ts
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 0 })
  })
})
```

The PR Proofs block repeats it with the results, and D6 is listed in the PR block "Decisions to check".

**Pass criterion** on the final code: no failure at any assertion about the focused marked unit. Every failure's assertion line, expected and received values are captured (the script cuts the error output at 120 lines; keep all of it). Any other failure is explained or rerun, and named; none is counted as D7 without its captured line.

**What it can show.** Only matching R5-S8 is shown to detect the bug, and only in some runs. The word-box, dropdown and new R4-S10 runs show no regression only: the R4-S10 e2e test also checks the behaviour, but was not seen red on Linux. In the code phase it is also looped once in mode `off`, and the result is recorded whatever it is.

### Evidence so far, and its limits

Playwright image v1.64.1-noble, phone-safari, 4 workers, stack on 8081; an init script, no source change. Runs of matching's R5-S8 unless said otherwise:

| Page | Result |
|---|---|
| workaround neutralised | 8 of 48 and 38 of 192 failed (the first set at the `toBe(true)` form of assertion, as #835 describes) |
| neutralised, layout read right before the focus of the marked unit | 48/48, 191/192, 480/480 passed |
| neutralised, `scrollIntoView` nearest after the focus | 192/192 passed |
| `main` as it is | 48/48 and 479/480 passed (the one failure is D7) |
| word box and dropdown, with and without the read | 96/96 passed each: they do not reproduce it |

Limits: the read was tested **at the focus call, through the init script, not at the top of the effect**; the loop is repeated on the real code. The one failure of the 191/192 run was a `toBeLessThanOrEqual` whose detail was not captured; the only such failure captured is D7, on `main`. The 1 of 192 is unexplained. Real iOS behaviour is not known.

## UI design

UI design: none, no markup, style, copy or component changes; only when the existing focus scroll takes effect.

No screenshots: no rendered change.

Live-check items:

- `/student/courses/<c>/lessons/<l>`, student, a real iPhone (Safari), en: a matching item with many pairs, "Send" with nothing paired: the page scrolls so the first item is in view above the tab bar. Reason: CI is Linux WebKit, not iOS.
- Same route: dropdown and word box with a long text, "Send" empty from below the first gap: the first gap is in view and its ring complete; with the gap already in view the page does not jump. Reason: not shot, engine behaviour.

## Risks / Trade-offs

- The fix depends on engine behaviour: a WebKit update could drop the scroll despite the read. -> Matching's phone-safari R5-S8 may show it, in some runs; no other test is shown to detect it.
- The read at the top of the effect was not measured as such. -> The Linux loop on the final code, with a control run.
- Without its own read, the word-box R5-S8 depends on the frame. -> It is in the loop, which shows no regression only.
- #847 adds a copy of the workaround to `items/test/entry.tsx` and #850 to `items/reorder/entry.tsx`; neither edits `AnswerFrame.tsx`, and their marked units are focusable groups that the frame's read is expected to cover (not tested). -> A copy merged later is redundant code, not a failure; the note on #835 is posted in the code phase (task 2.2).

## Migration Plan

No Flyway migration, no new dependency. A normal frontend deploy; rollback is a revert.
