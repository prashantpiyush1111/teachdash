# Design

## Context

See proposal.md for the motivation and the decisions. Item 1 of the issue is already on `main`. Vite has no `build.target`, so its baseline applies (`safari16.4`); alternative text in `content` came in Safari 17.4.

## Goals / Non-Goals

- Goals: items 2 to 7 of #566, the R41-S1 test and the two `design-code.md` sentences.
- Non-goals: item 1; a new token; a change to DOM order, focus or copy; other tables' name weight.

## Decisions

Paths are under `frontend/`.

1. **Action margin (item 2).** In `src/ui/DataTable.module.css`, `.actions > *` becomes `.row > .actions > *`, so it outranks `ButtonRow`'s margin in any load order. All app tables pass `ButtonRow flush` or a bare `Button`; the fixture relies on the override. Alternative: require `flush` everywhere (rejected: the override protects a caller that omits it).
2. **Dead rule (item 3).** Delete `:root:lang(ru) .hidden { grid-column: 1 / -1 }`: the header cell is `position: absolute` with no positioned ancestor up to the grid, so grid placement has no effect (measured: identical geometry without it at 1024 and 1152 px, chromium and webkit). The comment above the Russian block becomes:
   ```
   /* Russian: the actions take their own line under the name when the main container is 72rem
      or less, and their track goes from the template. English is untouched. */
   ```
3. **Header wrap (item 4).** In `src/ui/PageHeader.module.css`, from 64rem `.rest` gets `flex: 1 1 auto` in place of `flex: 1; flex-basis: 0`; `flex-wrap: nowrap` and `min-inline-size: 0` stay. Flex wraps a line before it shrinks an item, so the wrapper moves down whole and neither item shrinks while they share a line. The `.header` rule of the same media query gets `row-gap: var(--space-button-gap)` (decision 6 of the proposal). The wrapper's comment becomes "The wrapper fills the rest of the row, or the next line when the count and the action do not fit beside the title, and is a flex row of its own: ..." with the rest kept. Alternative: `nowrap` on the header so the title wraps beside the action (rejected, proposal decision 4).
4. **Strut.** Two declarations in this order: `content: '\200b';` then `content: '\200b' / '';`. Safari below 17.4 drops the second and keeps the strut. Vite's minifier keeps both.
5. **Comments (item 5).** `src/ui/PageHeader.tsx`, above the component:
   ```
   // The page's title bar: the h1, a muted count beside it and the page action, in one
   // wrapping row. The count and the action share a wrapper: full width under the h1 below
   // 64rem; from 64rem the rest of the row, or the next line when they do not fit there.
   // The count and the title text come from the consumer (no copy here). The h1 is the focus
   // target of `AppFrame` after a view change, hence `tabIndex={-1}`.
   ```
   `src/ui/PageHeader.tsx`, on the `reserveAction` prop:
   ```
   // Keeps the action's height while it is not there yet (below 64rem it is a row of its own),
   // so below 64rem its arrival moves nothing below the header.
   ```
   `e2e/dataTable.spec.ts`, R39-S3, the comment above `zoneLines` (and drop the duplicate comment inside the callback):
   ```
   // The long time zone wraps inside its track: its own text has at least two line boxes,
   // whatever height the grid row gives the cell.
   ```
6. **Regular names (item 6).** `DataTable` gets `regularNames?: boolean` (as `equalNarrowTracks`), which adds `styles.regularNames` to the table's classes; after `.name` the CSS adds `.regularNames .name { font-weight: var(--weight-regular); }`. `src/pages/CoursePage.tsx` adds the one line `regularNames` to the students `DataTable` (PR #854 edits other lines of the file). A control test in `e2e/dataTable.spec.ts` checks that a fixture table without `regularNames` keeps 600. Alternative: a per-row prop (rejected: the weight is a property of the table).
7. **Number slot (item 7).** `.position` `min-inline-size: var(--space-section)` becomes `var(--control-height)`, at every width. Lesson titles start 8 px further right (12 px on touch).
8. **R41-S1 test.** `src/ui/DataTable.test.tsx`: the follow row becomes `<><span>Issued link</span><button>Copy</button></>` and the test also asserts the text inside the follow row.
9. **`design-code.md`.** "Page header": from `64rem`, a count and action that do not fit beside the title move together to the line below it; the action is not narrowed. "Data table": the names of the course page's assigned students are in regular weight, as the lesson titles are.

## Risks / Trade-offs

- [A nearly full title at 1280 also moves the action down] → accepted (proposal decision 4); shown in "Decisions to check".
- [`reserveAction` keeps an empty zero-width wrapper while the course page loads; with a nearly full title the arriving action adds a line, about 37 px, once] → accepted (today the button is squeezed there); live check.
- [On phones the wider number slot can wrap a long lesson title or its "Closed" badge one line earlier] → the full suite (`lessons`, `studentLessonsFit`, `russianFit`) and a live check.

## Migration Plan

No Flyway migration. A frontend deploy; rollback is a revert.

## UI design

### Screens touched

Course page `/teacher/courses/{id}` (header, lesson list, students); student lessons page of the teacher `/teacher/courses/{id}/students/{studentId}` and every other numbered lesson table; every page with a `PageHeader` (the wrap rule).

