# Design

## Context

Two test fixes in one tooling change (`skip_specs: true`, no spec delta). Decisions: proposal Clarifications 1-8. Nothing under `frontend/src` changes; if a fix turns out to need it, the implementer stops and reports to the main agent (the change would no longer be a tooling change). Line numbers are at main 654c1877 and may shift; the implementer finds each site by its scenario ID.

## Part A: R4-S1 on Linux (#830)

What pins what:

- Spec `web-item-word-box` R4-S1 GIVEN: "a viewport height of 840 CSS px or more set by the test, so the panel does not scroll inside in either language and no assertion depends on it". R1-S5 GIVEN says the same ("840 CSS px or more"). The spec pins a lower bound, so 910 satisfies it and no spec text changes.
- `web-content-items` R2-S4 and R4-S1 give macOS panel heights "for information" (765.9 en, 802.2 ru at 320 wide). The claims around them (at 1280 x 720 the panel scrolls inside) hold on Linux; only the figures differ. They stay.

Placement arithmetic: room = viewport height - 2 x 8 px (`pickerPlacement.ts`, inset `--space-inline`, `ItemPicker.tsx`). The panel scrolls inside when its natural height exceeds the room.

| | Linux en | Linux ru | macOS en | macOS ru |
| --- | --- | --- | --- | --- |
| natural panel height | about 839 | about 857 | 765.9 | 802.2 |
| minimum viewport height | 855 | 873 | | |
| spare at 910 (room 894) | 55 | 37 | 128 | 92 |
| overflow at 840 (room 824) | 15 | 33 | none | none |

Why 910: a fixed height, +70 as in #470/#471/#472, one constant per call, easy to undo. A height derived from the panel's own `scrollHeight` is not taken: it is near-tautological, it can catch only a panel that grows after the measure or a wrong room formula, and it adds a measure-then-resize step.

The change: both lines, the `fresh(..., 840)` call and `page.setViewportSize({ width, height: 840 })` in the width loop, become 910; the two comments that say 840 in the R4-S1 test (about line 2083, "the lesson page at 1280 x 840 and at 360", and about line 2134, "viewport height of 840 (the test sets it)") become 910 too, and the comment near the check says why (Linux panel about 839 / 857, room = height - 16, minimum 855 / 873). No tolerance is added and the THEN assertions are unchanged. The 360 px run is inline and unaffected.

R1-S5 (en only, `fresh()` default 860, room 844 against Linux en 839): the premise holds with 5 px to spare and no assertion depends on it, so it stays; it is named in #766.

The main spec wording stays: "840 CSS px or more" in R4-S1 and R1-S5 and the macOS "for information" figures are not edited here (840 is a lower bound, not wrong; this is easiest to undo and keeps `skip_specs`). Rewording it belongs to #766 (commented there 2026-12-22, Clarifications 8).

Risk: the next picker entries (#473-#480, #547, 49-67 px each) break R4-S1 again, together with the `items.spec.ts` R2-S2/R2-S3/R2-S10 and `russianFit.spec.ts` tests. This is the root cause of #766 (fixed picker heights in tests); the general computed-height fix belongs there, not here.

## Part B: hover races in itemDropdownAnswer (#832)

The race: `InlineSelect.module.css` has `transition: border-color var(--duration-fast)` (120 ms), a `prefers-reduced-motion: reduce` rule with `transition: none`, and `@media (hover: hover) { .select:hover:enabled:not(.invalid) { border-color: var(--color-text-muted) } }`. After `hover()` the test asserts the border colour is unchanged. Read mid-transition, a changed border can be missed, so the check can pass although the hover rule applies.

Helper, the shape of PR #826 (`withoutTransitions` in `itemMatchingAnswer.spec.ts`, branch `ui-item-matching-answer`): `withoutTransitions(page, item)` calls `page.emulateMedia({ reducedMotion: 'reduce' })`, then `await expect(item).toHaveCSS('transition-duration', '0s')`. The wait is the assertion. A local copy goes in `itemDropdownAnswer.spec.ts` with a comment that it mirrors `itemMatchingAnswer.spec.ts` of PR #826 and is to be deduplicated when #826 merges (a shared helper now would conflict with the unmerged PR).

Call sites, right before the hover:

- Site A: `[web-item-dropdown/R5-S3]`, the loop over empty gaps, before `field.hover()` (about lines 446-448; the select is `.invalid`).
- Site B: `busy()` in `[web-item-dropdown/R5-S5] While busy or held`, before `field.hover({ force: true })` (about lines 520-521).

No `canHover` guard: the checks are unchanged and the emulation is harmless on phones. No assertion is removed or loosened; the checks that follow the hover stay as they are.

This strengthens approved tests. It is a run decision, logged in "Decisions to check" and "Engineer must look", and a fresh test-diff `reviewer` checks the changed approved tests in the code phase.

## Proofs

Each proof goes to the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`).

- Part A, local: R4-S1 en and ru green on desktop-chromium at 910. macOS has 128 / 92 px spare, so the local run proves no regression only; the Linux run below is the proof.
- Part B, per site, a temporary CSS mutation in `frontend/src/ui/InlineSelect.module.css`, never committed: site A drops `:not(.invalid)` from `.select:hover:enabled:not(.invalid)`; site B drops `:enabled`. Caveat for B: `:hover` on a disabled element under `force` may not match, so the implementer confirms the mutation flips the check. If it does not, the fallback mutation must still change what `:hover` applies to the disabled select (only the hover rule's selector or its declarations); a mutation that changes the border without the hover is not allowed. If no such mutation flips the check, this block says "site B not provable by mutation" with the reason, and the run decision is logged in "Decisions to check". With the fix and the mutation the check fails; the mutation is reverted; the clean run is green. The mutation, the failing output and the revert are recorded.
- Linux: PR CI runs no e2e. On the final head before the code gate the orchestrator dispatches `gh workflow run ci --ref fix-word-box-picker-e2e` and reads the e2e jobs: R4-S1 en and ru green on desktop-chromium, `itemDropdownAnswer.spec.ts` green on desktop-chromium, phone-chrome and phone-safari. The run URL goes into "Proofs".

## UI design

None. No UI change, no screenshots, no live check.
