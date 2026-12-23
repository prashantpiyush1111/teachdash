# Design

## Context

See proposal.md. The lessons list is held in `LessonPage` state and filled by `load()`; there is no query cache, and on this page only the open lesson can gain or lose parts and items. Only the list answers `partCount` and `itemCount`; create, rename and move do not. One lesson guard serves all four.

## Goals / Non-Goals

**Goals:** the counts of R21 with no extra request. **Non-Goals:** see proposal.md, Out of scope.

## Decisions

1. **A list-only type with a lenient guard.** `listLessons` returns `ListedLesson = Lesson & { partCount?: number; itemCount?: number }`. Both are set only when both are non-negative integers, else both stay unset. `Lesson` and `toLesson` do not change, so fixtures without counts keep working. A strict guard was rejected: a decorative count must not fail the course page, the lesson page and the preview.
2. **Rename merges, create sets zeros.** `onLessonRenamed` merges the answer into the list entry instead of replacing it, so the counts stay. `onLessonCreated` adds the lesson with 0 and 0, both to the list state and to `createdLessons`, since `withCreated` re-adds that object when an older load answers without the lesson (R20-S29).
3. **One derivation place in `LessonPage`** for the open lesson's row, used by both the in-place tree and the drawer: until the parts are loaded (request running, failed or retried) the line shows the newest list's counts, never zeros from the missing parts. Then `partCount` is `parts.length`, also where the list disagrees; `itemCount` is the sum over those parts when every part's items are `ready`, else the last value shown (first the list's). A row without listed counts gets none (R21-S9). No change site patches a count. Refetching the list after each change (an extra request, ordering against own updates) and +1/-1 patches (about seven sites, double counts on gone paths) were rejected.
4. **A sibling of the row in `LessonTree`.** `TreeLesson` gains the two optional counts; a `<p>` sits between `div.row` and the parts panel, so the link's and chevron's names and the row's children do not change.

## Test plan