### Layout (desktop and 360 px)

- Header, 64rem and wider. Title fits: unchanged (title and count at the left, action at the right, centred on the title). Title leaves no room: line 1 the title, line 2 the count at the left and the action at the right with a one-line label, `row-gap: var(--space-button-gap)`, `--space-block` below. A title longer than the row wraps first, then the same line 2.
  ```
  | A title that nearly fills the whole header row               |
  | 12                                             [Add lesson] |
  ```
- Header below 64rem and at 360: unchanged.
- Lesson tables: the number slot is `--control-height`; at 360 the title column is 12 px narrower and wraps under itself, no horizontal scroll.
- Other tables: no visible change from items 2 and 3.

### States per screen

Empty, error, loading, disabled and success states are unchanged on every screen.

### Copy

No new or changed i18n key or text.

### Accessibility

DOM order, focus order, keyboard and `aria-*` are unchanged. The strut is exposed to no assistive technology (empty alternative text).

### Components and tokens

Reused: `PageHeader`, `DataTable` (new prop `regularNames`). Tokens reused: `--weight-regular`, `--control-height`, `--space-button-gap`, `--space-block`. New tokens: none.

### Visual plan

- **Course page, 1280.** Primary: the h1 and "Add lesson". Secondary: lesson titles (link, 400) and, under the h2 "Students", student names (link, now 400). Tertiary: position numbers, date lines, row word buttons (muted). Layout and density unchanged; lesson titles start 8 px further right (12 px touch).
- **Student lessons page, 1280 and 360.** Same hierarchy; number slot `--control-height`; the "Closed" badge and hidden "Open" word unchanged.
- **Page header, 64rem and wider.** As "Layout" above; hierarchy unchanged.
- **DataTable elsewhere.** No visible change.

### Live-check items

- `/teacher/courses/{id}`, teacher, ru, 1024, a course title that nearly fills the row: the action is on line 2, not squeezed (font-dependent width, not a shot).
- `/teacher/courses/{id}`, teacher, ru, 1280, a course title that nearly fills the row: the action is on line 2 with a gap under the title (proposal decision 4).
- `/admin/teachers/{id}`, admin, ru, 1024, a long teacher name that nearly fills the row (a header with a count and no action): the count moves to line 2.
- Same as the first item, throttled network: the page moves at most once when "Добавить урок" arrives (`reserveAction`).
- `/teacher/courses/{id}`, teacher, ru, 360 and 1024: numbered titles and regular student names wrap cleanly.
- `/teacher/courses/{id}/students/{studentId}`, teacher, ru, 360: a long lesson title with the "Закрыт" badge, no horizontal scroll.
- `/teacher/students`, teacher, ru, 1024: the two header buttons are unchanged.
- `/teacher/courses/{id}`, teacher, on a touch screen at 64rem or wider with a wrapped header: title and button do not touch (needs a coarse pointer).

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- design-code.md#Components/Page header: "A flex row: the title and the count (muted) on the left, the page action on the right, `--space-block` below." "The header is capped to the same width as its list."
- design-code.md#Components/Data table: "a muted position number in a fixed slot before the title, tabular figures, the title wrapping under the title and not under the number"; "in the Students section, the assigned students: Name (with a muted date line under it) and Actions".
- design-code.md#Components/Lesson and homework (student): homework has "a number column of `--control-height` (`--space-block` on phones)".
- design-code.md#Tokens/Type: `--weight-regular` / `--weight-strong` are "`400` / `600`", "the only two weights".
- design-code.md#Type: "Numbers in columns and counters use `font-variant-numeric: tabular-nums`."
- design-code.md#Space and shape: "Parents lay children out with `gap`; components do not carry outer margins." "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons...)."
- design-code.md#Copy and languages: "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths ..., not by truncating."
- project-rules.md#Resolved conflicts (C3): "Tokens only. Reuse an existing token first; add a new token only when none fits"; (C5) changing an existing token "is an engineer decision".
- visual-criteria.md#1. Hierarchy: "Are secondary and tertiary elements quieter through size, weight or colour, not only through size?"
- visual-criteria.md#2. Spacing scale: "Do buttons, fields and cards keep clear space between each other and never touch?"
- visual-criteria.md#5. Alignment: "Do elements share clear left edges and a consistent column or grid?"
- checklist.md#Content Handling: "Flex children need `min-width: 0` to allow text truncation"; "User-generated content: anticipate short, average, and very long inputs".

### Shot list

Desktop 1280x800 unless said. No shot for items 1 to 3 (no visible change).

1. `/teacher/courses/{id}`, en, full, 2 or more lessons and students: the number slot and the regular names. "Before": crop of the lesson and student rows.
2. `/teacher/courses/{id}/students/{studentId}`, en, full, open and closed lessons mixed: the number slot. "Before": crop of two rows.
3. `/teacher/students`, en, full: the two-button header is unchanged (regression of the wrapper change).
4. Crop, 1024x800, the course header with a long en course title chosen so that the old CSS squeezes the action: after and "before". The defect exists only at this width or with a nearly full title at 1280.
