# Design

## Context

See proposal.md, "Why". `frontend/src/pages/JoinLinkPanel.tsx` renders `Panel` and passes `reserve` (the hidden no-link text plus the room of a button) only while `link === undefined && !loadFailed`. `Panel` has no other user; `ErrorWithRetry` is used by many pages.

Measured panel heights on main (px, loading / load error): 1280 `en` and `ru` 140 / 133; 360 `en` 164 / 133; 360 `ru` 164 / 156 (mouse; touch devices add 4).

## Goals / Non-Goals

**Goals:**
- One panel height for loading, load error, retry pending and no link.

**Non-Goals:**
- The height with a link; focus after a retry (#900).
- Any change to `Panel`, `ErrorWithRetry`, CSS or tokens.

## Decisions

1. **Pass `reserve` whenever `link === undefined`** (proposal D1). The panel lays the reserve and the content in one grid cell, so the taller one sets the height.
2. **The height is proven in e2e only** (proposal D4): jsdom has no layout. No new dependency, no Flyway migration.

## Risks / Trade-offs

- [The `loadFailed` text must take at least one line fewer than the no-link text, or the error state grows past the reserve and the step comes back] → true at every width measured; the R4-S18 e2e catches a longer text in `en` and `ru`, at 1280 and 360 only.
- [In the error state the `ErrorWithRetry` box now fills the grid cell] → it has no background, so nothing shows; "Try again" is pressed with a real click in R4-S18, and web-client R31-S12 (`errorBanner`) covers the banner and button place.
- [Blank space under "Try again"] → accepted (proposal D2).

## Migration Plan

None: deployed with the frontend. Rollback is reverting the condition.

## Existing tests this change edits

- `frontend/src/pages/StudentsJoinLink.test.tsx`, "[web-teacher-students/R4-S15] A failed load reserves no height" (proposal D5, **engineer must look**): the last assertion is inverted (`data-reserve` equals the no-link text, not undefined), the test gets the ID R4-S18 and a title that says so. No assertion is dropped. R4-S15 keeps its other test.
- Same file, test "[web-client/R31-S11] A join-link message arrives with its box (%s)": its two comments "box that appears" follow the new wording; the title stays, as the scenario title does. Assertions are added in both runs for the box that was already there; none is dropped or changed (proposal D6).

## UI design

### Screens touched

- `/teacher/students`: the join-link panel in the load error (also while the retry is pending).

### Layout (desktop and 360 px)

The banner at the panel's content width, `--space-block`, "Try again" at the left edge; top aligned. The panel is as tall as with no link: 140px at 1280, 168px at 360 `en` on a touch device; free space falls under the button.

### States per screen (empty, error, loading, disabled, success)

- Loading and no link (empty): unchanged; they set the height.
- Error: same content, taller panel. Retry pending looks as today (the button `aria-disabled`), same height.
- Success with a link: unchanged; the panel grows.

### Copy (i18n keys and text)

No change. The hidden reserve uses the existing `students.joinLink.none`.

### A11y (focus order, keyboard, aria-*)

No change. The hidden copy is `visibility: hidden`, so it is not announced.

### Components and tokens (reused or new)

Reused unchanged: `Panel`, `ErrorWithRetry`. Existing tokens only (`--space-group`, `--space-block`, `--space-inline`, `--control-height`). None new.

### Visual plan per screen and state

**`/teacher/students`, join-link panel, load error (also retry pending)**
- Hierarchy: the danger banner first, "Try again" (secondary) second; the page header's "Add student" stays the page primary.
- Layout: banner at the panel's content width, `--space-block`, button at the left edge; top aligned. Height = the hidden no-link reserve; free space falls under the button.
- Tokens: existing only; none new. Components: `Panel` + `ErrorWithRetry`, unchanged.
- Density: unchanged; 1280 panel 140px (was 133), 360 touch `en` 168px (was 137).

**Loading and no link**: unchanged; they set the height the error now matches.

### Live-check items

Every item needs a teacher with at least one student, so that the table is under the panel.

1. `/teacher/students`, teacher, `en`, 360px: open "Join link" with the join-link request blocked; load error, then "Try again": the table does not move. Not a shot: phone width.
2. Same, `ru`, 360px: banner on two lines, table still. Not a shot: phone width and locale.
3. Same, `ru`, 1280px. Not a shot: other locale.
4. Same, 320px (or 400% zoom), `ru`: no horizontal scroll, no move. Not a shot: beyond the list; the e2e stops at 360.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Components/Data table`: "Its states with no link in it (loading, load error, no link) use `Panel` in `src/ui`: the same box (a `<section>`, surface fill, `--color-divider` edge, `--radius`, `--space-group` padding, at most `--content-width`); its optional `reserve` text keeps the height of the state that follows (a hidden copy of that text plus the room of a button below it), so nothing under the panel jumps."
- `design-code.md#States`: "Page loading is the text "Loading…" in the page body, with no spinner or skeleton until lists are real." "Space is reserved for what has a known height".
- `design-code.md#States`: the focus-keeping pending retry: "`aria-disabled="true"` and no native `disabled`, so focus stays on it; its label and edge are dimmed with `--opacity-disabled` […] presses ignored, no `aria-busy`."
- `design-code.md#Components/Banner`: "A banner fills its column or container, also when it has a retry; the retry button sits below it at its own width."
- `design-code.md#Components/Dialog` (precedent for one height across states): "A dialog whose body is one loaded field keeps its height between loading, ready and load error".
- `design-code.md#Space and shape`: "Parents lay children out with `gap`; components do not carry outer margins."
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths […], not by truncating."
- `design-code.md#Accessibility`: "Error banners `role="alert"`, success and neutral `role="status"`".
- `project-rules.md` base rules, C3: "CSS has no raw colours and no raw px or rem lengths"; "Reuse an existing token first".
- `visual-criteria.md` 6: "Do empty, loading and error states keep the layout steady, with no jumps?"

### Shot list

Desktop 1280x800, `en`. Folder `frontend/screenshots/ui-join-panel-error-step/`. One full screen instead of 3-5: one state of one panel changes.

1. Full, after: `/teacher/students` with the panel in the load error. Reason: the changed screen.
2. Crop, before: the load-error panel with the table header under it, from the code before the change. Reason: shows the step.
3. Crop, after: the same in the load error. Reason: the changed state.
4. Crop, after: loading with the table header. Reason: shows the equal height.
5. Crop, after: no link with the table header. Reason: shows the equal height.
6. Crop, after: retry pending with the table header. Reason: the other changed state (dimmed "Try again").
