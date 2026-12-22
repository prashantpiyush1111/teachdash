# Tasks

## 1. Linear closing-`$` scan (frontend, issue item 1)

- [x] 1.1 In `frontend/src/ui/contentMarkdown.ts` add the scan memo of design decision 1 to `mathRule`; verify the existing tests of `contentMarkdown.test.ts` and `Content.test.tsx` pass unchanged.
- [x] 1.2 In `contentMarkdown.test.ts` move `timed` to file scope (R5-S32 bounds unchanged) and add the timing tests of design decision 3: `[web-content-items/R4-S15]` for `[$1` and `[web-content-items/R5-S15]` for `$1`, 100000 characters, no `data-formula`; verify both fail on the old rule and pass with the memo.
- [x] 1.3 In the same file add three regression cases titled `[web-content-items/R5-S3]`, each with its exact output (attributes of the formula `span` other than `data-formula` left out here); verify they pass before and after 1.1.
  - `[$a](https://x.y) b$` (a formula runs from the `$` in the label over the address, so there is no link): `<p>[<span data-formula="inline">a](https://x.y) b</span></p>`.
  - `'$1'.repeat(1200) + ' ' + 'a'.repeat(2000) + ' $x$'` (a formula after a long run of failed openers): `'<p>' + '$1'.repeat(1200) + ' ' + 'a'.repeat(2000) + ' <span data-formula="inline">x</span></p>'`.
  - `'$1'.repeat(1200) + '\n\n$x$'` (the memo of one paragraph does not reach the next): `'<p>' + '$1'.repeat(1200) + '</p>\n<p><span data-formula="inline">x</span></p>'`.

## 2. Empty links (frontend, issue item 2)

- [x] 2.1 Add the empty-link rule of design decision 2 to `dropUnsafeLinksAndImages`, and one test `[web-content-items/R4-S18]` in `Content.test.tsx` with both runs of the scenario, among them the `` [` `](...) ``, `[![ ](i.png)](...)`, line-break-only and `[![$x$](i.png)](...)` labels in the first and `[a&#8203;](...)` in the second (plus `&shy;` and `&#x3164;` labels as more invisible characters); verify it fails before the rule and passes after, and that R4-S6, R4-S8, R4-S16 and R4-S17 still pass.

## 3. Archived `ui-content-render` documents (issue items 3 and 4)

- [x] 3.1 Edit the archived `design.md` items 4 and 5 and the A11y bullet as design decision 5 lists; verify by reading each against `contentMarkdown.ts`.
- [x] 3.2 Copy the R4 paragraph that is on `main` today (`git show origin/main:openspec/specs/web-content-items/spec.md`) into the archived delta copy; verify the two paragraphs are identical. Issue item 4 itself is already met on `main` (c4f8a7ac): tick it on that basis.

## 4. Test tidying (frontend, issue item 5)

- [x] 4.1 Drop `toContain('here')` from R4-S17 in `Content.test.tsx`; verify the test passes.
- [x] 4.2 In `frontend/e2e/contentRender.spec.ts` R6-S4 replace the duplicate `scrollWidth` check with the far-cell assertions of design decision 4; verify R6-S4 passes on desktop-chromium in `en` and `ru` (`--grep "R6-S4"`).
- [ ] 4.3 A fresh `reviewer` checks the test diff of 1.2, 4.1 and 4.2 against the scenarios (nothing checked less); verify its report has no open finding.

## 5. Archived `ui-formula-block` wording

- [x] 5.1 Apply the F10 and 03:13 edits of design decision 5 to the archived `design.md` and `proposal.md`; verify with `grep -n "space-block\|space-adjacent"` in both files that no line still says the old thing, and check the decision 2 additions against `mathBlockRule`.

## 6. Slice checks

- [x] 6.1 Run the frontend unit tests, lint and build and `scripts/check-scenario-coverage.sh`; verify all pass, and that no rendered pixel changes other than the underline of a dropped link with a blank label and the antialiasing of the glyph right after a dropped link between words (else raise a `QUESTION`, proposal Clarifications 6, 12 and 14).

## Workflow follow-up

- Full Playwright suite on the three projects by the `test-runner`; live-check items of design.md.
- PR "Decisions to check": the decisions of the proposal; issue #572 must stay open or be reopened after the merge, although the PR says `Closes #572`; #573 follows this issue's merge.
- Code review gate, archive in the same PR, mark the PR ready for the final code owner review.
