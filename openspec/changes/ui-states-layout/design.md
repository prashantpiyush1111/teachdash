# Design

## Context

See proposal.md for the motivation and the decisions. Paths are under `frontend/` unless they start with `.agents/`. Frontend only: no backend, logging, data or access change. `en` and `ru` are both covered; no new dependency and no Flyway migration.

## Goals / Non-Goals

- Goals: items 1-6 of #567 and the delete dialogs' still buttons.
- Non-goals: a new token or i18n key; skeletons; a change to any other dialog's height.

## Decisions

1. **Retry banner width.** `src/ui/ErrorWithRetry.module.css`: drop `align-items: flex-start` from `.box`, add `align-self: stretch` to `.box`, and `.box > button { align-self: flex-start }`. `align-self` is needed where the parent has `align-items: flex-start`: `ui/Panel.module.css` (`pages/JoinLinkPanel.tsx`; without it the banner stays 291 px in a 640 px panel) and `ui/ItemRows.module.css` `.body` (the item reload notice of `pages/LessonPage.tsx`). Every page column is already capped, so no banner becomes too wide. Alternative: a `width` prop per site (rejected: one rule covers all).
2. **Assign dialog.** `src/pages/AssignStudentDialog.tsx`:
   - For phases `loading`, `ready` and `error` the body renders one slot that keeps the field's height: a new `src/ui/FieldSpace.tsx` with its CSS module (pages import no CSS), a flex column with `min-block-size: max(1lh + var(--space-adjacent) + var(--control-height), 2lh + 2 * var(--space-group))` (the field, or a two-line banner, which is 3.2 px taller at 360; the field sits at the bottom of the space; Clarification 19) and `margin: 0 0 var(--space-block)`. It zeroes its child's margin, with a selector that beats the child's own class (the field's and the text's bottom margins do not collapse through a flex box, which would double the gap to 40 px); the slot's own margin collapses with the foot's top margin, so the gap to the foot stays 20 px, as today. It holds "Loading…", the `Select`, or the danger `StatusMessage`. `none` and `all` render no slot.
   - The `error` phase no longer uses `ErrorWithRetry`. "Try again" is a secondary `Button` in `DialogActions` after "Cancel", where "Assign" stands, with `ariaDisabled={retrying}`, `ref={retryRef}` and presses ignored while retrying.
   - "Assign" and "Try again" have **distinct React keys**: otherwise React may reuse the retry's DOM button as "Assign" after a success, and focus would stay on it instead of moving to the select (R1-S10).
   - The existing focus effects stay; `retryRef` now points at the foot button.
   - Alternatives: keep "Try again" under the banner and reserve the error's height (rejected: 40-63 px of blank in every state, and the stacked foot still moves at 360); keep a disabled "Assign" in the error foot (rejected: contradicts R1-S10).
