## Context

See proposal.md. `LessonPreviewPage` passes `preview.contentLanguage ?? uiLanguage` to each `View`. With `''` instead, only `ui/Content.tsx` (theory, free-text prompt) and the gap-fill paragraph and inputs would render `lang=""`; every other `View` already omits it.

UI design: none, only the DOM `lang` attribute changes and the inherited language (`<html lang>`) equals the one stamped today.

## Decisions

- **Option (a): the page passes `''`, and `Content` and the gap-fill `View` omit the attribute for `''` (`lang || undefined`).** It matches the results page and the registry's `''` contract, touches about four files, and changes nothing for callers that pass a real code (student page, editor preview, results page).
- **Rejected (b): keep passing the UI language and suppress the attribute** through a new flag in `ViewProps`. A wrapper cannot remove a child's attribute, so every `View` would have to change, several of them in open PRs.
- **Rejected (c): reword the spec only.** No code change, but it keeps the preview different from the results page, and the decision is that the code follows the spec's outcome (D1).
- The `''` contract is noted on `ViewProps` in `items/registry.ts`.

## Testing

For the no-course-language case the test asserts that the attribute is absent, not that it has another value. For each of the item's text and inputs, `element.closest('[lang]:not(html)')` is `null`: neither the element (`hasAttribute('lang')` is `false`) nor any ancestor below the document root has one. `lang=""` matches `[lang]`, so it is a failure. A bare `closest('[lang]')` is not used, because it reaches `<html lang>`. jsdom is enough; no Playwright test changes.

## Risks / Trade-offs

- [A later `View` stamps `lang={lang}` unguarded] -> the registry comment; the R22-S8 test covers only the types it mounts.
- [#851 also edits `LessonPreviewPage.tsx`] -> the edit here stays on the `lang` line, its variable and its comment.

## Migration Plan

No migrations and no new dependencies. Rollback is a revert.
