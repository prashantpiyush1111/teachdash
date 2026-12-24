# Design

## Context

See proposal.md, "Why". All points are on the lesson page: `frontend/src/pages/LessonPage.tsx` (LP below), with `ItemDialogs.tsx` (D) and `ui/LessonTree.module.css` (F4). Focus is set through `pendingFocus`, a callback run after the render that follows an answer. `ui/focusUnmoved.ts` answers whether focus is nowhere, on `<body>`, on `<main>` or on the given button.

## Goals / Non-Goals

**Goals:**
- Each point of proposal.md fixed in place, with a test per new or edited behaviour.

**Non-Goals:**
- Any change to the reveal rule (#947), to neighbour focus on list answers (#953), or to the delete-404 handling of a selected item.
- No new dependency, no Flyway migration.

## Decisions

Line numbers are not given: #595 and others edit LP too.

1. **K.** Cause: `onPartGone` calls `dropSelectionOf(goneId, true)`, which keeps only an edited draft, so a saved item's `?item` and typed text go. Fix: in the rename call only, after `dropGone`, call `keepGoneOfPart(goneId, parts)` (the list as it was) and drop the selection only when it returns false. The delete call stays.
   Risk: `focusAfterGone` (inside `dropGone`) and `enterGone` both set the pending focus; keeping after dropping makes "Close item" win. The test asserts focus.
2. **B1.** Cause: the last `pendingFocus.set` of `onMove` and the callback of `focusAfterGone` focus without a check (`onMoveItem` has one). Fix: both callbacks return when the teacher moved focus. They read it only there, when the callback runs (after the render it waits for), using `focusUnmoved`. "Moved" means an element still in the page that is not disabled, not the pressed button, not `<body>`, not `<main>`.
   Where it differs from R: a part's pressed "Up" or "Down" is still connected, so `onMove` passes it to `focusUnmoved`; `focusAfterGone` has no pressed button left and passes `null`. `focusUnmoved` counts a disabled focused element as moved, so both callbacks also treat `document.activeElement` matching `:disabled` as not moved.
   No focus is noted before the new order renders: React gives focus back to a still-connected element that its commit blurred, and a focus the teacher moves while the list request is held must count (R11-S15, fourth run).
   Risk: a guard that is too wide leaves focus on `<body>` after a delete dialog closes; `<body>` and removed elements stay "not moved" (R11-S11, R12-S3 to S7 tests re-run).
3. **B4.** Cause: the `useItems` callback calls `reloadPartsFor(partId, false)`, so a focused head button of the part goes with it. Fix: in `reloadPartsFor`, when the list without the part has arrived and before the render that removes it, move focus if it is then inside that part's `[data-part-id]`. So focus moved onto the part while the list is read counts too.
4. **B2.** Cause: `retryList` checks only `listRetrying`; its `reloadParts` supersedes the reload of a create answered 404, which then reads `'stale'` and shows a generic error in the picker. A first items load holds no guard, and its 404 reads the list too. Fix: `retryList` returns early while `items.busy()` or while `reloadPartsFor` awaits the parts list (counted in a ref). The button is not disabled, as for other ignored presses. The read that ran under the ignored press removes the alert with the focused button: `reloadPartsFor` then gives that focus to "Add part", unless a leaving part already sets a focus target.
5. **R.** Cause: `retry`, `retryItems` and `retryList` sample `document.activeElement` at the press only. Fix: keep that sample and keep the button element, and let the pending focus callback decide, after the render, with `focusMoved(button)` of decision 2: a control the teacher moved to that leaves with that render reads as `<body>` and counts as not moved. Targets are unchanged. The element is taken at the press because the ref is empty once the button is gone.
6. **C1, H.** Cause: `showGone` does not clear `deletingItem` or `discarding`; `load()` on a 404 only sets `gone`. Fix: one `closeDialogs()` (the creating, renaming, deleting, lesson dialogs, `lessonDialog`, `deletingItem`, `discarding`) used by `showGone` and by `load()` when missing or when the lessons list no longer holds this lesson; `load()` then gives the `h1` the focus only when it closed a dialog, read at the answer through a ref, since `load()` may predate the dialog; a first load that finds the lesson gone moves no focus it did not move before, and the existing not-found effect covers focus left on `<body>`.
   The item delete dialog can now close while its `DELETE` runs: once the not-found state shows, `deleteOpenItem` ignores the late answer (204 or 404) as the lesson dialogs do, releasing the guard, with no "Item deleted." The part dialogs' late callbacks are unchanged.
   `showGone` keeps the parts and items, so the unsaved draft would keep the leave guard. The typed text is already gone from the screen: the page registers no leave guard while `notFound` (no dialog on a rail link, no `beforeunload` prompt).
   Risk: a closing dialog returns focus to a removed opener; the tests assert focus on the `h1`.
7. **N.** Cause: `parts.length === 0` renders `parts.empty` whatever `listError` says. Fix: render nothing there while `listError`. The tree is unchanged.
8. **E.** Cause: `selectItem`, `openDraft` and `pickType` replace the history entry from 64rem with no state. Fix: pass `state: withoutMarker(location.state)` in those three replaces (the latest location where the call follows an await).
   Risk: keeping the item marker would make the back button go one entry too far (web-content-items R1-S36); `withoutMarker` strips it. State written for another account keeps its own user id and stays ignored (R9-S42).
9. **F.** Cause: `onLessonRenamed` only sets `status`, and the visible `StatusMessage` is not rendered while the editor view is shown. Fix: the head's "Rename" sets `announcement` to `''`, so the region exists first. `onLessonRenamed` reads whether the editor view is shown when the answer arrives (through a ref, not the submit render's value): in the editor view `announcement` gets `lessons.renamed` and no `status` is set, so no visible line appears later in the outline; otherwise it sets `status` as today.
10. **F4.** Cause: `.lessonLink, .partLink` have `padding-inline` only. Fix: `padding-block: var(--space-adjacent)` on `.partLink`; `min-block-size` stays.
    Risk: the marked and unmarked heights and the bar change on wrapped titles; R19-S19 e2e is re-run.