3. **`reserveCount`.** `src/ui/PageHeader.tsx` gets `reserveCount?: boolean`. When it is set and there is no `count`, the `.rest` wrapper renders an `aria-hidden` placeholder span with the count's styles, whose text is CSS generated content (`'00'`) with `visibility: hidden`, so there is no DOM text. From 64rem the placeholder is `display: none`. A sample with a width, not an empty line, is needed because on `/teacher/students` the count shares a row with the action: the action must wrap while loading as it will with the count. `AdminTeacherPage.tsx` passes `reserveCount={!notFound}`; `StudentsPage.tsx` passes `reserveCount` and nothing else changes there. Alternative: a full-width blank line (rejected: in `en` at 360 the count sits beside the action, so the header would shrink on arrival).
4. **Delete count line.** `src/ui/Text.tsx` gets a `reserve?: string` for the `live` form: a grid wrapper with `data-reserve`, whose `::after` shows `content: attr(data-reserve)` with `visibility: hidden`, in the same grid cell as the status region (the `Panel` `reserve` pattern). The pseudo-element has the paragraph's type and `text-wrap: pretty`, with no padding. The margin moves to the wrapper (`margin: 0 0 var(--space-block)`) and the paragraph inside it has `margin: 0` (as `Panel`'s `.reserve > p`): a paragraph margin does not collapse through the grid and would make the gap to the buttons 40 px; the wrapper's margin collapses with the foot's, so it stays 20 px, as today. `src/pages/DeleteImpactLine.tsx` passes `t(pluralKey, { count: 88 })`: 88 takes the `_many` form in `ru`, the longest of its plural forms, so the reserve holds in `ru`; in `en` it takes `_other`. The copy is outside the status region, so the region keeps no child at n = 0 and nothing extra is announced. It lives in the shared part, so #651 inherits it. Alternatives: `min-block-size: 2lh` (rejected: three lines at 320 px or zoom); one line (rejected: the buttons still move for a count of 1 or more).
5. **`content-visibility`.** In `src/ui/DataTable.module.css`, inside `@media (max-width: 63.999rem)`: `.row { content-visibility: auto; contain-intrinsic-size: auto calc(2 * var(--control-height)); }`. `.row` is a data row only; the header row and follow rows have their own classes. A CSS comment says that the rule stays inside the media query (rows are subgrids from 64rem) and that nothing in a row may rely on overflowing it (menu, tooltip, picker). The accessibility of skipped rows is not measured (see "Risks"). Alternatives: all widths with fixed tracks (large, changes R38 and R40); a wrapper per block of rows (breaks the same way); not at all (rejected: it gives a gain below 64rem).
6. **`design-code.md` wording**, exact text:
   - "States", in the Loading bullet, replace "Page loading is the text "Loading…" in the page body, with the layout space kept: no spinner or skeleton until lists are real." with: "Page loading is the text "Loading…" in the page body, with no spinner or skeleton until lists are real. A list of unknown height reserves no space: the content grows downward. Space is reserved for what has a known height (a page header's action and count, a dialog's field, a delete dialog's count line)."
   - "Components / Banner", add: "A banner fills its column or container, also when it has a retry; the retry button sits below it at its own width."
   - "Components / Page header", add: "A page whose count or action arrives after loading keeps its line below `64rem`, so its arrival moves nothing."
   - "Components / Dialog", add: "A dialog whose body is one loaded field keeps its height between loading, ready and load error: its body keeps the height of the field or of a two-line banner, whichever is taller, and a load error's "Try again" takes the primary's place in the foot. A delete dialog keeps the count line's height in every state, so its buttons never move."
   - "Components / Data table", new bullet: "Long lists: below `64rem` data rows (not follow rows) use `content-visibility: auto` with a remembered size (first guess two `--control-height`). From `64rem` rows render in full, an exception to `checklist.md` (lists above 50 items): the rows are subgrids of the table, and containment would stop that and break the columns. Nothing in a row may rely on overflowing it (menu, tooltip, picker)."

## Tests

Existing tests that change:

- `src/pages/CourseStudents.test.tsx`, R1-S10: the load-error button order `['', tryAgain, cancel]` becomes `['', cancel, tryAgain]` (decision 2; the scenario changes with it). No other assertion changes.

Existing tests that must stay green unchanged: R13-S5 (`childNodes` length 0) in the lesson, part and item dialog tests and `useDeleteImpact.test.tsx`; `PageHeader.test.tsx` R42-S1; `AdminTeacherPage.test.tsx` R7-S5 and R7-S8 (the placeholder adds no text); `dataTable.spec.ts` R42-S2 to S4; `courseStudentsFit.spec.ts` R2-S2.

New: Playwright geometry assertions (jsdom cannot measure) for R31-S12, R42-S5, R7-S5/S8, R1-S10, R13-S2/S5/S6, and the untagged `content-visibility` test (at 360 a 100-row table has `content-visibility: auto` on data rows, all 100 data rows are found by role and the last row's name and button by their accessible names before any scroll, `focus()` on a far row's button leaves it in view, no horizontal scroll; at 1280 the rows are `visible` and subgrid columns align).

