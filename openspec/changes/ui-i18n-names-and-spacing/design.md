## Context

See proposal.md, "Why". Today `timeZones.ts` returns ids sorted by id; the four forms pass them
to the shared native `ui/Select`; the three tables print the id as a cell. `ru.json` is imported
by the app and by the Vitest suites alike.

## Goals / Non-Goals

**Goals:** one place that turns a zone id into text; one field component for the four forms; no
new dependency or token; existing tests keep their assertions.

**Non-Goals:** a combobox; changing `DataTable`; changing what the backend stores or accepts.

## Decisions

1. **Zone text.** A new module beside `timeZones.ts` (or in it) gives, for an id and a UI
   language: name (`Intl.DateTimeFormat(lang, { timeZone, timeZoneName: 'longGeneric' })`, the
   `timeZoneName` part) and offset (`en-US`, `longOffset`: "GMT+05:30" becomes "UTC+05:30", a
   bare "GMT" becomes "UTC+00:00"), at the current instant. `en-US` for the offset because it
   gives one form in Node, Chromium and WebKit.
   - A name that is itself an offset (starts with "GMT" or "UTC" followed by a sign or nothing)
     is dropped: full text "offset, id", row line "offset".
   - Any throw (unknown id, no `longGeneric` support) gives the raw id alone.
   - Full text `name (offset), id`; hint `offset, id`; row lines `name (offset)` and `id`.
2. **Order and search.** A new function orders by offset in minutes, then
   `Intl.Collator(lang)` over the name `Intl` returned, then id; ids with no offset come last.
   `timeZoneOptions` stays as it is (sorted by id, `timeZones.test.ts` unchanged). The search
   lower-cases with the UI language and matches a substring of the name, of the id with `_` as
   a space (the query likewise), or of the offset written four ways: `utc+03:00`, `utc+3`,
   `gmt+03:00`, `gmt+3` (minutes kept when not zero: `utc+5:30`). "+1" therefore also matches
   "+10" ("+3" does not match "+13"); that is substring search. A query of spaces counts as empty.
3. **Caching and cost.** Measured 2026-12-22 for the whole list (418-445 zones), names, offsets
   and sort: Chromium 63-94 ms, WebKit 283-305 ms, Node about 390 ms; creating the `<option>`s
   1-5 ms. Cache at module level, lazily per id: names per UI language, and the `en-US` offset
   formatter per id. The offset string is read from the cached formatter when a form or row is
   rendered, so a long-lived tab does not keep a pre-DST offset. A row computes only its own id.
4. **Field component.** `ui/TimeZoneSelect` (label, value, onChange, zones, error, required,
   disabled, `inputRef` to the select): a `<fieldset>` whose visible `<legend>` is `label`
   ("Time zone", the field label look), then the search field (label "Search zones", input
   `type="search"`, `autocomplete="off"`, the looks of `Field.module.css`, native appearance
   off as `SearchField.module.css` does), then the existing `Select` with the same `label`,
   `hideLabel`, `labels`, `hint` and `flush`; the hint and the error stay inside `Select`. The
   fieldset has no border or padding, `min-inline-size: 0`, `--space-block` below it, and
   `--space-adjacent` under the legend (a legend is not a flex item, so its gap is set on it or
   through an inner wrapper). It has two parts, `--space-inline` apart: the search part (label,
   input, muted line, `--space-adjacent` between them) and the select. The muted line exists only
   while the query is not empty or spaces: the `timeZone.matches` count, the same text as the
   announcement, or `timeZone.noMatches`. The input has the inset search icon of `SearchField`
   (`selectWrap`, `selectWithIcon`, `selectIcon` of `Field.module.css`, `SearchIcon`,
   `aria-hidden`), dimmed when the input is disabled (the existing
   `.select:disabled ~ .selectIcon` rule does not match an input). A fieldset,
   not `role="group"` with `aria-labelledby`, which `getByLabel("Time zone")` would
   also match. `SearchField` itself is not reused: it renders its own `<form>`, and these
   fields are inside a form; only its icon look is. `Select` gets an optional `id` so the input
   can point to it with `aria-controls`. Enter in the input calls `preventDefault`. The query
   is local state: typing does not clear errors or messages. The status region is the existing
   `LiveStatus`, mounted when the search input first gets focus and kept mounted: it is in the
   page, empty, before its text changes, and a form where nobody searches keeps its single
   status region. Alternatives: see proposal.md, Clarifications 7.
