## Why

On the lesson preview, when the course read failed there is no course language, yet the item's text and inputs carry a `lang` attribute (the UI language), while web-content-items R22-S8 and R22-S11 ask for none (#742). The page passes the UI language to every `View`, and a `View` stamps what it gets.

## Clarifications

All decided by the main agent on the engineer's delegation.

- **D1.** Which side changes? The code follows the spec's outcome (no `lang`); the spec is not reworded to keep the stamp. The preview page passes `''` when there is no course language, as the results page does and as the item registry already defines `''` for `AnswerResult`.
- **D2.** Spec change? The smallest: MODIFIED R22, only the clause in S8 and S11. The `View` receives no content language (an empty `lang`); the item's text and inputs carry no `lang` attribute, not even an empty one, and inherit the document's UI language. Hints a `View` itself marks with the UI language (link hint, "Choose", empty lines) keep their `lang`. No new requirement or scenario.
- **D3.** Where are `lang=""` leaks fixed? At source: `ui/Content.tsx` (theory, free-text prompt) and the gap-fill paragraph and inputs. The `''` contract comment is added to `ViewProps` in `items/registry.ts`. All other `View`s already guard `''`.
- **D4.** Existing test? The R22-S8 test in `LessonPreviewPage.test.tsx` changes its two `lang` assertions, which assert the bug. The number of assertions stays or grows; the THEN outcome "no lang" is unchanged. A fresh `reviewer` checks the test diff in the code phase, and it is listed under "Engineer must look". `''` coverage is added for theory, free text and gap-fill.
- **D5.** Out of scope: the student lesson page (web-student-content R3-S6 requires the UI language as `lang`), `EditorPane`, the link-state reader (#853), the frame banner of #851. The edit in `LessonPreviewPage.tsx` stays minimal.
- **D6.** UI design: none. Only a DOM attribute changes and the inherited language equals the one stamped today. No screenshots.

## Research

One angle, the frontend: which `View`s would render `lang=""` and which fix to take. Conclusion: passing `''` leaks in four places (theory and free-text prompt through `Content`, the gap-fill paragraph and inputs); no other logic on the preview path reads `lang`; fix the page and those places.

## What Changes

- The preview page passes an empty content language when there is no course language.
- `Content` and the gap-fill `View` render no `lang` attribute for an empty language.
- R22-S8 and R22-S11 say that the `View` receives no content language instead of the UI language.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: R22 (clauses in S8 and S11).

## Out of scope

- The student lesson page, `EditorPane`, the link state (#853) and the frame banner (#851).

## Impact

Frontend only: `pages/LessonPreviewPage.tsx`, `ui/Content.tsx`, `items/gapFill/entry.tsx`, a comment in `items/registry.ts`, and tests. No backend, API, dependency or migration.