Gaps kept as today, each 20 px (`--space-block`): in the assign dialog from the bottom of the field's space to the first foot button in loading, ready and load error, and from the select itself to that button when ready; in the delete dialogs from the bottom of the reserved line area to the first button in every state.

The assign dialog's test runs in `en` and `ru` and compares the dialog's height and the top of the title and of each foot button, not their left edges. R1-S10's failed retry is a Vitest case in `src/pages/CourseStudents.test.tsx`.

## Banner re-check list

"Assert" is a Playwright width assertion (R31-S12 unless said), "shot" is in the shot list, "live" is a live-check item.

| Site (issue and comments) | How checked |
|---|---|
| Admin `/admin`, load error | assert |
| Course `/teacher/courses/c`, load error | assert, shot 2 |
| Cabinet `/student`, load error | assert |
| Assign student dialog, load error | assert (R1-S10, the banner fills the body), shot 5 |
| Student course `/student/courses/c`, load error | assert, shot 3 |
| Teacher course not-found | assert: same width as the course load error |
| Admin teacher not-found | assert: same width as the admin teacher load error |
| Join-link panel, load error | assert, shot 4 |
| `/teacher`, success banner over a failed reload | assert |
| `/teacher/students`, two banners over each other | assert (row action error), shot 1 (link box above the load error), live |
| Student lesson page: load error | assert |
| Student lesson page: answers read failed, re-read failed | live |
| Teacher lesson preview: page load error | assert |
| Teacher lesson preview: part items error | live |
| Teacher results page, load error | assert |
| Lesson page: part items error, item reload notice | live |
| Lesson page: parts load error | live |
| `/set-password/<token>` and `/join/<token>`: startup error | live |
| `/join/<token>`: join check failure | live |
| `/student/teachers`, load error | live |
| Course page: students section load error | live |
| Forms: languages load error | live |

## Engineer points

Neither file is edited in this change.

- `visual-criteria.md#6. Density` ("loading states keep the layout steady, with no jumps") reads against item 5, which reserves nothing for a list of unknown height. `design-code.md` ranks above it.
- `checklist.md` Performance ("`content-visibility: auto` on the rows, or paging" above 50 items) is met only below 64rem. `design-code.md` records the exception.

## Risks / Trade-offs