5. **Zone cell.** `ui/TimeZoneCell` with its own CSS module renders the two lines inside the
   existing cell; `DataTable` and its tracks are unchanged. A `<wbr>` follows each "/" of the id,
   on the id line and on a raw id alone, so the id breaks between its parts; it adds no text.
6. **One-letter words.** In `ru.json` the space after each of the 225 one-letter words becomes
   U+00A0 (written `\u00a0` or as the character, as the file already does), except inside
   «ст о л» in `items.reorder.mode.hint.letters`: `items/reorder/split.ts` treats a no-break
   space as content, so it would teach the wrong input. The check removes that quoted example
   from that one value and applies `/(?<![\p{L}\p{N}_-])\p{Script=Cyrillic} /u` to every leaf.
7. **Test-only transform.** A plugin in `vite.config.ts`, added only when `process.env.VITEST`
   is set, `enforce: 'pre'`, acting only on the id ending `/src/i18n/ru.json`: it replaces
   `(?<![\p{L}\p{N}_-])(\p{Script=Cyrillic})` followed by U+00A0 (character or `\u00a0` escape)
   with the letter and a plain space. `vite build` and the dev server never load it. The
   one-letter check reads the file with `readFileSync`, which no transform touches; it also
   asserts that the raw file has U+00A0 where the imported one has a space, so a transform that
   leaked into the check would show. Alternative: edit 86 tests in 36 files; rejected, open PRs
   edit those files. Cost: unit tests no longer see the shipped U+00A0 after a one-letter word.
   Playwright imports `ru.json` without Vite and sees the real value; its string matchers treat
   U+00A0 as a space, a regex or a `textContent` equality does not.

## Tests

Levels: R2-S11 (implicit submission is a browser behaviour) and the 360 part of R2-S7 are
Playwright; R2-S12 reload is Playwright against the real backend; R43-S7 stays in
`e2e/publicFrame.spec.ts`; the rest of R2-S6 to R2-S16 and R15-S5 are Vitest. Each title starts
with its ID. Literals: only zones without DST (Europe/Moscow, Asia/Tokyo, Africa/Nairobi,
Asia/Riyadh, Europe/Minsk, `Etc/GMT+3`, `Etc/GMT+10`, `Etc/GMT-13`, Asia/Kolkata) and the names
measured equal in the three engines (Moscow in en and ru); elsewhere compare with what the
runtime's `Intl` returns, or assert ids and their order. R2-S8's order was checked in Node 25;
the first letters that decide it are the same in the WebKit names measured for Moscow, but CI's
Node 26 was not measured. A test that searches America/New_York (DST) fixes the clock in
January; R2-S6 fixes it in July for the America/New_York offset. R2-S9 sets the browser's zone
to Europe/Moscow. A new test focuses the search input before it types, or the status region is
not mounted. While a query is typed the count or no-match text is on the page twice (the muted
line and the status region), so a test reads the one it means. The first R2-S6 test also
asserts that the legend is not visually hidden. Tests that do not read the zone list use
`test-timezones.fewTimeZones` (a zone form mount is about 0.4 s slower in jsdom).

Existing tests that change, none with fewer assertions:

- Cell or option text (Clarifications 18): `i18n/translations.test.tsx` (strip names and offsets,
  not only ids), `pages/AdminTeacherPage.test.tsx` (cell arrays), `pages/StudentsPage.test.tsx`
  (cell and option text), `pages/AdminTeachersPage.test.tsx` (option text).
