# Design

## Context

`frontend/src/ui/contentMarkdown.ts` holds the two inline math rules (`mathRule`) and the core rule `dropUnsafeLinksAndImages`. markdown-it 15.0.3 runs an inline rule silently during link-label lookahead (with a smaller `posMax`) and again for real, and parses an image's alt in a new `StateInline` with its own `src`. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:** a linear closing-`$` scan with the same output; no nameless link; the listed wording and test tidying.

**Non-Goals:** any change to the delimiter rules or the block rule; see "Out of Scope" in the proposal.

## Decisions

### 1. Scan memo

- A `WeakMap<StateInline, ...>` keeps, per inline state and for the single `$` only, the range `[from, to)` already scanned with no valid closer. `$$` needs none: a `$$` opener inside a scanned range would itself have closed that scan. An opener with `open` inside the range starts the loop at `to`.
- Only positions are stored, never a result: a result depends on `posMax` (smaller inside a link label) and on the cap, not on the position alone. The loop bound (`i < posMax` and the 2000-character cap from the real opener) still gives the answer.
- On a stop without a closer (end, cap, line break for `$`) the range is stored: `from` stays when the scan resumed, else it is `open`; `to` is the farthest position reached. The two in-loop `return false` of the single-`$` rule become a stop, so they are recorded too. A found closer stores nothing.
- Resuming is safe: whether a position is a closer depends on `src` only (the `i > open` condition cannot differ, as a later opener only looks after its own `open`), and an opener is never escaped, so backslash pairs line up.
- Not `state.env`: it is one object for all blocks and alt parses of a render, so positions of different sources would collide. A formula in a second paragraph would stay text.
- Rejected: caching "no formula here" per position (that result holds only for the `posMax` it was found under).
- The prototype gave the same HTML on adversarial and random inputs; `$1` went from 928 to 9 ms and `[$1` from 999 to 54 ms on a loaded host.

### 2. Empty links, inside `dropUnsafeLinksAndImages`

Order within the one walk over an inline token's children:

1. An image becomes its alt text, or nothing for an empty alt (as today).
2. A `link_open` with a non-web address, or inside a kept link, is dropped with its `link_close` (as today). The stack entry of a kept link holds its open token, else nothing.
3. At the `link_close` of a kept link, the tokens kept since its open token are the label after steps 1 and 2, that is, the label as rendered: a formula inside an image alt is already gone (the alt text drops it), so it is no name. When none is a `math_inline` and none has `content` with a character outside `[\s\p{Default_Ignorable_Code_Point}]` (flag `u`), the open token is removed and the close is not added.

The label tokens stay, as for an unsafe link; nothing else is added, so no placeholder and no new element. A paragraph that held only a link whose label leaves no box (`[]`, `[![](i.png)]`) is empty and adds no gap; a blank character such as `&nbsp;` or `&#x3164;` still keeps the paragraph's line, as today. The link's `title` goes with it: a title is not a visible name. `trim()` alone was rejected, because it keeps U+200B and U+00AD as content.

### 3. Timing case

