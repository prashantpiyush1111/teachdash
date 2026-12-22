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
   "+10"; that is substring search. A query of spaces counts as empty.
3. **Caching and cost.** Measured 2026-12-22 for the whole list (418-445 zones), names, offsets
   and sort: Chromium 63-94 ms, WebKit 283-305 ms, Node about 390 ms; creating the `<option>`s
   1-5 ms. Cache at module level, lazily per id: names per UI language, and the `en-US` offset
   formatter per id. The offset string is read from the cached formatter when a form or row is
   rendered, so a long-lived tab does not keep a pre-DST offset. A row computes only its own id.
4. **Field component.** `ui/TimeZoneSelect` (label, value, onChange, zones, error, required,
   disabled, `inputRef` to the select): a wrapper with the search field (label "Search zones",
   input `type="search"`, `autocomplete="off"`, the looks of `Field.module.css`, native
   appearance off as `SearchField.module.css` does) and under it the existing `Select` with
   `labels` and `hint`. `SearchField` itself is not reused: it renders its own `<form>`, and
   these fields are inside a form. `Select` gets an optional `id` so the input can point to it
   with `aria-controls`. Enter in the input calls `preventDefault`. The query is local state:
   typing does not clear errors or messages. The status region is the existing `LiveStatus`.
   Alternatives: see proposal.md, Clarifications 7.
5. **Zone cell.** `ui/TimeZoneCell` with its own CSS module renders the two lines inside the
   existing cell; `DataTable` and its tracks are unchanged.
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
Asia/Riyadh, Europe/Minsk, `Etc/GMT+3`) and the names measured equal in the three engines
(Moscow in en and ru); elsewhere compare with what the runtime's `Intl` returns, or assert ids
and their order. R2-S8's order was checked in Node 25; the first letters that decide it are the
same in the WebKit names measured for Moscow, but CI's Node 26 was not measured. A test that
searches America/New_York (DST) asserts only which options remain. Tests that do not read the
zone list use `test-timezones.fewTimeZones` (a zone form mount is about 0.4 s slower in jsdom).

Existing tests that change, none with fewer assertions:

- Cell or option text (Clarifications 18): `i18n/translations.test.tsx` (strip names and offsets,
  not only ids), `pages/AdminTeacherPage.test.tsx` (cell arrays), `pages/StudentsPage.test.tsx`
  (cell and option text), `pages/AdminTeachersPage.test.tsx` (option text).
- Field lists that gain the search input, not named in Clarifications 18:
  `pages/StudentsPage.test.tsx` R2-S2 (the dialog's `label` texts gain "Search zones") and
  `pages/JoinPage.test.tsx` R7-S5 (the `main input, main select` list gains the input). The
  scenarios' field order stays true: the search input is part of the time zone field (R2-S6).
- Any assertion that the time zone select's `aria-describedby` is the error id alone now also
  gets the hint id.
- `i18n/copyRules.test.ts` (R15-S5) and `e2e/publicFrame.spec.ts` R43-S7 gain assertions.

## UI design

### Screens touched

`/admin` (table, Add teacher dialog), `/admin/teachers/<id>` (students table),
`/teacher/students` (table, Add student dialog), `/join`, `/profile`, `/login` (help line), and
the line breaks of other Russian screens.

### Layout (desktop and 360 px)

One column in the field's width at both widths: search label and input, "Time zone" label,
select, hint, error; `--space-adjacent` inside the field, `--space-block` to the next field;
full width at 360. In tables the zone column keeps its place and track; the two lines wrap, the
id with `overflow-wrap: anywhere`; no tooltip, no truncation.

```
Search zones                 | Anna Smith        Active   Moscow Standard Time (UTC+03:00)
[____________________]       | anna@example.com           Europe/Moscow
Time zone                    |
[Moscow Standard Time ( v]
UTC+03:00, Europe/Moscow
```

### States per screen

| State | Time zone field | Zone cell |
|---|---|---|
| Default | chosen zone selected, hint for it, search empty | two lines |
| Filtered | matches plus the chosen zone; count announced only | - |
| No match (empty) | muted text under the input; select keeps the chosen zone | tables' empty states unchanged |
| Error | on the select (`aria-invalid`, message under the hint) | tables' error states unchanged |
| Loading | none: the list is local | unchanged |
| Disabled | profile saving: input and select natively disabled | - |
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

Tab order: search input, select. A dialog's first focus is unchanged. The input has
`aria-controls` to the select; while there is no match it has `aria-describedby` to that text.
The count and the no-match text go to the `LiveStatus` region without moving focus. The hint is
the select's description; with an error the select is described by both. No key handler but
Enter on the input.

### Components and tokens

Reused: `Select`, `LiveStatus`, the input, select and hint looks of `Field.module.css`,
`DataTable`. New: `TimeZoneSelect`, `TimeZoneCell`. Tokens used: `--color-text`,
`--color-text-muted`, `--text-small`, `--line-height-small`, `--space-adjacent`,
`--space-block`, and those of the existing field styles. New tokens: none.

### Visual plan

- **Time zone field** (four forms). Hierarchy: the "Time zone" label (600) primary, the select
  value next, the search input and the hint secondary. No new primary action. Hint
  `--text-small`, muted. Density: one field's gaps.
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
3. Full Add teacher dialog, en, closed state with the hint, before and after: the new field.
4. Crop: the field with "+3" typed: the filtered state.
5. Crop: the field with no match: the empty state.
6. Crop: the `/profile` field, ru, a long name in the closed select with its hint: truncation.
7. Crop: the `/login` help line, ru, before and after: the line break.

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
- [Merge risk: #851 edits `AdminTeachersPage.tsx`, `JoinPage.tsx`, `StudentsPage.tsx` and both
  bundles; #862 modifies `web-admin-teachers` R1 and R2] → merge `origin/main` with a plain
  merge commit; this change edits no requirement of either.

## Migration Plan

Frontend only, no data change; rollback is reverting the PR.