- Field lists that gain the search input (Clarifications 22):
  `pages/StudentsPage.test.tsx` R2-S2 (the dialog's `label` texts gain "Search zones" before
  "Time zone") and `pages/JoinPage.test.tsx` R7-S5 (the label list behind the
  `main input, main select` comparison gains "Search zones" before "Time zone", so the later
  positions shift by one). `web-auth` R7-S5 and `web-teacher-students` R2-S2 stay true: the
  search input is part of the time zone field (R2-S6), whose legend is above it.
- Any assertion that the time zone select's `aria-describedby` is the error id alone now also
  gets the hint id.
- `i18n/copyRules.test.ts` (R15-S5) and `e2e/publicFrame.spec.ts` R43-S7 gain assertions.

The legend puts the text "Time zone" in each form twice (legend and hidden label). This breaks
no existing selector: no unit or e2e test reads a form's `timeZone` string by `getByText` or
`textContent` (searched in `frontend/src` and `frontend/e2e`), and every `getByLabelText` /
`getByLabel` of it still matches the one `<select>`, because a `<legend>` is not a label to
either library; table header queries are by the `columnheader` role. "Search zones" does not
contain "Time zone".

The existing status assertions stay true without an edit, because none of them focuses the
search input, so no second region is mounted: `ProfilePage.test.tsx` (the `findByRole('status')`
checks of a save and the "no form-level message" check of R17-S2),
`AdminTeachersPage.test.tsx` (R17-S1 and `statusRegion()`) and `e2e/fieldErrors.spec.ts`
(R17-S5 and R17-S7).

## UI design

### Screens touched

`/admin` (table, Add teacher dialog), `/admin/teachers/<id>` (students table),
`/teacher/students` (table, Add student dialog), `/join`, `/profile`, `/login` (help line), and
the line breaks of other Russian screens.

### Layout (desktop and 360 px)

One column in the field's width at both widths: "Time zone" legend, search label, input (inset
search icon) and, while a query is typed, the muted line, then the select (its label visually
hidden), hint, error; `--space-inline` between the muted line or input and the select,
`--space-adjacent` elsewhere inside the field, `--space-block` to the next field; full width at
360. In tables the zone column keeps its place
and track; the two lines wrap, the id after a "/" (`<wbr>`), with `overflow-wrap: anywhere` as
the last resort; no tooltip, no truncation.

```
Time zone                    | Anna Smith        Active   Moscow Standard Time (UTC+03:00)
Search zones                 | anna@example.com           Europe/Moscow
[(o) tokyo___________]       |
2 time zones                 |
                             |  (--space-inline)
[Moscow Standard Time ( v]   |
UTC+03:00, Europe/Moscow     |
```

### States per screen

| State | Time zone field | Zone cell |
|---|---|---|
| Default | chosen zone selected, hint for it, search empty | two lines |
| Filtered | matches plus the chosen zone; muted count between the input and the select, also announced | - |
| No match (empty) | muted no-match text in the count's place, also announced; select keeps the chosen zone | tables' empty states unchanged |
| Error | on the select (`aria-invalid`, message under the hint) | tables' error states unchanged |
| Loading | none: the list is local | unchanged |
| Disabled | profile saving: input and select natively disabled, the search icon dimmed | - |
| Success | unchanged per form | unchanged |
| Unknown stored id | option and hint show the raw id | raw id on one line |

`/login`: help line at the same place, size and colour (`Text`, muted, `text-wrap: pretty`);
only the break moves. Other Russian screens: wraps may shift by one word.

### Copy (i18n keys)