11. **D.** Cause: `DeleteItemDialog` replaces every failure with a plain `Error`, so `useSubmit` shows `errors.generic`, while the lesson and part dialogs show the translation of the code. Fix: remove that wrapper and update the file's comment.

## Risks / Trade-offs

- [`design-code.md` says part rows "are `--row-action-size` high"] → a wrapped row is taller (decision 5 of the proposal). The PR lists under "Decisions to check" the edit in the last comment of #816: in Components/Tree (lesson tree) replace "part rows are `--row-action-size` high" with "part rows are at least `--row-action-size` high, with `--space-adjacent` above and below a wrapped name".

## Migration Plan

None: deployed with the frontend. Rollback is a revert.

## Tests

| Scenario | File | Level |
|---|---|---|
| web-content-structure/R9-S5 (moved-focus run), R11-S15, R12-S10, R12-S11, R12-S12 | `frontend/src/pages/LessonPage.test.tsx` | unit |
| web-content-structure/R9-S43, R20-S27 (status), R20-S30, R20-S31 | `frontend/src/pages/LessonPageActions.test.tsx` | unit |
| web-content-structure/R19-S20 | `frontend/e2e/lessonMarks.spec.ts` | e2e (geometry) |
| web-content-items/R1-S6 (moved-focus run), R1-S38 (head focus), R1-S42 | `frontend/src/pages/LessonPage.test.tsx` | unit |
| web-content-items/R3-S20 | `frontend/src/pages/ItemDialogs.test.tsx`, `frontend/e2e/items.spec.ts` | unit, e2e |

The new condition in web-content-items/R3-S12 and R3-S22 is the same handler as R1-S6 (`retryItems`) and is proven by its moved-focus run; R11-S5's and R11-S10's new notes are proven by R1-S42 and R11-S15.

## Existing tests this change edits

All three assert the old text of the item delete banner (decision 3 of the proposal). No assertion is dropped.

- `ItemDialogs.test.tsx`, "[web-content-items/R3-S20] A failure stays in the dialog…": `en.errors.generic` becomes `en.errors.INTERNAL_ERROR`.
- Same file, "[web-content-structure/R14-S2] Delete pressed in the item dialog while the count loads, and the delete fails": the stand-in's `ApiError` gets the message `en.errors.INTERNAL_ERROR` (the client translates it before it reaches the dialog), and the assertion expects it.
- `frontend/e2e/items.spec.ts`, "[web-content-items/R3-S20] The dialog is locked…": one assertion, `en.errors.generic` becomes `en.errors.INTERNAL_ERROR`. PRs #940 and #932 edit this file, so nothing else in it changes.

The other edits of existing tests only add: the R20-S27 test of `LessonPageActions.test.tsx` gains an assertion on the hidden status region, and that file's `open()` helper takes an optional item-type registry and history state, its probe also recording the navigation type.

## UI design

### Screens touched

- `/teacher/courses/{courseId}/lessons/{lessonId}`: outline, lesson tree, editor pane, item delete dialog.

### Layout (desktop and 360 px)

Unchanged, but wrapped tree part links (from 64rem) are taller by `--space-adjacent` above and below. No tree on phones.

### States per screen (empty, error, loading, disabled, success)

- Empty: the "no parts" text is not shown while the parts list load error shows.
- Error: list error unchanged apart from that; the item delete banner shows the code's text; the gone state also after a part rename 404 with an edited item; not-found closes open dialogs and asks nothing on leave.
- Loading, disabled: unchanged; the list's "Try again" is ignored, not disabled, during an item request or the list read after an items 404.
- Success: a lesson rename in the phone editor view is announced in the hidden status region.

### Copy (i18n keys and text)

