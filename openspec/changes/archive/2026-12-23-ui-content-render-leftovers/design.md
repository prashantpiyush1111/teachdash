# Design

## Context

`frontend/src/ui/contentMarkdown.ts` holds `mathBlockRule` (the display block), `mathRule` (inline `$` and `$$`) and `altText`. KaTeX 0.19.1 with `displayMode: false` refuses `\tag`, `\tag*` and the `align`, `alignat`, `split`, `gather`, `equation` and `CD` environments; the `multline` environment that issue #867 names does not exist in this version in either mode. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:** one reading of a `$$` delimiter on the block, one-line and inline paths; one way of counting the cap; no `$$` line turned into code by an item, ending in a paragraph, of a list that is not nested (other cases: Risks).

**Non-Goals:** the single `$` rule, `altText`, any CSS, component or copy; see "Out of Scope" in the proposal.

## Decisions

### 1. Closing rule and backslash (`mathBlockRule`)

- A `$$` counts as a delimiter only with an even number of backslashes (zero included) right before it.
- One-line search: walk the opening line after the opener, skipping `\x` pairs; a first counting `$$` must end the line. If the line has none, the multi-line search starts, as for any open `$$`.
- Later lines, in this order: a line that starts with `$$` closes when it holds nothing but `$$` and trailing spaces or tabs, and otherwise ends the search with no block; any other line closes when it ends with a counting `$$`; else it is formula text. A blank line, an outdented line and the end of the container end the search as today.
- A line such as `b $$c$$` closes as today (KaTeX then refuses the inner `$$`).
- Rejected: the issue's rule without the backslash count (leaves its "same class" case).

### 2. Cap (`mathRule`)

In the `$$` branch drop the loop bound of `MAX_FORMULA_LENGTH` (the single `$` keeps it; it cannot be padded) and refuse when `content.trim().length` is over the cap. The block path already counts the trimmed source. Rejected: raw everywhere (a `$$` + newline layout at the limit would turn into text); keeping both.