| Key | en | ru |
|---|---|---|
| `timeZone.search` | Search zones | Поиск часового пояса |
| `timeZone.noMatches` | No time zones match | Подходящих часовых поясов нет |
| `timeZone.matches_one` | {{count}} time zone | {{count}} часовой пояс |
| `timeZone.matches_few` | - | {{count}} часовых пояса |
| `timeZone.matches_many` | - | {{count}} часовых поясов |
| `timeZone.matches_other` | {{count}} time zones | {{count}} часового пояса |

In the bundle `{{count}}` and the noun are joined by U+00A0, as other counts are.

### a11y

The fieldset's legend "Time zone" names the group of both controls; the select's accessible
name stays "Time zone" (hidden label), the input's is "Search zones". Tab order: search input,
select. A dialog's first focus is unchanged; focus after a field error stays on the select. The input has
`aria-controls` to the select; while a query is typed it has `aria-describedby` to the muted line
(count or no match). The search icon is `aria-hidden`.
The count and the no-match text go to the `LiveStatus` region (mounted on the input's first
focus, decision 4) without moving focus. The hint is
the select's description; with an error the select is described by both. No key handler but
Enter on the input.

### Components and tokens

Reused: `Select`, `LiveStatus`, `SearchIcon`, the input, select, inset icon and hint looks of
`Field.module.css`, `DataTable`. New: `TimeZoneSelect`, `TimeZoneCell`. Tokens used: `--color-text`,
`--color-text-muted`, `--text-small`, `--line-height-small`, `--space-adjacent`,
`--space-inline`, `--space-block`, and those of the existing field styles. New tokens: none.

### Visual plan

- **Time zone field** (four forms). Hierarchy: the "Time zone" legend (600) primary, the select
  value next, the search input (inset search icon), the count or no-match line and the hint
  secondary. No new primary action. The line and the hint are `--text-small`, muted. Density:
  one field's gaps, with `--space-inline` between the search part and the select.
- **Zone cell** (three tables). Hierarchy: the person's name primary; zone name and offset
  regular text; the id tertiary (muted, `--text-small`, own line), the pattern of the email
  under the name.
- **Login help line.** No change of look.

### Live-check items

- `/admin` (admin, ru and en), `/teacher/students` (teacher, ru), `/admin/teachers/<id>`
  (admin, ru) at 360: long zone names wrap, no side scroll, rows readable. Not shots: phone
  width.
- Add teacher and Add student dialogs, `/profile`, `/join#token=…` (ru) at 360 on a real phone:
  native picker with long option text, search then pick, keyboard does not hide the select. Not
  shots: device behaviour.
- `/profile` (teacher): switch the UI language in the Profile menu with a query typed; value and
  query stay. Not a shot: interaction.
- `/login` (anonymous, ru) at 360, 768, 1280: no line ends on a one-letter word. Not shots
  beyond the crop: other widths and fonts.
- Keyboard pass on the field in one dialog: Tab, Enter in the search (no submit), Escape with
  the search empty closes the dialog; with a query typed, note whether the browser's Escape
  clears the query first. Not shots: interaction.
- Russian item editor hint and the lesson delete dialog at 360: U+00A0 causes no overflow. Not
  shots: unchanged layout.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- "Select: native `<select>` with `appearance: none` and an inset chevron icon" (`design-code.md#Components/Fields`)
