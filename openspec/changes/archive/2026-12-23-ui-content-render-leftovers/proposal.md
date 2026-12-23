# Proposal

## Why

The reviews of `ui-formula-block` and `ui-content-render-robustness` left edge cases in the `$$` parser (issue #867): a closing line or a backslash that breaks a formula into an error node, a cap counted two ways, and an outdented `$$` line shown as code with its dollar signs. The same issue asks for a decision on formulas in image alt text and for three scenario titles to be renamed.

## Clarifications

Item 1 is the engineer's own answer. Items 2 to 18 were decided by the main agent on the engineer's delegation, through the orchestrator.

1. **Is the content heading scale (last checklist item) part of this PR?** Asked as a stop-list question. Options: take it into this PR; leave it out and note it on the issue. Engineer: "По рекомендациям" ("as recommended"). The main agent read it as its recommendation: the item is left OUT of this PR and noted on the issue; `.headingLarge`, the design code and tokens are not touched; the item stays open for the engineer. Undo: take the item in a later PR of #867. Engineer must look.
2. **Which closing rule does a multi-line `$$` block have (D-1)?** Options: table A of the research report; the issue's rule without the backslash count. Choice: table A in full; `$$` / `a` / `b $$c$$` stays as it is now. Reason: the issue's proposal plus its "same class" case. Undo: revert the condition in `mathBlockRule`.
3. **Does a backslash before `$$` count on one line (D-2)?** Options: skip `\x` pairs in the one-line search; leave as is. Choice: skip pairs, table B (`$$a\$$` alone is text, `$$x = 5\$$$` a display block). Reason: the issue's suggested fix; block and inline agree. Undo: revert the search. One row of table B was wrong (the research prototype was broken there): for the lines `$$a\$$`, `b$$` the options were to follow the rule (one display block with the source of both lines, an error node) or to bar a multi-line block after an escaped `$$`. Choice: follow the rule. Reason: no extra condition. Undo: add the condition.
4. **How is the 2000-character cap counted (D-3)?** Options: trimmed everywhere; raw everywhere; keep both. Choice: trimmed everywhere, stated in R5-S15. Reason: no text that is a formula now turns into text; raw would break the common `$$` + newline layout at the limit. Undo: a few lines in `mathRule`.
5. **What does a display-only source drawn inline show (D-4)?** Options: state it in the spec (the error node stays); draw as text; display mode inline. Choice: spec statement and new scenario, no code. Reason: nothing to undo; text needs a name list that follows KaTeX; display mode in a sentence contradicts R5-S26 and the engineer's decision on #412. Undo: remove the scenario.
6. **Which outdent conditions are taken (D-5)?** Options: both; only the code-block one; leave the item out. Choice: both. An outdented formula after a wide list marker is inline in the item, not a block. Reason: both are in the issue, no input loses a group. Undo: each condition is separate.
7. **Does an image alt keep a formula (D-6)?** Options: A source with dollars (the researcher's recommendation); B without dollars; C stays dropped, stated in the spec; D drawn. Choice: C. Reason: easiest to undo (no code), and A, B and D reverse the THEN of R4-S18 for `[![$x$](i.png)](https://d.com)`, a changed expectation of an existing test. Cost: the reader does not see the formula of such an alt. Undo: take A later, one branch in `altText` plus the R4-S18 input. Engineer must look.
8. **When are the scenario titles renamed (D-7)?** Options: (a) in the main spec in the spec phase; (b) at archive. Choice: (a), main spec and delta in one commit, with the new titles in the delta. Reason: the critic and the gate see them and `validate` stays green; (b) is an unreviewed edit after the reviews. Undo: revert the commit. Test titles that quote the old names change in the code phase (title text only).
9. **Which new scenario IDs (D-8)?** Options: new scenarios; fold into R5-S31, R5-S9 and R5-S14. Choice: R5-S34 (backslash), R5-S35 (display-only source), R5-S36 (outdented `$$`); the free R4-S19 is not used. Reason: each needs a test of its own. Undo: fold them back.
10. **Which screenshots (D-9)?** Options: 3-5 full screens; two crops; none. Choice: one element crop before and one after, per the researcher's shot list. Reason: no screen, component or CSS changes; only which existing rendering a text gets. Undo: take more shots before the code gate.
11. **One PR or two (D-10)?** Options: all seven items in one PR; the listed order with the rest in a second PR of #867 (the issue allows it). Choice: one PR; a second is not needed. Undo: move items to a second PR.
12. **Do the points "decided by sources" stand (D-11)?** No new token, component, i18n key, focus order or `aria-*`: accepted. Undo: reopen the point in review.
13. **How were the alt text, rename timing, cap and display-only questions classed?** Not stop-list items: decided from the researcher's options, easiest to undo, each logged above.
14. **What if the PR grows too large?** Items in the listed order, the rest in a second PR of #867.
15. **What is the order with #573 and #572?** This change goes before #573 (which also modifies R4). #572 is merged.
16. **Which research angles?** One `frontend-researcher` over the parser cases, options and spec and test impact.
17. **Which existing tests change (code phase, run decision)?** Titles only: R4-S16, R5-S2 and the first R5-S14 test in `Content.test.tsx`, R5-S2 in `contentRender.spec.ts`. Inputs added after the old assertions: R4-S8, the second R5-S14 test and R5-S31; R5-S15 gets a second test. Reason: the approved delta renames and extends these scenarios. No assertion is dropped or loosened; a fresh `reviewer` checked the test diff (`reviewer-1.md`), and its two findings add inputs to R5-S36 and R5-S14. Undo: revert the test commits. Engineer must look.
18. **Which string does KaTeX get for an inline `$$` formula (code gate, F1)?** Options: the counted, trimmed string, keeping one space when it ends in an odd number of backslashes; count only the space, tab and newline padding that KaTeX ignores. Choice: the counted string with that one space. Reason: white space such as U+00A0 is drawn by KaTeX, so 90000 of them around `x` pass the cap and one call takes about 8 s; the counted and the drawn string must be the same. A plain trim would turn the working `x $$a\ $$ y` into an error node; the other option is a second definition of white space beside the block path's `trim()`. Undo: a few lines in `mathRule`.

### Research angles and conclusions

- One angle, parser cases, options and spec and test impact (frontend-researcher-1, `.agents/reports/ui-content-render-leftovers/frontend-researcher-1.md`): all seven items fit one small PR in `frontend/src/ui/contentMarkdown.ts`, with no CSS, component, copy or token change. Six claims reproduce; `multline` does not (KaTeX 0.19.1 has no such environment). With the alt option taken (C), no expectation of an existing unit test changes.

## What Changes

- A multi-line `$$` block: a later line that starts with `$$` closes it only when it is bare, and an escaped `$$` does not close it.
- A one-line `$$` block skips escaped characters, so `$$x = 5\$$$` is a display formula and `$$a\$$` is text.
- The 2000-character cap counts the source without the white space around it on every path.
- A `$$` line outdented from an item, ending in a paragraph, of a list that is not nested is no longer shown as code; a column-1 `$$` block after a nested list is a display formula.
- Stated in the spec with no code change: a display-only source drawn inline shows the error node; a formula in a one-line image alt is left out of the shown text, while a `$$` line inside an alt wins as a block.
- Three scenario titles are renamed (R4-S16, R5-S2, R5-S14), with the test titles that quote them.
- Stored text that holds these cases renders differently after the change; no data changes.

## Out of Scope

- The content heading scale (stays open on #867): `.headingLarge`, the design code and every token.
- A formula in an image alt text (option C).
- The items of #573.
- F5 of the spec critique, already in `main`, is recorded on #573 (a refused over-cap `$$` pair leaves its closer free to open a formula).
- No new requirement, dependency, migration, component, copy or CSS.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: R4 (R4-S8 states the alt text rule; R4-S16 renamed) and R5 (R5-S14, R5-S15 and R5-S31 extended; new R5-S34, R5-S35, R5-S36; R5-S2 and R5-S14 renamed). Requirement texts are unchanged.

## Impact

- `frontend/src/ui/contentMarkdown.ts`; tests in `contentMarkdown.test.ts`, `Content.test.tsx` and `frontend/e2e/contentRender.spec.ts`. No change to `Content.tsx`.
- Views that show teacher text: builder preview, lesson preview, student lesson page.
- No backend, API or dependency change.