Vitest on the lesson page: R21-S1 to R21-S10 and R21-S12 to R21-S14 (R21-S9 also a guard unit test per bad value, and R21-S10's tab order by DOM order). Playwright: R21-S11 (desktop-chromium, mocked API, `ru`, in place and drawer).

Existing tests:
- `pages/LessonPage.test.tsx` R9-S8 asserts "no count": rewrite that block for the modified scenario (counts in the mock, each row's line asserted; the row still holds only chevron and link).
- `e2e/items.spec.ts` asserts `page.getByText('0 items')`, a page-wide substring that the tree line also matches once counts are served: scope it to the part head.

## Risks / Trade-offs

- [While one part's items are loading or failed, an add or delete elsewhere is not in the item count] -> it catches up when they load.
- [A lesson changed in another tab shows a count that differs from its chevron list] -> out of scope; the next page load corrects it.
- [A tree link followed while a create is in flight leaves the left lesson one short] -> out of scope; the next load corrects it.

## Migration Plan

None: no Flyway migration, no new dependency. Rollback is reverting the PR.

## UI design

### Screens touched

Lesson builder `/teacher/courses/{c}/lessons/{l}`: the tree in place (80rem and wider) and the drawer (64-80rem). Nothing else changes.

### Layout (desktop and 360 px)

- A `<p>` after the lesson row, starting where the name starts: `padding-inline-start: calc(var(--row-action-size) + var(--space-adjacent))`, end and bottom `--space-adjacent`, margin 0. The chevron stays on the name's first line.
- A one-line row grows by one small line plus `--space-adjacent`; rows stay `--space-adjacent` apart, so the count groups with the name above it.
- On the current lesson the line is inside the white tab, above the parts and the guide line.
- An expanded lesson with a count line has `--space-inline` between the line and its parts list, so the count does not read as a part link (proposal.md, Clarifications 14).
- Long names and counts wrap inside the name column (about 160px); nothing is truncated, no horizontal scroll.
- Drawer: the same; touch rows use the 2.75rem link height.
- The scroll to the current lesson does not change: it brings the link into view, so the line of a lesson at the bottom edge may be just below it.
- 360 px: no tree, so no count.

### States per screen

- Empty (zero): "0 parts, 0 items", same style.
- Error and loading of the lessons: unchanged (no rows, so no counts). A failed reload keeps the last value. While the open lesson's parts are loading or failed, its line shows the list's counts.
- Counts unavailable: no line, no reserved space.
- Disabled: none. Success: the line updates in place.
- Hover and focus: unchanged, on the chevron and link only; the count has no states.

### Copy

| Key | en | ru |
| --- | --- | --- |
| `tree.partCount` (plural) | part / parts | часть / части / частей / части (one, few, many, other) |
| `items.count` (existing) | item / items | элемент / элемента / элементов / элемента |
| no key (proposal.md, Clarifications 8) | the two strings joined with ", " | the same |

Each plural value is `{{count, number}}` (as `items.count`), U+00A0, the word. Examples: "3 parts, 12 items", "1 part, 1 item"; «3 части, 12 элементов», «1 часть, 1 элемент».

### A11y

- Focus order unchanged: the count is not focusable.
- The list item reads: chevron "Show parts: <title>", link "<title>", text "3 parts, 12 items", then the parts.
- No `aria-describedby`, no `aria-hidden`, no live region; not part of the link's or chevron's name.

### Components and tokens

Reused `LessonTree`. Tokens, all existing: `--color-text-muted`, `--text-small`, `--line-height-small`, `--row-action-size`, `--space-adjacent`; regular weight, `font-variant-numeric: tabular-nums`. No new token, icon or badge.

### Visual plan

Lesson row, normal and current: the lesson name (link, `--text-base`, text colour) is primary, the count secondary (muted, small, regular also under the current 600 name), the chevron tertiary. Density and placement as in Layout. Hover and focus as today.

### Live-check items

All: teacher account, `/teacher/courses/{courseId}/lessons/{lessonId}`; not in the shots, which are desktop 1280x800 English.

- RU, 1280: plural forms for 1, 2, 5, 11, 21 parts and items, and wrapping.
- 1024 en and ru, drawer opened: the line, the focus on the current link, a lesson created from the drawer shows "0 parts, 0 items".
- Touch tablet 1024-1280: row height and chevron alignment (coarse pointer).
- 360 and 200% zoom at 1280: no tree, no count, no horizontal scroll.
- 100 lessons, the current one last: the name is visible on open (the count may be just below the edge).
- Add and delete a part and an item, rename the lesson: the open row follows without reload.
- Screen reader pass: the count is read after the link in browse mode.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- "Lesson row: a chevron button (...) and the lesson name, a link (...); a muted state or count on the right." `design-code.md#Components/Tree (lesson tree)` (the change departs: own line under the name; the line is updated in this PR)
- "Rail-coloured pane, `--tree-width`, padding `--space-group`." `design-code.md#Components/Tree (lesson tree)`
- "`--text-small` | the smallest size, never undercut: metadata, hints". `design-code.md#Tokens/Type`
- "Never below `--text-small`." and "Numbers in columns and counters use `font-variant-numeric: tabular-nums`." `design-code.md#Type`
- "Hierarchy comes from size, weight and colour". `design-code.md#Type`
- "`--color-text` and `--color-text-muted` both pass 4.5:1 on surface, background, sunken, rail". `design-code.md#Colour`
- "`--space-adjacent` inside a thing (...) components do not carry outer margins." `design-code.md#Space and shape`
- "A list of unknown height reserves no space: the content grows downward." `design-code.md#States`
- Focus: tree lesson names have an inset outline (`calc(-1 * var(--border-width-strong))`). `design-code.md#States`
- "`aria-current=\"true\"` on the current part (...); `aria-expanded` and `aria-controls` on every disclosure". `design-code.md#Accessibility`
- "UI copy is neutral, sentence case, second person, no apologies". `design-code.md#Copy and languages`
- "a non-breaking space (U+00A0) between a number and its unit (...); text wraps and is never truncated". `design-code.md#Copy and languages`
- "layouts absorb it with wrapping (...), not by truncating." `design-code.md#Layout and screens`
- "the tree hidden" on phones: "At 360 every page fits without horizontal scroll (...) tree hidden". `design-code.md#Layout and screens`
- "Labels are secondary: (...) metadata support the data, not compete with it". `refactoring-ui.md#1. Visual hierarchy`
- "Spacing between groups must exceed spacing within groups". `refactoring-ui.md#2. Spacing and sizing`
- "Reuse an existing token first". `project-rules.md#Resolved conflicts` (C3)
- "Native elements first". `project-rules.md#Resolved conflicts` (C7); "Use semantic HTML (...) before ARIA". `checklist.md#Accessibility`
- "Numerals for counts". `checklist.md#Content & Copy`
- "Is space inside a group smaller than space between groups". `visual-criteria.md#2. Spacing scale`

### Shot list

1. Full lesson page, 1280x800, en, tree in place: several lessons including the current expanded one, one with "0 parts, 0 items", one with parts and no items, one long name, one without counts (no line: R21-S9's state, to see that the shorter row reads well). The only screen the change modifies.
2. Crop: the tree pane on `main` ("before", the look changes).
3. Crop: the tree pane after, same data.
4. Crop: a non-current lesson row hovered (count on the sunken and rail boundary).
5. Crop: a lesson row with keyboard focus on its link (ring clear of the count).