No new or changed string. Reused: `errors.INTERNAL_ERROR` and the other code texts in the item delete dialog, `lessons.renamed` in the hidden region.

### A11y (focus order, keyboard, aria-*)

Focus order unchanged. Focus is never taken from an element the teacher moved to and never left on `<body>`. The rename announcement uses the existing hidden `role="status"` region.

### Components and tokens (reused or new)

Reused: `StatusMessage`, `LiveStatus`, `ErrorWithRetry`, the gone state of the editor pane. Token `--space-adjacent`. No new token or component.

### Visual plan per screen and state

Only visible changes; the behaviour-only fixes reuse today's states. Density unchanged.

- Lesson page, list error with no parts, desktop and 360: primary the error alert with "Try again" (`ErrorWithRetry`, secondary button); secondary "Add part" (quiet); no empty text. Layout unchanged.
- Lesson tree, wrapped part link, from 64rem: `padding-block: var(--space-adjacent)` on the part link; minimum height stays `--row-action-size`; single-line rows do not change. Current part: 600, `--color-text`, 3px `--color-accent` bar over the full link height. Ring `--color-focus-ring`, inset as today.
- Item delete dialog, failed: body and count line as today; danger banner (`--color-danger-background`/`-text`) with the code's translated text; "Keep item" first, danger "Delete item" focused. Same at 360 (buttons stacked).
- Gone state after a part rename 404, 64rem and up and the 360 editor view: existing danger banner and secondary "Close item"; typed title and text kept; above the list the existing "This part no longer exists" alert.
- Phone editor view after a lesson rename: no visual change. The title bar shows the new name.

### Live-check items

- `/teacher/courses/<c>/lessons/<l>`, teacher, `ru`, 1280: a long Russian part name in the tree, keyboard focus and hover on it (other locale, not shot).
- Same route, teacher, `en`, 360: last part deleted with the parts reload blocked: alert, no empty text, "Add part" (phone width).
- Same route `?item=<i>`, teacher, `en`, 1024 narrowed to 360 with the rename dialog open, VoiceOver: "Lesson renamed to …" is heard (screen reader, not shootable).
- Same route `?item=<i>`, teacher, `ru`, 360: dirty item, part removed in another tab, rename it from a second width: gone state (two-tab sequence, phone).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`... menu items, tree lesson names, tree parts and picker items by `calc(-1 * var(--border-width-strong))` (-2px)." (`design-code.md#States`)
- "Error: ... A form-level error is a banner." "Empty: text that says what is missing and, where there is one, a `src/ui/` action." (`design-code.md#States`)
- "A banner fills its column or container, also when it has a retry; the retry button sits below it at its own width. Error banners are `role=\"alert\"`, success and neutral banners are `role=\"status\"`." (`design-code.md#Components/Banner`)
- "The safe choice comes first... First focus skips the head close button and goes to the first field, or to the safe choice." (`design-code.md#Components/Dialog`)
- "Parts: a list indented by `--tree-indent`... part names start where the lesson name starts; part rows are `--row-action-size` high, muted `--text-small`... The current part is text colour, 600, with a 3px accent bar over the guide line (`aria-current`)." (`design-code.md#Components/Tree (lesson tree)`)
- "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element... nothing is restored to a control that has left the page, and nothing is restored when the person moved focus to another control during the request. When the pressed control disappears, focus moves to a named target, never to `<body>`." (`design-code.md#Accessibility`)
- "Space by role: `--space-adjacent` inside a thing, `--space-inline` between siblings on a line, `--space-group` inside a group." (`design-code.md#Space and shape`)
- "At 360 every page fits without horizontal scroll." "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping... not by truncating." (`design-code.md#Layout and screens`)
- "Copy is neutral, in the second person, with no apologies. A message says what happened and how to fix it." (`project-rules.md#Resolved conflicts`, C10)
- "All colours, fonts, sizes, spacing, radii and shadows are tokens"; "pages in `frontend/src/pages/` import no CSS and set no `className`." (`project-rules.md#Base rules`)
- "Buttons never touch fields, cards or each other." (`project-rules.md#Base rules`)
- "work kept when something fails (no wiped form)." (`critique-rubric.md#Nielsen's 10 heuristics`)
- "Async updates (toasts, validation) need `aria-live=\"polite\"`." (`checklist.md#Rules`)
- "Are body lines shorter than about 80 characters" and "Does text keep AA contrast on its background in every state shown." (`visual-criteria.md#3. Type scale`, `#4. Colour roles`)

### Shot list

Desktop 1280x800. No full screens: no screen's layout changes.

- Crop, before and after: lesson tree with a wrapped part link, focused and current, and a second wrapped link, not current, hovered (the only look change).
- Crop, before and after: outline with the list error and no parts.
- Crop, before and after: item delete dialog after a 500 with `INTERNAL_ERROR`.
- Crop, after only: editor pane gone state after a part rename 404 (existing look, proves the state).
