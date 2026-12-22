# Proposal

## Why

Small flaws of the shared components show on many screens (issue #564 and its comments): a button can grow when it turns busy, quiet buttons start 13px inside the edge of what they belong to, the profile menu shows two filled items, several Escape presses can close a busy dialog for a moment, row action icons sit below their labels, and a text link lacks the specified underline offset.

## What Changes

- `Button` reserves its busy label while idle, so it has one width idle and busy (D1).
- The quiet button groups of the lesson page and the course page's "Assign student" start on the content edge (D2, D3).
- `ariaDisabled` is typed for `secondary` and `muted` only (D4).
- The profile menu fills one item at a time: the focused one only for keyboard focus, the hovered one only where the primary input hovers (D6).
- While a dialog is busy, Escape is stopped before the browser acts on it (D7).
- `TextLink` gets `--underline-offset` (D9); a row action icon is centred on its label (D10).
- One regression assertion for long names on `/join` (D5); three wording edits in `design-code.md` (D15).

## Clarifications

All answers below are decided by the main agent on the engineer's delegation (unattended run); each is easy to undo. "Look" means: goes under "Engineer must look".

- D1. Busy width (item 1, comments #121/#658): `Button` reserves `busyLabel` by itself while idle, as generated text (`const reserved = reserveLabel ?? busyLabel` for the existing reserve branch; rowAction and busy branches unchanged). `reserveLabel` stays for the password toggle. The duplicate `reserveLabel` in EditorFooter.tsx and AnswerFrame.tsx is removed. Every idle button with a longer busy label gets wider (largest: Set password ru 141 to 197 px). Undo: remove the fallback. Look.
- D2. Start edge (item 2, comment #658 F5), scope: lesson page head actions, "Show lessons", part head actions, "Add item", "Add part", the tree's "Add lesson" and "Hide", the course page's "Assign student". Not: item editors, the student's "Start again", table row actions, mid-row or pager buttons. A class on the GROUP (wrapped lines move too), defined once in Button.module.css.
- D3. Start edge, value: from 64rem minus (`--space-group` + `--border-width`), below 64rem minus `--space-inline` (a full shift puts the box at x -1 at 360 and clips the focus ring). Icon-led buttons keep `--button-icon-inset`, so the shift for them must put the glyph, not the box, on the edge; design.md gives the exact arithmetic. The tree uses minus `--space-adjacent` (plus under the chevrons, label under the names): a second value, because its rows have their own inset (the value is replaced by F6 below). Hover fill and ring extend left into the gutter. Existing design precedent: the dialog close button is pulled into the padding. It departs from "components do not carry outer margins". Look.
- D4. ariaDisabled (item 3): the issue is stale (grid labels already dim, the icon gap is kept, `muted` is a real caller in StudentLessonsPage). The type allows it only for `secondary` and `muted`. The literal `variant?:` union line stays readable for the R27-S2 test. Types only, no scenario.
- D5. overflow-wrap (item 4): already in effect, `body { overflow-wrap: anywhere }` is inherited (probe: an 80-letter name wraps at 360). No CSS change. One regression assertion at 360 on the real `/join` page; if it fails there, the fix belongs to this change.
- D6. Menu (item 5): fill on `:focus-visible`, hover only inside `@media (hover: hover)`; when the pointer rests on another enabled item, the focused item keeps its ring and loses its fill, so one item is filled. The busy item's focus fill follows `:focus-visible` too. Look (design-code wording changes).
- D7. Dialog (item 6): the reopen on the native `close` is already on main (`Dialog.tsx`, `Dialog.test.tsx` "A native close while busy opens the dialog again"). What is left is the moment before it. Fix: while `busy`, a document `keydown` listener (capture) calls `preventDefault()` on Escape, without stopping propagation. Probe: 3 presses give no `cancel` and no `close` in Chromium and WebKit, and Escape works again when idle; focus may be on `<body>`, so the listener is on the document. `closedby="none"` is rejected: supported from Chrome/Edge 134, Firefox 141, Safari 27.3 (2026-12-14), but with it nothing intercepts Android back while busy, so by the HTML standard the browser may go back a page. The `cancel` and `close` handling stays as the fallback (Android back, scripted close).
- D8. The R1-S18 test of PR #865 is not on main. If #865 is merged into main and main reaches this branch before the code gate, its single Escape gets the further presses; otherwise the proof is this change's own R32-S3 test, and the point is written as a note on the PR.
- D9. TextLink (item 7): add `text-underline-offset: var(--underline-offset)`. design-code (Data table) and web-course-students R3 already ask for it.
- D10. Row action icon (comment #862): cause confirmed (2.2 px, `align-self: baseline`). Fix: the researcher's margin rule for `.withIcon.rowAction > .labels` with existing tokens; the label stays on the row's name baseline. Check busy, dangerText and wrapped Russian labels.
- D11. The `reserveLabel` comment (#667): done through D1.
- D12. Left out, each needs an engineer's decision, filed as one follow-up issue: `aria-describedby` for confirmation dialogs (web-content-structure R13-S7 says the delete dialogs have none), muted body text of destructive dialogs (design-code is silent), hover of a quiet control in a hovered row (needs a new hover step in design-code). Look.
- D13. One PR. No ADDED requirement, no token, radius, shadow, dependency or i18n change.
- D14. Spec deltas (MODIFIED, whole requirements copied from main): web-client R29 (text, S1, S2), R32 (S3), R35 (new scenario S7: one filled item), R45 (S4); web-content-structure R20 (S1, S12, S13). Not web-client R2, R15, R43 (PR #863) and not web-teacher-students (PR #868).
- D15. design-code.md gets three wording edits in this PR (Components/Menu, Button roles, States Loading). No token table edit. Look.
- D16. Existing tests change only where D14 changes their scenario (Button.test.tsx R29-S1; lessonMarks.spec.ts R20-S1, S12, S13) or where the type rejects them (Button.test.tsx ariaDisabled cases get `variant="muted"`); same number of assertions or more; a fresh `reviewer` checks that diff in the code phase. Look.
- D17. Shots: the researcher's list (3 full screens, 5 crops), no "full retake" of older sets.

Fix round after `frontend-spec-critic` 1, decided by the main agent on the engineer's delegation:

- F1. `.startEdge` goes on the `.picker` container itself, with no wrapper around the trigger; web-content-items R2-S7 stays as written. R21-S1 ("left-aligned") is not edited.
- F2. Both menu fills come before `.action:active`, so the pressed fill stays visible.
- F3. R35-S7 gets a run with the logout held, tested on the real Profile menu.
- F4. The wrap clause leaves R20-S12; the class-on-the-group rule stays in design.md.
- F5. The texts of web-client R35 and web-content-structure R20 get one SHALL sentence each.
- F6. The tree value (replaces D3's `--space-adjacent`) is `calc(var(--row-action-size) / 2 - var(--space-group) - var(--icon-size) / 2 + var(--button-icon-inset) - var(--border-width))`: -4px with a fine pointer, +2px on touch from 64rem.
- F7. Two more crops (the busy Log out item, a busy row action), 7 crops with D17's 5.

Decided in the code phase by the main agent's orchestrator on the engineer's delegation:

- C1. `BuilderHeader.module.css`: below 64rem the head row's shift comes out of its own padding, because a negative margin put its box off screen (design decision 2).
- C2. Admin rows get 2.2px taller with the centred row icon (D10). Accepted: moving only the icon up would leave icon and label off the centre of the hover fill. Undo: remove the row icon rule.
- C3. The R1-S18 test of PR #865 is not on this branch (D8); the proof is this change's R32-S3 test.
- C4. The changed existing tests were checked by a fresh `reviewer` (round 1): none weakened; one stale test title corrected.

## Research

- `frontend-researcher` 1 (the seven items and the issue's comments): all fit one PR with no new requirement or token; `overflow-wrap` and the dialog reopen are already true in the code; three comment candidates stay out (D12).
- A `researcher` on `closedby`, and the main agent's probe (Chromium 156, WebKit 27.2): D7.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R29 (one width idle and busy; S1, S2), R32 (S3: repeated Escape while busy), R35 (text and new S7: one filled menu item, the pressed fill), R45 (S4, and the "renders as before" sentence, which now also excludes a `busyLabel`). No added requirement.
- `web-content-structure`: R20 (text, S1, S12, S13: the start edge).

## Out of scope

- The D12 points (one follow-up issue).
- Item editors, the student's "Start again", table row actions, mid-row and pager buttons (D2).
- web-client R2, R15, R43 (PR #863), web-teacher-students (PR #868).

## Impact

`frontend/src/ui` (`Button`, `ButtonRow`, `BuilderHeader`, `PartOutline`, `ItemPicker`, `LessonTree`, `Menu`, `Dialog`, `TextLink`, `EditorFooter`, `AnswerFrame`, `ErrorWithRetry`), `pages/CoursePage.tsx`, Vitest and Playwright tests, `.agents/design/design-code.md`. No backend, API, migration, i18n key, token or dependency change.