KaTeX gets the string that was counted, the trimmed one, with one exception: when the trimmed source ends in an odd number of backslashes, one space is kept after it (a plain trim would turn the working `x $$a\ $$ y` into an error node). Reason: the counted and the drawn string must be the same. `trim()` also removes white space such as U+00A0, which KaTeX draws, so 90000 of them around `x` would pass the cap and one call would take about 8 s. Rejected: count only the space, tab and newline padding that KaTeX ignores (a second definition of white space beside the block path's `trim()`).

### 3. Linear time

- Block: each search looks at a line once and stops at the next line that starts with `$$`, the next possible opener, so no line is searched by two openers. Backslashes are counted only before a `$$` at a line's end or during the pair walk.
- Inline `$$` without the bound: a search that finds no closer means no later counting `$$` exists, and a refused over-cap pair scans only to the next `$$`, where the next search starts. The research prototype took at most 22 ms on 100000-character adversarial inputs.
- R5-S32 and the timing lines of R4-S15 and R5-S15 keep their bounds and prove it.

### 4. Outdented lines (`mathBlockRule`)

Root causes: `math_block` is tried as a paragraph terminator with the list item's `blkIndent`, so it ends the item and the same line, 4 or more columns in, becomes indented code; and for an opener at column 1 the later lines are measured against 1, so column-0 lines end the search.

```ts
// 1, first: after the list the line would be an indented code block
if (state.sCount[startLine] < state.blkIndent &&
    state.sCount[startLine] - Math.max(state.listIndent, 0) >= 4) return false
// 2, later lines: no list item's content starts before column 2
const column = state.sCount[startLine]
const indent = column < state.blkIndent && column < 2 ? 0 : Math.min(state.blkIndent, column)
```

`state.listIndent` is the container indent of the innermost list (markdown-it's `list` rule uses the same test). With condition 1 the line is a lazy line of the item and the formula is inline. Rejected: only condition 1 (the column-1 case stays inline while its one-line form is a group).

### 5. Stated, not coded

A display-only source drawn inline keeps the error node (R5-S35); a formula in a one-line image alt stays dropped, and a `$$` line inside an alt wins as a block (R4-S8).

### 6. Test titles that quote the renamed scenarios

Title text only, no assertion changes:

- `frontend/src/ui/Content.test.tsx`: the `[web-content-items/R4-S16]` test "A link whose label holds a display formula is shown as its label" (near line 345), `[web-content-items/R5-S2]` "A display formula is its own block" (near line 580) and `[web-content-items/R5-S14]` "A display formula may span lines inside one paragraph" (near line 825).
- `frontend/e2e/contentRender.spec.ts`: `[web-content-items/R5-S2]` "A display formula is its own block, centred in the column" (near line 1001); it becomes the new R5-S2 title, keeping ", centred in the column".

## UI design

### Screens touched

Builder preview (teacher lesson page), lesson preview, student lesson page (theory item and free-text prompt). No screen file, CSS, token or copy changes; only which of the existing renderings a given text gets.

### Layout (desktop and 360 px)

Unchanged rules at both widths.

### States per screen

- Empty, loading, disabled, success: not affected.
- Error: the existing formula error node, shown where R5-S34 and R5-S35 say; text that stays text is shown where a KaTeX error node was for `$$a\$$`.

### Copy

No new or changed string or i18n key.

### A11y (focus order, keyboard, aria-*)

No new control or `aria-*`. A newly drawn display formula has the existing scroll group and one tab stop (R5-S2, R6-S3); an inline formula has none. A formula in a one-line image alt stays out of the text, as today.

### Components and tokens

No new component or token; `Content` and its styles are reused unchanged.

### Visual plan

1. Display formula newly drawn (`$$x = 5\$$$`, `$$` / `a` / `$$b$$`, column-1 `$$` after a list). Hierarchy: a block between text, nothing new beside it. Tokens: `--space-block`, `--space-adjacent`, `--text-reading`. Layout: existing centred scroll group, one tab stop. Density: as other formulas.
2. Inline formula (outdented line in a list item). Hierarchy: part of the sentence. Tokens: none of its own. Layout: in the item's line flow, no tab stop.
3. Text that stays text (`$$a\$$`, stopped block lines, over-cap source). Plain `--color-text` at `--text-reading`, wraps anywhere.
4. Error node (display-only source inline; stays as is). `--color-danger-text`, wavy underline, hidden prefix "Formula error:" / «Ошибка в формуле:»; colour is not the only cue (underline and prefix).

### Live-check items

| Route, account | State | Why not a shot |
|---|---|---|
| `/student/courses/:courseId/lessons/:lessonId`, student, `en`, 360 px, the shot list's item | the wide newly drawn display formula scrolls in its group; no page scroll | phone width is not shot |
| same, 360 px | list `10.  Solve:` with the outdented formula: inline, no overflow | phone width |
| same, 360 px | the long `\tag` error node wraps | phone width |
| `/teacher/courses/:courseId/lessons/:lessonId`, teacher, `ru`, desktop | builder preview: `\tag` inside a sentence shows the error node with the Russian prefix (screen reader or DOM) | hidden text, other locale |
| `/teacher/courses/:courseId/lessons/:lessonId/preview`, teacher, `ru`, desktop | the same content renders as in the builder preview | other locale |

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text` border … A form-level error is a banner." and "Empty: text that says what is missing". The formula error node is not an input or banner; it is fixed by R5-S9.
- `design-code.md#Colour`: "The accent is for actions and place, never for status. Success is green and danger is red".
- `design-code.md#Type`: "Student reading text (lesson, homework, builder preview): `--text-reading` with `--line-height-reading`."
- `design-code.md#Components/Lesson and homework (student)`: "The text column is `--reading-width` … `--text-reading`".
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll (`specs/web-client` R7)."
- `design-code.md#Accessibility`: "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language".
- `project-rules.md#Base rules`: "All colours, fonts, sizes, spacing, radii and shadows are tokens"; "UI copy goes through i18n".
- `project-rules.md#Resolved conflicts` C10: "A message says what happened and how to fix it." C13: "UI the change adds or edits" is what review judges.
- `accessibility.md#Text alternatives (1.1)`: "Every image element has an `alt` attribute: a description when it carries meaning". Here no image element exists; the alt is shown as text (R4-S8).
- `accessibility.md#Color contrast (1.4.3, 1.4.11)`: "Don't rely on color alone".
- `checklist.md#Content Handling`: "User-generated content: anticipate short, average, and very long inputs".
- `refactoring-ui-patterns.md#Text wrapping and truncation`: "Don't truncate: body text, important information, search results, error messages."
- `visual-criteria.md#6. Density`: "Does the screen show only what the task needs".
- `visual-passes.md#4. Polish the whole path`: "Validate long, missing, localised … content".

### Shot list

1280x800, one seeded theory item holding: the wide `$$x_1 + x_2 + x_3 + x_4 + x_5 + x_6 + x_7 + x_8 + x_9 + x_{10} + x_{11} + x_{12} = 5\$$$`; `$$a\$$`; `$$` / `a` / `$$b$$`; `10.  Solve:` with the outdented formula; `- a` with a column-1 `$$` block; `![area $x^2$](i.png)`; the long `a $$\tag{1} x_1 + x_2 + x_3 + x_4 + x_5 + x_6 + x_7 + x_8 + x_9 + x_{10} + x_{11} + x_{12}$$ b`.

1. Element crop of the content box on `/teacher/courses/:courseId/lessons/:lessonId/preview`, before (from `main`). Reason: the look changes.
2. The same crop, after. Reason: the one view that shows every changed rendering.

No full screens: no screen, component or CSS changes (a departure from the 3-5 full screens of `openspec/config.yaml`, proposal Clarification 10).

## Risks / Trade-offs

- [Stored text with `$$ … $$b$$` or `a\$$` renders differently] → the old output was mostly an error node; no data changes.
- [Condition 1 is exact only for one list level and an item whose last block is a paragraph] → reproduced and left as is: in `10.  a` / `     - b` / `    $$x$$` (also the multi-line form) the line is still code with its dollar signs, as today. The same holds with no paragraph to continue: `10.  $$a$$` / `    $$b$$`, `10.  # h` / `    $$x$$` and the same after a fenced block show the `$$` line as code, unchanged from `main`.
- [The unbounded `$$` scan could turn quadratic after a later change] → the timing cases of R5-S32, R4-S15 and R5-S15.
- [Out of scope, unchanged] → the block path trims `$$x\ $$` to `x\` and shows an error node; a `$$` line indented 4 or more columns after a blank line stays a code block, as CommonMark says.