As R5-S32: the Markdown step only (`renderContentHtml`), a warm-up on a short sample, the best of three runs, under 300 ms, for 100000 characters of `[$1` (R4-S15) and of `$1` (R5-S15). The `timed` helper of the R5-S32 test moves to file scope in `contentMarkdown.test.ts` and is shared; the R5-S32 bounds do not change. Known limits: a small flake risk on a loaded host; a much faster machine could pass the old code. Measured, best of three, host load average about 26: `$1` 20 ms and `[$1` 152 ms; both cases passed locally under Vitest. No CI timing has been read. Rejected: a step counter exported from production code; a ratio between sizes (today's code is also linear above the cap).

### 4. Test tidying (issue item 5)

- `Content.test.tsx` R4-S17: drop `toContain('here')`; the line before it checks the whole label.
- `contentRender.spec.ts` R6-S4: drop the second `scrollWidth` check (`expectPageNotScrolling` already makes it). In its place, with `region` the table's group, `hint` = `td:last-child a > span` and `math` = `td:last-child .katex-mathml` inside it: each has count 1; at `scrollLeft` 0 each box starts beyond 360 px; after scrolling to the end each box has moved as far as the cell and lies within the region's left and right edges (1 px). An element whose containing block is outside the scroller does not move, so this fails if one escapes; a DOM `contains` check would not.
- No THEN of R4-S17 or R6-S4 is checked less. A fresh `reviewer` checks this test diff in the code phase.

### 5. Archived documents (code phase)

`openspec/changes/archive/2026-12-12-ui-content-render/`:

- `design.md` item 4: the alt text is taken from text, escapes and entities, code span content, soft and hard breaks (as spaces) and nested images' alt, not "text and code span content"; add D50 (a `link_open` inside a kept link is removed with its `link_close`, so its label stays inside the outer link).
- `design.md` item 5: add "escapes and entities show as their characters (`&amp;` as `&`, `\$` as `$`)".
- `design.md` A11y bullet on dropped links: add that a link inside a kept link is its label inside the outer link, so one tab stop and one hint (D50).
- `specs/web-content-items/spec.md`: the R4 paragraph becomes the R4 text that is on `main` today (478 characters), not the new one of this change.

`openspec/changes/archive/2026-12-14-ui-formula-block/`:

- F10: in `design.md` "Layout (desktop and 360 px)" and in `proposal.md` (What Changes, and the research-angle line "reference gap is group box to neighbouring box"), the gap is "the larger of `--space-block` and the neighbour's own facing margin".
- The `--space-adjacent` padding sits on the display placeholder inside the group, with `overflow-y: clip`, not on the group: the visual-plan "Group:" line and the first sentence of decision 4 in `design.md`, and the UI research-angle line in `proposal.md`.
- `design.md` decision 2: add that a line outdented from the container stops the closing search, that the indent compared is `Math.min(state.blkIndent, state.sCount[startLine])`, and that a closed `$$` block at column 0 after a list item ends the list, while an unclosed one stays text of the item.

## UI design

No screenshots. Two pixel differences are allowed (proposal Clarifications 12 and 14). First, the underline of a dead link with a blank label that takes width (such as `[&nbsp;]` or `[&#x3164;]`) disappears, which is intended (the Chromium probe of frontend-spec-critic round 1, F1: screenshots differ for these; for `[]` they are identical only with no words around the link). Second, the glyph right after a dropped link that sat between words is antialiased differently (37-57 pixels in a box about 7 px wide, max channel delta 70 of 255, no glyph moved or resized; Chromium at 1280 and 360 px, WebKit not compared; `.agents/reports/ui-content-render-robustness/frontend-implementer-1.md`); the cause is inferred, not proven: the text runs around the removed `a` become one text node. R4-S18 checks that the link is gone, the keyboard live check the tab stop, and the scan, test and wording edits change no rendering. A pixel change of another kind (a moved or resized glyph, a changed box, a difference away from a dropped link) reopens the screenshot decision with a `QUESTION`.

### Screens touched

Every screen that shows the shared `Content` renderer (teacher lesson item preview, student lesson page); no screen file changes.

### Layout (desktop and 360 px)

No new box. A paragraph holding only a dropped link whose label leaves no box (`[]`, `[![](i.png)]`) has no height and its margins collapse; a label with a blank character such as `&nbsp;` keeps the paragraph's line height. The same at desktop and 360 px.

### States per screen

Empty, error, loading, disabled, success: no change.

### Copy

No new or changed string or i18n key.

### A11y (focus order, keyboard, aria-*)

One tab stop fewer per empty link; the order is otherwise unchanged. No `aria-*` change.

### Components and tokens

No new component, token or CSS. Kept links, formula-only labels included, are unchanged: `--color-accent`, underline at `--underline-offset`, global focus ring.

### Visual plan

- Empty-label link (success is absence). Primary: the surrounding teacher text, unchanged. Nothing secondary or tertiary. No tokens used or added. Density unchanged.
- Kept links: unchanged.
- Formula-heavy text (linear scan): output unchanged; no visual change.

### Live-check items

1. `/teacher/courses/:courseId/lessons/:lessonId?item=<theory item>`, teacher, en, 1280 px: enter `a [](https://example.com) [![](x.png)](https://example.com) [ok](https://example.com) b`; Tab through the preview: one stop ("ok"). Not a shot: no layout or text difference to see.
2. `/student/courses/:courseId/lessons/:lessonId`, student, ru, 360 px: the same item; no extra gap where a `[](https://example.com)` link stood alone in a paragraph. Not a shot: phone and Russian are not shot.
3. Route of item 1, teacher, en: paste a long `$1$1...` line (tens of thousands of characters) into a theory item; typing and preview stay responsive. Not a shot: timing.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- "Tokens only" for colours, fonts, sizes, spacing, radii and shadows; "`.ts` and `.tsx` files have no inline styles" (`project-rules.md#Base rules`). This change adds no token and no CSS.
- "UI copy goes through i18n (`frontend/src/i18n/`): sentence case, neutral tone." (`project-rules.md#Base rules`). No new string.
- "UI the change adds or edits" includes behaviour (handlers, focus, states) (`project-rules.md#Resolved conflicts`, C13).
- "Native elements first" (`project-rules.md#Resolved conflicts`, C7).
- "**2.4.4** Link Purpose | Link purpose clear from link text or context" and "**4.1.2** Name, Role, Value | UI components have accessible names and correct roles" (`accessibility-wcag22.md#Success criteria by level`).
- "**2.4.3** Focus Order | Focus order preserves meaning" (`accessibility-wcag22.md#Success criteria by level`).
- External link pattern: the label, then a visually hidden "(opens in new tab)" (`accessibility-wcag22.md#Common ARIA patterns`); a link with no label would read as the hint alone.
- "Handle empty states—don't render broken UI for empty strings/arrays" (`checklist.md#Content Handling`).
- "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element" (`design-code.md#States`).
- "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language" (`design-code.md#Accessibility`). Unchanged.
- "At 360 every page fits without horizontal scroll" (`design-code.md#Layout and screens`): the R6-S4 assertions must still prove it for the table's far cell.

### Shot list

No screenshots, for the reason at the top of this section.

## Risks / Trade-offs

- [A memo shared between sources or caching results gives wrong output] → keyed by the `StateInline`, positions only; regression cases with exact input and output (task 1.3): a formula that runs from inside a link label over the address, a formula after a long run of failed openers, and a formula in a second paragraph, which fails with a memo in `state.env`.
- [The timing bound flakes on a loaded runner] → best of three; at a host load average of about 26 the headroom was about 2x for `[$1` (152 ms; `$1` 20 ms), so that case can still flake (proposal Clarification 15).
- [PR #859 edits the same test file] → new tests are added next to their neighbours; no reordering.
