## Clarifications

"(E)" marks the engineer's own decisions; "(M)" marks those decided by the main agent on the
engineer's delegation (unattended run, issue #560).

1. (M) The issue text is the scope: 2 checklist items, no new requirement; scenarios of existing requirements are edited in `web-admin-teachers`, `web-teacher-students` and `web-auth` where an item names them. Item 1's design is fixed by the issue: the `Intl` `longGeneric` name in the UI language plus the UTC offset; sort by offset, then name; search over the translated name, the IANA id and the offset; the IANA id visible as secondary text; the stored value stays the IANA id.
2. (E, 2026-12-22) Agents may edit `.agents/design/` where the issue asks. For #560: exactly one line in `design-code.md` "Copy and languages" (a one-letter Russian word is followed by U+00A0). This supersedes the issue line "edit is made by the engineer".
3. (E, 2026-12-22) No parking: unanswered points take the recommended or easiest-to-undo option and are logged. No token, radius, shadow or dependency is added or changed; an item needing one is left out and logged.
4. (M) Stay inside the issue's scope.
5. (M) Do not modify requirements that open PRs modify: `web-auth` R2, R5, R6; `web-client` R12, R29, R36, R42; `web-admin-teachers` R5; `web-content-structure` R5, R9; `web-course-students` R1 (plus the item capabilities of open item PRs). Widened: #862 (`ui-admin-api-guards`) modifies `web-admin-teachers` R1 and R2, so this change edits no requirement of `web-admin-teachers`. No existing scenario text there becomes false, because the IANA id stays visible.
6. (M) The shared time zone select shows the same names everywhere it is used; only scenarios whose text would become false are edited.
7. (M) Control: a search input (`type=search`) above the existing native `<select>`, in one new shared `src/ui` component used on all four forms (create teacher, Add student, `/join`, `/profile`). A native select alone cannot search; an own combobox would rewrite `web-client` R13, R28, R30 and every select test; a `datalist` would show ids and allow free text.
8. (M) Option text "Moscow Standard Time (UTC+03:00), Europe/Moscow"; a hint under the select "UTC+03:00, Europe/Moscow" for the chosen zone (a closed select cuts long names at 360). An option cannot be styled, so the hint and the rows are where the id is visually secondary.
9. (M) Offset in the "UTC+03:00" form, for the current instant. A zone whose `Intl` name is only an offset shows the offset once ("UTC+00:00, UTC"). The search accepts "+3", "+03", "utc+3", "gmt+3". An id `Intl` does not know (or no `longGeneric` support) shows the raw id and does not fail.
10. (M) Rows of all three tables (admin teachers, teacher's Students, admin's view of a teacher's students): line 1 name and offset, line 2 the id, muted small text; wraps, never cut.
11. (M) Order: current offset, then name by the UI language collation, then id. No pinning. The browser's zone stays preselected. A language switch re-sorts and keeps value and query. Names are cached per UI language.
12. (M) Search: case-insensitive substring over name, id (`_` read as a space) and offset; the chosen zone always stays an option; no match shows muted text under the input; the count is announced through the existing `LiveStatus`. Enter in the search does not submit. Labels: en "Search zones" (a label containing "Time zone" makes 6 e2e locators ambiguous), ru «Поиск часового пояса».
13. (M) Spec home: `web-client` R2 (an exception for `Intl` zone names in "every string comes from the resources", new scenarios for en and ru), `web-client` R15-S5 (the one-letter rule), `web-client` R43-S7 (`login.linkHint`; the issue says `web-auth`, but no `web-auth` scenario names that line).
14. (M) One-letter rule: every one-letter Cyrillic word followed by a normal space fails, `/(?<![\p{L}\p{N}_-])\p{Script=Cyrillic} /u` over every `ru` leaf. One exception: the typed example «ст о л» inside `items.reorder.mode.hint.letters` stays as is, because it is input the teacher types with normal spaces and `web-item-reorder` R2-S11 quotes it; only that quoted example is left out, the rest of the string is checked.
15. (M) `design-code.md` line: "In Russian copy a one-letter word is followed by a non-breaking space (U+00A0)."
16. (M) Existing unit tests: a test-only Vite transform (Vitest only, never in a build) gives them `ru.json` with the U+00A0 after a one-letter word as a plain space, so 86 tests in 36 files need no edit; the new bundle test reads the raw file. Reason: those files are edited by open PRs. No assertion is weakened. The engineer must look at this.
17. (M) Left out: the « и » joined in code in `items/reorder/Editor.tsx` and the ru mail templates (outside the issue's `ru.json` wording). Open PRs #850 (1 string) and #858 (2 strings) add `ru` strings the new test rejects: whoever merges second fixes them.
18. (M) Existing tests whose exact cell or option text changes (`translations.test.tsx`, `AdminTeacherPage.test.tsx`, `StudentsPage.test.tsx`, `AdminTeachersPage.test.tsx`) are updated to the new text with no fewer assertions; a run decision, a fresh reviewer checks that test diff.

After `frontend-spec-critic-1`, all decided by the main agent on the engineer's delegation:

19. (M) The time zone field is a `<fieldset>` whose visible legend "Time zone" comes first and names both controls; then the search input with its visible label "Search zones" / «Поиск часового пояса»; then the native select with its existing "Time zone" label visually hidden (the existing `hideLabel` prop); then hint and error. A fieldset, not `role=group` with `aria-labelledby`, because the latter would also match `getByLabel("Time zone")`. The legend uses the existing field label look; no new token.
20. (M) The `LiveStatus` is mounted when the search input first gets focus and stays mounted (it is in the page before its text changes), so forms where nobody searches keep a single status region and no existing test changes for this.
21. (M) The `TARGET_ACCOUNT_DEACTIVATED` sentence stays in `web-client` R2; detail about zones moves to scenarios to keep the 500-character limit.
22. (M) Two more existing tests change because the search input is a new control: the `StudentsPage.test.tsx` R2-S2 label list and the `JoinPage.test.tsx` R7-S5 input list (as decision 18, no fewer assertions).

During the code phase, decided by the main agent on the engineer's delegation:

23. (M) Two existing e2e tests that design.md does not name were edited because they compare Russian text exactly, no assertion removed: `e2e/itemTest.spec.ts` (two `RegExp` names read U+00A0 as a space, as `getByRole` does) and `e2e/items.spec.ts` R8-S13 (the `ru` literal has U+00A0 after «в»). The Vitest transform of decision 16 rewrites the parsed JSON values, not the source text as design.md decision 7 words it; the effect is the same.
24. (M) #850, #858 and #862 are merged and their `ru` strings have U+00A0 on this branch; the merge-order notes (decision 17, design.md "Risks") now apply only to other open PRs that add `ru` strings.
25. (M) `e2e/selectArrow.spec.ts` R13-S4, not named in design.md, compares the arrow's position in the document, not in the viewport, with the same tolerance and assertions: on `phone-safari` the taller form puts Save under the tab bar, so the click scrolls the page by 13 px while the field itself does not move.

After review round 1 of the code gate:

26. (M) `visual-reviewer` F1, accepted: the gap between the search part (label, input, muted line) and the select is `--space-inline`; the muted line sits inside the search part, `--space-adjacent` under the input. This replaces that part of design.md decision 4 and "Layout".
27. (M) `visual-reviewer` F2, accepted: while a query is typed, the muted line between the input and the select shows the number of matching zones, with the same text as the announcement (`timeZone.matches`), or "No time zones match"; it describes the input in both cases. There is no line with an empty or spaces-only query. The status region is unchanged. This supersedes the "count is announced only" part of decision 12.
28. (M) `visual-reviewer` F3, accepted: the search input has the inset search icon with the look of `SearchField` (`aria-hidden`), dimmed when the input is disabled. The rendered form of `SearchField` is still not reused.
29. (M) `visual-reviewer` F4, accepted: a `<wbr>` follows each "/" of an id in the zone cell, on the raw-id line too; `overflow-wrap: anywhere` stays as the last resort.
30. (M) `code-gate-reviewer` F1, accepted: the R2-S6 test also asserts that the legend is not visually hidden (a test fix).

### Research

One angle, agreed by the main agent on the engineer's delegation (`frontend-researcher`): where
time zones and Russian copy are shown, which control meets the search clause, what `Intl` gives
in Node, Chromium and WebKit, and what the one-letter rule touches. Conclusions:

- A native select plus a filter input, with the IANA id kept visible, meets every clause and
  makes no existing scenario text false.
- `Intl` names, zone lists and offset-only names differ between engines; a stored id can be
  unknown to `Intl`, because the backend accepts any Java `ZoneId`.
- Names, offsets and sorting for the whole list cost about 60-390 ms, so they are cached.
- 225 one-letter words in 162 of 917 `ru` strings; replacing the space fails 86 unit tests in
  36 files unless the tests read plain spaces. The login help line is `web-client` R43-S7.

## Why

A Russian-speaking user sees time zones as raw IANA ids, in an order that does not help to find
a zone, and Russian text can end a line on a one-letter word (the login help line does at desktop
width). Issue #560 replaces #213 and #307.

## What Changes

- Every time zone select shows each zone as its name in the UI language, its UTC offset and its
  IANA id, ordered by offset then name, with a search input above it over all three, a visible
  match count while a query is typed, and a hint for the chosen zone. The stored and sent value stays the IANA id.
- The three tables with a time zone column show name and offset, with the id on a second line.
- Every one-letter word in `ru.json` is followed by U+00A0; a unit test enforces it; one line in
  `design-code.md` states the rule.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R2 (zone names come from `Intl`; new scenarios R2-S6 to R2-S16), R15 (R15-S5,
  the one-letter rule), R43 (R43-S7, the login help line).

## Out of scope

- The « и » joined in code in `items/reorder/Editor.tsx`, and the Russian mail templates.
- City names in Russian: a city that no Russian zone name holds is not found by it («Берлин»
  or «Киев» finds nothing; the Latin id and the offset still match), alias search ("Kyiv" where the browser lists `Europe/Kiev`), pinned or
  recent zones, an own combobox.
- Requirements of `web-admin-teachers`, `web-auth`, `web-teacher-students`, `web-profile` and
  item capabilities.
- Backend, API and database: unchanged.

## Impact

- `frontend/` only: `timeZones.ts`, a new `TimeZoneSelect` and zone cell in `src/ui`, `Select`
  (an optional `id`), four forms, three tables, `en.json`, `ru.json`, `vite.config.ts` (test-only
  transform), unit and e2e tests.
- `.agents/design/design-code.md`: one line.
- No new dependency, token or migration.
- Merge risk with open PRs #850, #851, #858, #860 and #862 (design.md).
