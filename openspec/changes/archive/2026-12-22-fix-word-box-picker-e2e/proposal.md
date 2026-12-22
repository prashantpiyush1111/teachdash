# Fix the word-box picker e2e on Linux and the dropdown hover races

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #830 to the main agent. Each decision below is "decided by the main agent's orchestrator on the engineer's delegation (unattended)". The engineer's own word that #832 belongs in this PR: "Ладно, включи 832 в ПР для 830" (as relayed by the main agent). Source: `.agents/reports/fix-word-box-picker-e2e/clarify.md`.

1. Shape: a tooling change with `skip_specs: true`. It touches only `frontend/e2e/itemWordBox.spec.ts` and `frontend/e2e/itemDropdownAnswer.spec.ts`. No spec delta: the spec pins "840 CSS px or more", and the macOS "for information" panel heights stay (their claims hold on Linux). No frontend-researcher (nothing under `frontend/src` changes). Gates: spec, code, archived; no tests gate.
2. Part A (#830): the viewport height of `[web-item-word-box/R4-S1]` goes from 840 to 910 at the `fresh` call and at the `setViewportSize` call, with the comment updated to the Linux figures (fixed height, the +70 precedent of #470/#471/#472). A derived height is not taken (near-tautological). Undo: set 840 back.
3. R1-S5's default viewport height 860 is not changed (the premise holds on Linux with 5 px to spare and no assertion depends on it); it is named in #766.
4. Part B (#832): a local copy of PR #826's `withoutTransitions(page, item)` in `itemDropdownAnswer.spec.ts`, called right before each of the two hover lines. No assertion is removed or loosened. This strengthens two approved tests, so it is a run decision for "Decisions to check" and "Engineer must look", and a fresh test-diff `reviewer` checks it in the code phase. Each fixed check is shown to fail with a temporary local CSS mutation, reverted, recorded in the PR block "Proofs".
5. Follow-ups: a comment on #766 (same root cause as Part A); #836 filed for the hover relatives in other specs.
6. PR body: `pr-draft` writes only `Closes #830`; `Closes #832` is added by the main agent (no raw `gh pr edit`).
7. Linux proof (code phase): `gh workflow run ci --ref fix-word-box-picker-e2e` on the final head before the code gate; R4-S1 en and ru green on desktop-chromium, `itemDropdownAnswer.spec.ts` green on all three projects.
8. Main spec wording (critic F3 / Q1): "840 CSS px or more" in `web-item-word-box` R4-S1 and R1-S5 and the macOS "for information" figures stay unchanged in this change. The spec is not wrong (840 is a lower bound) and this is easiest to undo; the rewording belongs to #766 (commented there 2026-12-22). Decided by the main agent's orchestrator on the engineer's delegation (unattended).
9. Code phase: PR #826 merged during the run, so the local helper's comment points to #836 for one shared helper (reviewer-1 F1); the bug-hunt points (phone projects may not match `@media (hover: hover)`; the race itself not shown) are pre-existing and added to #836, not fixed here. Decided by the main agent's orchestrator on the engineer's delegation (unattended).
10. Code phase: the local full suite ran on 30d30052 and was not rerun on 25c57314, which changes one comment only; the dispatched Linux run 51021836308 on 25c57314 is green on all three projects. Decided by the main agent's orchestrator on the engineer's delegation (unattended).

## Research

- Part A: the picker panel's room is the viewport height minus 2 x 8 px (`pickerPlacement.ts`, `ItemPicker.tsx`); the panel scrolls inside when its natural height exceeds it. On Linux the panel is about 839 px (en) and 857 px (ru), against 765.9 and 802.2 on macOS, so 840 (room 824) overflows by 15 and 33 px, which is what main run 51004014245 shows. At 910 (room 894) the spare is 55 / 37 px on Linux and 128 / 92 px on macOS. The spec pins a lower bound ("840 CSS px or more set by the test"), not 840 exactly. Upcoming picker entries (#473-#480, #547) break the test again: the root cause of #766.
- Part B: `InlineSelect.module.css` has a 120 ms `border-color` transition (`--duration-fast`) and a `:hover` rule that changes the border. A hover line followed at once by "the border colour is unchanged" can read the colour mid-transition and pass or fail by timing. The two sites are `[web-item-dropdown/R5-S3]` (empty gaps, `.invalid`) and `busy()` of `[web-item-dropdown/R5-S5] While busy or held`. Hover relatives exist in other specs (itemSort, itemTest, itemTrueFalse, itemMatching, itemWordBox, maybe itemReorder, itemNumeric); they are #836, out of scope here.

## Why

Main CI is red (#830): R4-S1 fails on Linux in both languages because the fixed 840 px viewport is too short for the panel under Linux font metrics. #832 is a timing race in two hover checks that can pass for the wrong reason or fail at random.

## What changes

- `frontend/e2e/itemWordBox.spec.ts`: R4-S1 viewport height 840 to 910 (two lines) and its comment.
- `frontend/e2e/itemDropdownAnswer.spec.ts`: a local `withoutTransitions` helper and two calls before the hover lines.

## Out of scope

Any change under `frontend/src`, any spec text change, R1-S5's 860, the general computed-height fix of #766, the hover relatives of #836, other picker tests, CI files.

## Impact

Test-only. No backend, no migration, no dependency, no product behaviour. Closes #830 and #832.
