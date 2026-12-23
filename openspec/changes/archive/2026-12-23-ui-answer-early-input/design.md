# Design

## Context

A controlled answer `View` reports a fitted answer from a passive effect on mount. A keystroke can come before that effect runs. React then runs the effect with the `answer` of the last render, which does not hold the keystroke yet, and the report of the old, empty answer wins.

## Decisions

- **Free text** (`items/free-text/entry.tsx`): the change handler sets `reported.current = true` before `onAnswer(next)`, with a comment that the pending report effect still sees the old `answer`. The keystroke has reported a string, so no further report is needed.
- **Gap fill** (`items/gapFill/entry.tsx`): the `lastChange` ref as in `items/numeric/entry.tsx`: the handler records `{over: answer, value: next}` before `onAnswer`, and the report effect fits that value while the rendered `answer` is still `over`. A boolean "touched" ref is rejected: it would skip the refit on a change of the gap count.
- **Not `useLayoutEffect` reports**: smaller, but not tried, and it differs from the other eight Views.
- **Tests**: one in `items/free-text/ControlledView.test.tsx` (`[web-item-free-text/R5-S1]`) and in `items/gapFill/ControlledView.test.tsx` (`[web-student-content/R4-S2]`), appended at the end of each file. A stateful host dispatches the change from its `useLayoutEffect` (native value setter and a bubbling `input` event) under plain `render`, so it lands between the commit and the passive effects. Each asserts the field value and the last `onAnswer` argument, and is shown red on the unfixed code first. A second gap-fill case covers a change of the gap count after a keystroke: with a parent that keeps the old `answer`, as numeric's "kept when the parent has not handed it back" test does, the typed text is reported at the gaps that remain; with a parent that passes a different `answer` after the keystroke, that new `answer` is fitted, not the old keystroke.

No new dependency. No Flyway migration. Nothing logged (constitution section 5). No new string (section 9); no backend, access or external request change (sections 8 and 10).

## Risks

- A test made with `render` and then `fireEvent` passes on today's code and proves nothing; hence the red run.
- Free text: after a keystroke, a later non-string `answer` gets no `""` report. The frame never produces one in a mounted View, and R5-S1 ("at most once") still holds.

## UI design

UI design: none, no visual change on any screen; no new tokens or components.

- Live-check items: none; the window is too short to hit by hand, and the unit tests cover it.
- Shot list: no screenshots: no visual change.
