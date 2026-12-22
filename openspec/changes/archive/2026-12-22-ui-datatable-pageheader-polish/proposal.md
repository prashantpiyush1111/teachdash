# DataTable and PageHeader fixes from the #289 review

## Clarifications

Unattended run (orchestrator mode). Issue #566. The questions came from the research; each is "decided by the main agent on the engineer's delegation".

1. **Is item 1 (status track `minmax(min-content, 1fr)`) still open?** No. It is already on `main` (commit fe739424, test `web-client/R38-S2` at a 1024 px viewport, `dataTable.spec.ts`). No work; logged only. (decided by the main agent on the engineer's delegation)
2. **How is the row action margin made independent of import order (item 2)?** `.row > .actions > *`; a Playwright test without a scenario ID. No spec text, because nothing visible changes. (decided by the main agent on the engineer's delegation)
3. **The dead `.hidden` rule (item 3)?** Delete the rule and its part of the comment; the proof is that the R40 tests stay green. (decided by the main agent on the engineer's delegation)
4. **A header title that leaves the action no room (item 4)?** `flex: 1 1 auto`, so the count and the action move together below the title. This applies at 1280 too for a nearly full title: the issue's "1280 and 1920 do not change" holds only when the title leaves room. The alternative (the title wraps beside the action) is rejected: it departs from the issue's fix. **Engineer must look** (deviation from the issue text). (decided by the main agent on the engineer's delegation)
5. **The strut's alternative text (item 4)?** Two `content` lines, the plain one first as the fallback for Safari 16.4 to 17.3; checked inside a test. (decided by the main agent on the engineer's delegation)
6. **The gap on the header's second line?** Add `row-gap: var(--space-button-gap)` to the 64rem header rule (otherwise 2.4 px, 0.4 px on touch, between title and button). Existing token. (decided by the main agent on the engineer's delegation)
7. **The comment texts (item 5)?** As written in the research report, copied into design.md decision 5. (decided by the main agent on the engineer's delegation)
8. **The regular-weight name (item 6)?** A table-level `regularNames` on `DataTable`, used only by the course students table; one added line in `CoursePage.tsx`, no overlap with PR #854. `web-course-students` R1 is MODIFIED (S1 gets one AND): the issue names only `web-client` scenarios, but this visible result belongs to that screen. (decided by the main agent on the engineer's delegation)
9. **The position slot on phones (item 7)?** `--control-height` at every width, 32 px to 40 px (44 px on touch). `--space-block` on phones is rejected: it is narrower than a three-digit number. (decided by the main agent on the engineer's delegation)
10. **The R41-S1 GIVEN and its test (issue comment)?** The test gets the text the GIVEN names (a stricter test, THEN unchanged); the spec is unchanged. A change to an existing test: log it in "Decisions to check". (decided by the main agent on the engineer's delegation)
11. **Does `design-code.md` change?** One sentence each in "Page header" and "Data table", since the stated behaviour changes. Allowed: the task requires it. (decided by the main agent on the engineer's delegation)

## Research

One angle: verify each issue item on `main`, with the exact fix, tests, scenario edits and a visual plan (`frontend-researcher`). Conclusion: item 1 is already done; items 2 to 7 and the R41-S1 comment are open and small; two spec edits are needed (`web-client` R42 for the header wrap, `web-course-students` R1-S1 for the regular name); the header fix also changes nearly full titles at 1280.

## Why

The review of PR #289 and the later reviews left small layout faults and stale lines in `DataTable` and `PageHeader`: a long title squeezes the header action into a two-line button, the course students' names read heavier than the lesson titles, and the number slot uses a section spacing token.

## What Changes

- Row actions keep no top margin whatever order the stylesheets load in.
- The unused Russian `.hidden` grid rule and its comment part are deleted.
- From 64rem, a header whose count and action do not fit beside the title moves both to the next line, with a gap, instead of narrowing the action; the zero-width strut gets empty alternative text.
- Stale comments in `PageHeader.tsx` and `dataTable.spec.ts` are reworded.
- The course page's student names are in regular weight.
- The number slot before a lesson title is `--control-height` wide.
- The R41-S1 unit test renders the text its GIVEN names.
- `design-code.md` gets one sentence in "Page header" and one in "Data table".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R42 (the header is one row only when the title, count and action fit; R42-S2 gets a 1024 px run).
- `web-course-students`: R1 (R1-S1 gets the regular weight of the student names).

`web-client` R39, R40 and R41 are not modified: R39 only has a stale test comment; R40 loses a rule with no effect and its scenarios stay true; the R41-S1 GIVEN already names "a text and a button", so only the test changes. The other fixes (action margin, dead rule, strut, comments, number slot width) get no scenario: they are invisible or are layout, which stays in design.md.

## Impact

Frontend only: `frontend/src/ui/DataTable.tsx`, `DataTable.module.css`, `PageHeader.tsx`, `PageHeader.module.css`, one added line in `frontend/src/pages/CoursePage.tsx`, their tests under `frontend/e2e/` and `frontend/src/ui/`, and `.agents/design/design-code.md`. No API, backend, migration, i18n key or dependency change.

## Out of scope

- Item 1 (already on `main`).
- A title that wraps beside the action (decision 4).
- Regular names in other tables, and any new token.
- The student name link state (#853) and the lesson link state (#568, PR #854).
- The flaky e2e of #817.