- "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." (`design-code.md#Components/Fields`)
- "Input, textarea and select: height `--control-height` ... padding `0 var(--space-group)`, `--border-width` `--color-control-border`, `--radius`, surface fill" (`design-code.md#Components/Fields`)
- "Native elements first (`<button>`, `<a>`, `<input>`, `<select>`, `<dialog>`). Never add key handlers to a `<button>`" (`project-rules.md#Resolved conflicts`, C7)
- "Empty: text that says what is missing and, where there is one, a `src/ui/` action" (`design-code.md#States`)
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border ... `aria-invalid="true"` and `aria-describedby`." (`design-code.md#States`)
- "Never below `--text-small`." (`design-code.md#Type`)
- "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths ..., not by truncating." (`design-code.md#Layout and screens`)
- "At 360 every page fits without horizontal scroll" (`design-code.md#Layout and screens`)
- "Narrow: ... each row is a block with the name and status ... on the first line, the email and the time zone on the second" (`design-code.md#Components/Data table`)
- "UI copy goes through i18n: sentence case, neutral tone." (`project-rules.md#Base rules`)
- "a non-breaking space (U+00A0) between a number and its unit ... Always write ё" (`design-code.md#Copy and languages`)
- "Admin row action labels stay at most 24 characters" (`design-code.md#Copy and languages`)
- "`.ts` and `.tsx` files have no inline styles; pages ... import no CSS and set no `className`" (`project-rules.md#Base rules`)
- "Errors don't apologise" and "Name things by what users understand" (`frontend-design-copy.md#Writing in the interface`)
- "Use live regions to announce dynamic content changes without moving focus." (`accessibility.md#Live regions (4.1.3)`)
- "Set `text-wrap: balance` on headings ... and `text-wrap: pretty` on body copy. ... In a column too narrow for either to help, edit the copy or widen the column." (`visual-type.md#Line breaks`)

### Shot list (desktop 1280x800)

1. Full `/admin`, ru, rows with a short, a long and a UTC zone, before and after: the main table
   changes.
2. Full `/teacher/students`, ru, after only: the same cell as 1.
3. Full Add teacher dialog, en, closed state with the legend, search (with its icon) and hint,
   before and after: the new field.
4. Crop: the field with "+3" typed: the filtered state with its count line.
5. Crop: the field with no match: the empty state.
6. Crop: the `/profile` field, ru, a long name in the closed select with its hint: truncation.
7. Crop: the `/login` help line, ru, before and after: the line break.
8. Crop: the `/profile` field with a time zone error under the hint (mocked save answer with a
   `timeZone` field error): the error state.
9. Crop: the `/profile` field while a save is held: the disabled state.
10. Crop: the `/profile` field with the stored id "Mars/Olympus" (mocked profile answer; the
    backend refuses such an id): the unknown stored id.
11. Crop: two zone cells, "Etc/GMT+3" (offset and id) and "Mars/Olympus" (raw id on one line,
    mocked list answer): the cell's other forms.

## Risks / Trade-offs

- [Chromium lists `Europe/Kiev` and `Asia/Calcutta`, and names are regional: "Kyiv" or
  «Берлин» finds nothing] → accepted; the Latin id and the offset match.
- [A closed select cuts the long name before offset and id at 360] → the hint carries both.
- [A two-line zone cell is taller and, at 360, a Russian one wraps to 4-5 lines] → tops of the
  email and the zone cell stay aligned; e2e measures the cell, not the id text.
- [jsdom mounts of zone forms get slower; loaded runs already time out] → `fewTimeZones`.
- [Names differ between browsers] → tests compare with `Intl` outside the measured literals.
- [Escape in a search input with a query may be taken by the browser before the dialog] →
  native behaviour, live-check.
- [Merge risk: #850 adds 1 and #858 adds 2 `ru` strings that the new test rejects
  (`items.reorder.unitErrors.invalid`; `items.sort.unitErrors.REQUIRED` and `.invalid`)] →
  whoever merges second puts U+00A0 in them.
- [Merge risk: #862 adds `ru` `adminTeachers.create.noLink`, which the one-letter test
  rejects, edits `AdminTeachersPage.tsx` and `AdminTeachersPage.test.tsx` and modifies
  `web-admin-teachers` R1 and R2; #860 edits `copyRules.test.ts` and both bundles; #851 edits
  `AdminTeachersPage.tsx`, `JoinPage.tsx`, `StudentsPage.tsx` and both bundles] → merge
  `origin/main` with a plain merge commit; whoever merges second puts U+00A0 in the new
  string; this change edits no requirement of `web-admin-teachers`.

## Migration Plan

Frontend only, no data change; rollback is reverting the PR.