- [React reuses "Try again" as "Assign"] -> distinct keys (decision 2).
- [A `ru` load-error banner of three lines (320 px or zoom) is taller than the field] -> accepted; the floor is 360 px (`web-client` R7).
- [The count line's reserve is sized with 88] -> a three-digit count is one character longer and could add a line at a rare width; accepted.
- [The header placeholder is sized with `00`] -> on `/teacher/students` a one-digit count at about 320 px could wrap differently; accepted, 360 px is checked.
- [Full-width banner CSS cannot be proven in jsdom] -> Playwright width assertions, the join-link panel included.
- [`content-visibility` moved out of the media query later] -> the 1280 Playwright check.
- [A future menu or tooltip in a row is clipped; a future `scrollIntoView` on a row can stop short in WebKit] -> CSS comment; use `focus()`. Old Safari (before the fix of WebKit bug 283846) can miss skipped rows in find in page.
- [The scrollbar thumb shifts a little on the first scroll] -> accepted.
- [A screen reader may not reach the cells of skipped rows until they are near the viewport (inferred, not measured; a by-role test reads the DOM, not the platform tree)] -> VoiceOver live item; undo: remove the two declarations.
- [At 1280 "Cancel" shifts sideways when the assign dialog's load fails, since "Try again" and "Assign" differ in width] -> accepted (decision 18 of the proposal).
- [PR #868 and PR #878 edit `StudentsPage.tsx` and #863 edits `design-code.md`] -> whichever merges second merges `main` in.

## Migration Plan

A frontend deploy; rollback is a revert.

## UI design

### Screens touched

Every page state with "Try again"; the assign student dialog of the course page; the lesson, part and item delete dialogs; the admin teacher page and `/teacher/students` headers; every `DataTable` below 64rem.

This replaces the "no reserve" of the assign dialog in the archived plan `openspec/changes/archive/2026-12-10-ui-course-assign/design.md`: the dialog now keeps the field's height.

### Layout (desktop and 360 px)

- Retry banners: as wide as the column; the button below at its own width, left edges aligned.
- Assign dialog (448 px wide, 336 at 360): body of one field's height; foot right-aligned, stacked at 360, safe choice first.
  ```
  loading            ready              load error
  | Loading…       | | Student        | | [! could not be loaded ] |
  |                | | [ Choose…    ] | |                          |
  | Cancel  Assign | | Cancel  Assign | | Cancel       Try again   |
  ```
- Delete dialogs: the count line's area is always as tall as the count sentence.
- Headers: below 64rem the count's line is kept until the count arrives.

### States per screen

| Screen | Empty | Error | Loading | Disabled | Success |
|---|---|---|---|---|---|
| Retry banners | unchanged | full-width banner, button below | unchanged | pending retry as today | unchanged |
| Assign dialog | none/all as today | banner in the field's space, "Try again" in the foot | "Loading…" in the field's space | "Assign" disabled while loading; "Try again" `aria-disabled` while retrying | unchanged |
| Delete dialogs | n = 0: blank space | failure line, space kept | "Counting students…", space kept | delete stays enabled | count sentence |
| Headers | unchanged | count line kept below 64rem; not-found: none | count line kept below 64rem | unchanged | count in the kept line |
| Data tables | unchanged | unchanged | unchanged | unchanged | rows out of view render when near (below 64rem) |

### Copy

No new or changed i18n key or text.

### A11y

- Assign dialog: Tab order on the load error is Close, Cancel, Try again; first focus stays on "Cancel"; a failed first load with focus lost puts it on "Try again"; a successful retry puts it on the select.
- Delete dialogs: one polite status region from the first frame, as before; the hidden copy is generated content with `visibility: hidden`, not in the accessibility tree; n = 0 announces nothing.
- Header: the placeholder is `aria-hidden` and has no DOM text.
- Data rows keep their roles and names. Whether a screen reader reaches the cells of rows far out of view is inferred, not measured (see "Risks").

### Components and tokens

Reused: `StatusMessage`, `ErrorWithRetry`, `Button`, `Dialog`, `Select`, `Text`, `PageHeader`, `DataTable`. New: `FieldSpace` (layout only). No new token.

### Visual plan

Common: no new token, no new i18n key. Density unchanged except the reserves named.

**Retry banners (every page state with "Try again"), 1280 and 360**
- Hierarchy: the danger banner first, then the retry button (primary or secondary as today), left edge aligned.
- Layout: banner = column width, equal to the page's other banners; button at its own width, `--space-block` below; also in the join-link panel and the item reload notice.

**Assign dialog: loading, ready, load error**
- Hierarchy: title, then body (field / "Loading…" / banner), then foot; "Assign" is the only primary.
- Layout: body keeps the field (`1lh + --space-adjacent + --control-height`) or a two-line banner (`2lh + 2 * --space-group`), whichever is taller, then `--space-block` (20 px, as today) to the foot. Loading: muted "Loading…" at the top. Error: danger banner at full width.
- Foot: loading "Cancel", "Assign" (disabled); ready "Cancel", "Assign"; load error "Cancel", secondary "Try again" (busy: `aria-disabled`, keeps focus). Stacked at 360, safe choice first. The buttons' top stays; at 1280 "Cancel" may shift sideways.
- Other states (none, all, submit error, gone): as today.

**Delete dialogs (lesson, part, item): counting, count, 0, failed**
- Hierarchy: title, body, muted count line, buttons; danger fill on the confirm only.
- Layout: the line area is always as tall as the count sentence, then `--space-block` (20 px, as today) to the buttons; 0 shows it blank; buttons stacked at 360, Keep above Delete, never moving.

**Admin teacher page and `/teacher/students` header: loading, load error, loaded**
- Hierarchy: title, muted count, action.
- Layout: below 64rem one count line is kept (blank) until the count arrives; from 64rem no change. Not-found: no reserve.

**Data tables, below 64rem, loaded**
- Hierarchy, layout, density, tokens: unchanged; rows out of view are not rendered until near (size guess `2 * --control-height`, no new token).

**Data tables, 64rem and up**
- No change.

### Live-check items

- `/teacher/students` (teacher, `ru`, 360): add a student with the list reload failing, then press "Copy": the link box, with its success banner inside, stands over the load error; box and error banner have equal widths, the success banner fills the box, "Try again" has its own width. Not a shot: phone width.
- `/set-password/<token>` and `/join/<token>` with the startup request failing (signed out, `ru`, 360 and 1280): the banner fills the form column, the button has its own width. Not a shot: same component.
- `/join/<token>` with the join check failing (signed out, `en`, 360): the same. Not a shot: same component.
- `/student/teachers` load error (student, `ru`, 360): the same. Not a shot: same component.
- `/teacher/courses/c` with only the students request failing (teacher, `en`, 1280): the section's banner fills the column. Not a shot: same component.
- `/teacher/courses/c/lessons/l` with the parts request failing (teacher, `en`, 1280 and 360): full column width. Not a shot: same component.
- `/profile` and the "Add student" dialog with the languages request failing (teacher, `ru`, 360): the banner fills the form, the button has its own width. Not a shot: same component.
- `/teacher/courses/c` with over 50 lessons, below 64rem, with VoiceOver (iOS Safari, or macOS Safari narrowed; teacher): moving by rows from the top reaches the name, cells and actions of the last row. Not a shot: screen reader only.
- `/teacher/courses/c/lessons/l` (teacher, `en`, 1280 and 360): part items load error and reload failure after an add: full outline width. Not a shot: same component.
- `/student/courses/c/lessons/l` (student, `ru`, 360): answers read failed and result re-read failed blocks. Not a shot: same component, hard state.
- `/teacher/courses/c/lessons/l/preview` (teacher, `en`, 1280): page and part error. Not a shot: same component.
- `/teacher/courses/c` assign dialog (teacher, `ru`, 360; `en`, 320 and 200% zoom): the dialog's height and the top of the title and of the foot buttons stay across loading, ready and error. Not a shot: phone width.
- Delete lesson / part / item (teacher, `ru`, 360, slow network, a count of 0 and of 2): buttons do not move. Not a shot: phone width, transition.
- `/admin/teachers/<id>` (admin, `ru`, 360, slow network) and `/teacher/students` (teacher, `ru`, 360): table does not jump when the count arrives. Not a shot: phone only; covered by Playwright geometry.
- The same transitions on iOS Safari (any role, 360): WebKit not measured.
- `/teacher/courses/c` with over 50 lessons (teacher, `en` and `ru`, 360): scroll to the end, Move up / Down and Delete on a far row keep it in view with focus. Not a shot: no visible change.
- `/teacher/courses/c/students/s` (teacher, 360, over 50 lessons): Open / Close on a far row keeps place and focus. Not a shot: same.
- The same two on iOS Safari, and find in page there. Not a shot: device only.
- `/teacher/students` (teacher, 360): password reset link box under a far row shows whole, focus ring unclipped. Not a shot: no visible change.

### Shot list

1280x800. Phone-only behaviour (header reserve) has no shot: the role keeps shots desktop-only; a Playwright assertion at 360 proves it. `content-visibility` applies only below 64rem and changes no pixel at 1280x800.

Full screens:

1. `/teacher/students` with the link box's success banner and a load error (before and after): main banner-width proof. Add a student while the list reload fails (the box then stands above the error), then press "Copy" (clipboard permission granted).
2. `/teacher/courses/c` load error (after): common retry page.
3. `/student/courses/c` load error (after): student layout, the wider 704 column.

Crops:

4. Join-link panel load error (before and after): the separate CSS case.
5. Assign dialog load error (before and after), loading, ready and the pending retry (`aria-disabled` "Try again" in the foot) (after): same height.
6. Lesson delete dialog with count 0 (before and after), and "Counting students…", count 3 and the failed count (after): equal height after.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- "Page loading is the text "Loading…" in the page body, with the layout space kept: no spinner or skeleton until lists are real." `design-code.md#States` (this change rewords it)
- "Disabled: ... One exception, the focus-keeping pending retry ("Try again" while its retry runs): `aria-disabled="true"` and no native `disabled` ... no `aria-busy`." `design-code.md#States`
- "Loading (a request in flight): the button is disabled, its label becomes the progressive form ..., `aria-busy="true"`, and its width does not change" `design-code.md#States`
- "A form-level error is a banner." / "Empty: text that says what is missing" `design-code.md#States`
- "A block with the tone's fill and text, padding `--space-group`, `--radius`, icon at `--icon-size` and text side by side, no shadow. Error banners are `role="alert"`; success and neutral banners are `role="status"`." `design-code.md#Components/Banner`
- "Head: the title (h2) and a close icon button ...; body; foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first ... First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields." `design-code.md#Components/Dialog`
- "A flex row: the title and the count (muted) on the left, the page action on the right, `--space-block` below. ... Below `64rem` the action sits under the title bar next to the count and wraps under it when long." `design-code.md#Components/Page header`
- "Primary: accent fill ...; one primary per group. Secondary: surface fill, control border. ... Danger: ... only for the destructive confirmation inside a dialog." `design-code.md#Buttons, icons and tooltips/Button roles`
- "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons...)." "Parents lay children out with `gap`; components do not carry outer margins." `design-code.md#Space and shape`
- "At 360 every page fits without horizontal scroll" / "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths ..., not by truncating." `design-code.md#Layout and screens`
- "When the pressed control disappears, focus moves to a named target, never to `<body>`" / "A pending request keeps the dialog open." `design-code.md#Accessibility`
- "All colours, fonts, sizes, spacing, radii and shadows are tokens"; "CSS has no raw colours and no raw px or rem lengths"; "pages in `frontend/src/pages/` import no CSS and set no `className`". `project-rules.md#Base rules`
- "Reuse an existing token first; add a new token only when none fits" (C3). `project-rules.md#Resolved conflicts`
- "Are labels, inputs and their messages aligned the same way on every form?" `visual-criteria.md#5. Alignment`
- "Do empty, loading and error states keep the layout steady, with no jumps?" `visual-criteria.md#6. Density`
- "Async updates (toasts, validation) need `aria-live="polite"`" `checklist.md#Rules`
- "Every control needs fitting default, hover, focus, active, disabled, loading, error and success behaviour." `visual-passes.md#Polish`
- "Put the safe choice first: focus moves to the first button." `refactoring-ui-patterns.md#Dialogs`
- "A button says exactly what happens when it is used" / "Treat failure and emptiness as moments for direction, not mood." `frontend-design-copy.md#Writing in the interface`
- "Spend your boldness in one place. Let one element be the most important thing on the screen, keep everything around it quiet" `frontend-design-copy.md#Restraint and self-critique`
- "Large lists (>50 items): `content-visibility: auto` on the rows, or paging; no list library (no new dependencies)" `checklist.md#Rules`
- "the table always carries explicit ARIA roles, because its component always changes the display of table elements (grid and subgrid on wide screens, block on phones)" `design-code.md#Components/Data table`
- "Wide: one grid whose first and last tracks are the gutters, so a row's divider and hover fill run to the edge of the main area while the content stops at `--list-width`" `design-code.md#Components/Data table`
