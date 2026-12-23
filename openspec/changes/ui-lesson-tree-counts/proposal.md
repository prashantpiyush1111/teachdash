# Proposal

## Clarifications

Unattended run: no question was put to the engineer.

1. Data source: the counts of other lessons come from the loaded lessons list. The open lesson's counts are derived from the page's own rows: partCount = its loaded parts; itemCount = the sum of their items once the items of every part are loaded, else the last value shown (first the list's). Options were: refetch the list after each change, +1/-1 patches. Reason: no extra request, no race with the list's own updates, the tree always equals the outline, one place to undo. Known limit: while one part's items are loading or failed, the item count keeps its last value and catches up when they load. (Decided by the main agent on the engineer's delegation.)
2. The counts follow: add and delete of a part or an item, and a part or item found already gone (404). A failed or unanswered change alters no row, so no count. The "move" of the issue: the UI only reorders inside a lesson or part, which changes no count. No copy, import or undo exists in the UI. An unsaved draft item is not counted (same as the part head). (Decided by the main agent on the engineer's delegation.)
3. A failed reload keeps the last value and adds no error or loading state of its own. (Decided by the main agent on the engineer's delegation.)
4. Rename of a lesson answers without counts: the line stays. A lesson added from the tree shows "0 parts, 0 items". (Decided by the main agent on the engineer's delegation.)
5. Zero is shown: "0 parts, 0 items", "2 parts, 0 items". Rejected: "No parts yet" (repeats the row under it), no line (uneven rows, the issue says every row). (Decided by the main agent on the engineer's delegation.)
6. Placement: own muted small line under the name, starting where the name starts, wraps, never truncated; regular weight also on the current lesson; tabular figures. It is shown on collapsed and expanded rows. (Decided by the main agent on the engineer's delegation.)
7. Accessibility: plain text in the list item after the link, so a screen reader reaches it in browse mode; not part of the link's or chevron's name, no aria-describedby, not hidden, not a live region. Not a click target; hover and focus unchanged. (Decided by the main agent on the engineer's delegation.)
8. Copy: en "3 parts, 12 items", "1 part, 1 item"; ru «3 части, 12 элементов», «1 часть, 1 элемент»; U+00A0 between number and word. New keys for the parts; the existing `items.count` is reused. During the implementation: no key for the join, `LessonTree` joins the two strings with ", ", because web-client R15-S5 wants a Cyrillic letter in every `ru` value and both languages join the same way. (Decided by the main agent on the engineer's delegation.)
9. Missing or invalid count (not a non-negative integer) in the list: that row has no line; the list still loads. Rejected: failing the whole list. The course page and the preview do not change. (Decided by the main agent on the engineer's delegation.)
10. Out of scope: other tabs, a change still in flight when the teacher leaves the page, a lesson whose chevron list was loaded later than its count. No tree and so no count below 64rem. Student and shared views do not use this tree. (Decided by the main agent on the engineer's delegation.)
11. `.agents/design/design-code.md`, Tree, says "a muted state or count on the right". index.md#Precedence requires the same PR to update a changed line: that one line is edited as the last task of the implementation. If the edit is denied by a permission prompt, leave it, do not try another way, report it, and the orchestrator files a follow-up issue. (Decided by the main agent on the engineer's delegation.)
12. When the lessons list disagrees with the loaded rows of the open lesson, the line follows the page's rows. (Decided by the main agent on the engineer's delegation.)
13. The scroll into view of the current lesson stays as it is: only the lesson name is promised visible, and the count of the last lesson may be just below the edge. (Decided by the main agent on the engineer's delegation.)
14. An expanded lesson with a count line has a gap of `--space-inline` between the line and its parts list, so the count does not read as one of the part links. No other style change and no new token. (Decided by the orchestrator on the engineer's delegation.)

Research angles: one, the UI of the lesson tree and the data behind it (`frontend-researcher`). Conclusion: no query cache exists and only the open lesson can change on the lesson page, so its counts are derived from the page's own parts and item states, the other rows come from the loaded lessons list, and the count is a plain muted line under the lesson link; no extra request.

## Why

The lesson tree shows lesson names only, so a teacher must open or expand a lesson to see how much is in it (#657). The lessons list now returns `partCount` and `itemCount` (#656).

## What Changes

- Every lesson row of the lesson builder's tree shows a muted line "3 parts, 12 items" under the lesson name, in `en` and `ru`.
- Once the open lesson's parts load, its line counts the parts and items the page shows, so it follows those added or deleted in this tab, with no extra request.
- A row whose counts are missing or invalid has no line.
- `.agents/design/design-code.md`, Tree: the count is under the name, not on the right.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-structure`: ADDED R21, the counts on lesson rows; MODIFIED R9, scenario R9-S8 no longer says the rows show no count.

## Out of scope

- Other tabs, a change still in flight when the teacher leaves the page, and a lesson whose chevron list was loaded later than its count.
- A count below 64rem (no tree there), and on student and shared views (they do not use this tree).
- Any change of the course page or the preview; any backend change.

## Impact

`frontend/` only: `api/lessons.ts`, `pages/LessonPage.tsx`, `ui/LessonTree.tsx` and its CSS module, the `en` and `ru` resources, Vitest and Playwright tests, and one line of `.agents/design/design-code.md`. No API, dependency or migration change.
