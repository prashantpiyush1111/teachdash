# Design

## Context

See proposal.md, "Why". `ui/focusUnmoved.ts` answers whether focus is nowhere, on `<body>`, on `<main>` or on the given button.

## Goals / Non-Goals

**Goals:** one `focusUnmoved` condition per page in `frontend/src/pages/`, proven by a test.

**Non-Goals:** a shared retry-focus hook, or any change to the helper, the focus targets or what is rendered. StudentLessonPage is left out (proposal decision 3). No new dependency, no Flyway migration.

## Decisions

| Page | Place of the condition | Button passed |
|---|---|---|
| JoinLinkPanel | `load`, success branch, when the pending target is `'loaded'`, before the state renders | the "Try again" still in the panel |
| StudentResultsPage | the layout effect on `focus` | `null` |
| LessonPreviewPage | the layout effect on `focus` (page and part retry) | `null` |
| StudentTeachersPage | the layout effect on `settled` | `retryButton.current` |
| StudentCoursePage | the layout effect on `settled` | `retryButton.current` |
| StudentLessonsPage | the layout effect on `settled`; the row-focus effect is unchanged | `retryButton.current` |
| CabinetPage | the layout effect on `settled`; the join focus is unchanged | `retryButton.current` |
| AdminTeacherPage | the layout effect on `settled` | `retryButton.current` |

- **Check after the render** (all but JoinLinkPanel). A removed button leaves focus on `<body>` and its ref is null, so the check reads "not moved"; a control the person moved to stays active. After a failure the button is the same element. No focus has to be noted at the press.
- **JoinLinkPanel checks at the answer.** Its pending target `'create'` is shared with "Turn off", so the layout effect cannot tell a retry apart. When focus was moved, the success branch clears the pending target (`focusTarget`) and does not set `focusField`, so no later render can move focus late, in either branch (link loaded, no link). The failure branch already has the condition.

## Risks / Trade-offs

- [A person who used the skip link during a retry is still moved, as `<main>` counts as unmoved] → accepted, the helper's meaning (decision 8).
- [A person who moved away is not taken to the new content] → intended. StudentTeachersPage and AdminTeacherPage still announce it in their status region.
- [jsdom is not WebKit] → a mouse press in WebKit leaves focus on `<body>`, which counts as not moved.

## Tests

Unit tests only (Vitest, the page's existing test file): hold the retried request, focus the control the scenario names, release, assert that focus stays and the content or alert is shown. jsdom also drops focus to `<body>` when the focused button is removed, and no layout or browser behaviour changes, so no new e2e.

UI design: none, nothing visible changes; only where focus is after "Try again" is answered.
