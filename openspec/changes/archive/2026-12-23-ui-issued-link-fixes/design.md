# Design: ui-issued-link-fixes

## Context

`ui/IssuedLink.tsx` is the box of the password links (`/admin`, `/teacher/students`) and of the teacher's join link (`pages/JoinLinkPanel.tsx`). The findings are in `.agents/reports/ui-issued-link-fixes/frontend-researcher-1.md`; decisions D1-D7 are in the proposal.

## Goals / Non-Goals

Goals: the four box fixes and the `/join` wording of the proposal, with no visible change except the scroll position and selection of the link field.

Non-goals: the notes cap (D2), everything of PR 2, any token or dependency change, edits of `.agents/design/` and `JoinPage.tsx`.

## Decisions

### 1. One box in the join-link panel (D1)

`JoinLinkPanel` renders one `<Panel>` for loading, load error, no link and link:

`<Panel reserve={loading ? t('students.joinLink.none') : undefined}>{body}{panelStatus}{dangerAlert}</Panel>`

- `body` is one child slot (a fragment), so the status element keeps its position and identity.
- `panelStatus` is a `StatusMessage` with tone `success` or `neutral`, always rendered, with text only for a message that is not `danger`.
- `dangerAlert` is a `StatusMessage` with tone `danger`, rendered only for a danger message. A failed "Replace link" followed by "Turn off" therefore puts "off" into a region that is already there.
- In the link state `body` is `<IssuedLink bare ...>`. `bare` renders the box's content without its `<section>`. Its prop comment says that `focusMemoryRef` does not work with `bare` (there is no box element to read).
- The `children` prop of `IssuedLink` has no user after this and is removed.
- Focus moves stay as they are (`focusOnMount`, the create button, the retry button, the dialog).

Alternatives: a region outside the box changes the look and breaks R31-S11; a hidden second region is read twice or breaks R31-S11. Undo: revert the two files.

### 2. The link field starts at its beginning (D3)

- On mount (`focusOnMount`) and on focus restore into the field: `setSelectionRange(0, 0)`, `focus()`, `scrollLeft = 0`.
- After a failed copy: `focus()`, `select()`, `setSelectionRange(0, link.length)`, `scrollLeft = 0`.

A focus restore into the field while the copy-by-hand message is shown (`result === 'manual'`) selects the whole link instead, as the copy-by-hand message says (R3-S13); every other restore puts the caret at the start.

"Replace link" keeps the element and leaves focus on the button, so it needs nothing.

### 3. Copy feedback carries its link (D4)

- `CopyStatus = 'idle' | { link: string; result: 'copied' | 'manual' }`. The box shows a result only when `copy.link === link`. The owners only store the value and reset it to `'idle'`, so their code does not change.
- A press counts as repeated only when a result for the current link is shown or a repeated press is waiting.
- The cleanup that drops pending presses (`[link, disabled]`) becomes a `useLayoutEffect`, so a write that settles after the commit cannot select or focus. One that settles before the commit can still focus the old field; both pages mount a new box per link (`key` with the link), so the box of the new link gets no selection and no focus. The third owner, `JoinLinkPanel`, keeps one box; there Copy is disabled during a replace, which drops the pending press before the new link arrives.
- The 100 ms delay of #565 is unchanged.
- One expected value of the existing test of R31-S8 in `ui/IssuedLink.test.tsx` (the dropped repeated Copy) changes with the type: `'copied'` becomes `{ link: LINK, result: 'copied' }`. Its title, steps and other assertions do not change.

### 4. `/join` in R36-S27 (D5)

No production code. The test of R36-S27 in `frame.test.tsx` is extended over `/join` for the four visitors at both widths, with the preview mock and token URL of `joinFrame.test.tsx`.

### 5. Proof of the scroll position

jsdom has no layout and its `scrollLeft` reads 0 on a new field, so reading it proves nothing: Vitest checks `selectionStart`, `selectionEnd` and, with a spy on the `scrollLeft` setter (the moved field is a new element, so presetting a value is not enough), that 0 is set; `e2e/studentsJoinLink.spec.ts` checks a long link on `desktop-chromium`, `phone-chrome` and `phone-safari` (`[selectionStart, selectionEnd, scrollLeft]` is `[0, 0, 0]`, `scrollWidth > clientWidth`; with `writeText` rejecting `[0, length, 0]`). The box is shared, so this browser proof of the failed copy also holds for R3-S12; R3-S13 is proven in Vitest. jsdom's `select()` already selects all, so the unit test of R3-S12 makes `field.select` a no-op (the iOS shape); the second run of R3-S13 stubs `HTMLInputElement.prototype.select` the same way, as the moved field is a new element.

No new dependency. No Flyway migration.

## Risks / Trade-offs

- A screen reader may miss "off": the region changes in the commit that closes the modal dialog. Live check with VoiceOver.
- "created" and "replaced" are announced next to the focus move; the order varies by screen reader. Live check.
- `Panel` aligns its children to the start, the issued-link box stretches them. The field is `width: 100%`, so the look should not change (inferred); the shots and R4-S12 check it.
- #878 edits two error-text lines of `JoinLinkPanel.tsx`; this change keeps to the render part, so a conflict is unlikely.

## Migration Plan

None: frontend only.

## UI design

### Screens touched

`/teacher/students` (join-link panel; password-link box), `/admin` (password-link box). `/join` is only tested.

### Layout (desktop and 360 px)

Unchanged. One box under the page header in every panel state; at 360 the buttons wrap and the link scrolls inside its field, with no horizontal page scroll.

### States per screen

- Join panel: loading (`ui.loading`, height reserved, empty status region); load error (alert and "Try again"); no link (text, "Create link"); request running (buttons disabled, busy label); link; created / replaced / off (status in the box); failed create or replace (alert in the box, old link stays).
- Issued-link box: link; "Copied."; copy failed (whole link selected, start visible, neutral status).

### Copy (i18n keys and text)

No new or changed key or text.

### A11y (focus order, keyboard, aria-*)

Focus order, keyboard and focus targets are unchanged. The focused field has its caret at position 0, except after a failed copy, and on a focus restore while the copy-by-hand message is shown (`result === 'manual'`): then the whole link is selected. The join panel has one `role="status"` element for its messages in every state, plus the copy region in the link state; errors are `role="alert"`.

### Components and tokens

Reused: `Panel`, `StatusMessage`, `IssuedLink` (new optional prop `bare`), `Button`, `ButtonRow`, `ErrorWithRetry`. No new token.

### Visual plan per screen and state

Common: no new tokens. Density as today (desktop tool; box `--content-width`, padding `--space-group`, gap `--space-inline`).

**/teacher/students, join panel, loading** (`Panel` with `reserve`, one empty status region)
- Primary: page header "Add student". Secondary: "Loading…". Height reserved, nothing below jumps. Looks as today.
**Join panel, load error**
- Danger alert, then secondary "Try again" (`ErrorWithRetry`). Empty region takes no space.
**Join panel, no link / turned off**
- Primary in the box: "Create link" (`primary`); secondary: the muted-meaning text; then, after turn-off, the neutral status (`--color-neutral-*`, `info` icon), full box width, below the button.
**Join panel, link / created / replaced**
- Order: label (`--weight-strong`), field (`--color-surface-sunken`, `--color-control-border`), note (`--color-text-muted`), buttons (Copy primary, Replace and Turn off secondary), copy status, panel status (`--color-success-*`, `check`).
- The focused field shows the link from its first character, caret at start. Note width unchanged (cap left out).
**Join panel, failed create or replace**
- Danger alert in the same box; buttons enabled; an old link stays.
**Issued-link box (`/admin`, `/teacher/students`), copy failed**
- Whole link selected, its start visible, also after the box moves to its row; neutral status below the buttons. Stale feedback never appears on another link's box.
**Phone (360)**
- Same order; buttons wrap (`ButtonRow`); field scrolls inside itself; no horizontal scroll.
**/join**: no visual change.

### Live-check items

- `/teacher/students`, teacher, en, iPhone Safari: fail Copy (run the stack and `npm --prefix frontend run dev -- --host`, then open `http://<mac-ip>:5173`, where `navigator.clipboard` is absent); the whole link is selected and its start shows. Not a shot: device behaviour.
- `/admin`, admin, en, iPhone Safari: the same on a password link, at the same `http://<mac-ip>:5173` address. Not a shot: device behaviour.
- `/teacher/students`, teacher, en and ru, macOS VoiceOver: "created", "replaced", "off" and "Copied." are each read once, with the focus move. Not a shot: speech.
- `/teacher/students`, teacher, ru, 360: create a link; field starts at the beginning, box look unchanged. Not a shot: phone and locale.
- `/teacher/students`, teacher, en, 1280: fail "Replace link" (offline), go back online, then "Turn off": "off" is read. Not a shot: speech and network state.
- `/join#token=…`, signed-in teacher, en, 1280 and 360: no navigation, band select present. Not a shot: unchanged look, covered by tests.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- design-code.md#Components/Data table: "The teacher's join-link panel uses the same box as an inline panel under the page header ... Its states with no link in it (loading, load error, no link) use `Panel` in `src/ui`: the same box (a `<section>`, surface fill, `--color-divider` edge, `--radius`, `--space-group` padding, at most `--content-width`); its optional `reserve` text keeps the height of the state that follows ..., so nothing under the panel jumps."
- design-code.md#Components/Data table: "the one-time note of the password links is role-neutral ... because the same box serves both pages"
- design-code.md#Components/Banner: "Error banners are `role=\"alert\"`; success and neutral banners are `role=\"status\"`. The icon is aligned to the first text line."
- design-code.md#States: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ..., `aria-busy=\"true\"`, and its width does not change"
- design-code.md#States: "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset` ... `outline: none` is never used."
- design-code.md#Accessibility: "When the pressed control disappears, focus moves to a named target, never to `<body>`"
- design-code.md#Tokens: "All values live in `frontend/src/styles/tokens.css` ... Names are roles, not values."
- design-code.md#Space and shape: "Parents lay children out with `gap`; components do not carry outer margins."
- design-code.md#Components/Login and set-password: "On signed-in pages the interface language choice is in the Profile menu, except on `/join`, which has no Profile menu and keeps the band select."
- project-rules.md#Resolved conflicts (C3): "Reuse an existing token first; add a new token only when none fits, as a role-named token"
- project-rules.md#Resolved conflicts (C7): "Native elements first"
- visual-criteria.md#3. Type scale: "Are body lines shorter than about 80 characters"
- visual-type.md#Apply: "Keep prose in the 45-75ch range."
- visual-criteria.md#6. Density: "Do empty, loading and error states keep the layout steady, with no jumps?"
- accessibility-patterns.md#Live regions and notifications: "`src/ui/StatusMessage` renders error banners with `role=\"alert\"` and success or neutral banners with `role=\"status\"`."
- accessibility-wcag22.md (criteria table): "4.1.3 Status Messages - Status messages announced to screen readers"; "2.4.3 Focus Order - Focus order preserves meaning"
- checklist.md#Accessibility: "Async updates (toasts, validation) need `aria-live=\"polite\"`"
- refactoring-ui-patterns.md#Text wrapping and truncation: "Don't truncate: body text, important information, search results, error messages."

### Shot list

Desktop 1280x800 under `desktop-chromium`, into `frontend/screenshots/ui-issued-link-fixes/`. Fewer full screens than the usual 3-5 because only one screen changes visibly.
- `students-join-link-created-en` (full): named by the issue; field start, status inside the box.
- `students-join-link-off-en` (full): the swapped box with its status below "Create link".
- `students-join-link-loading-en` (crop of the panel): the box that now holds the region; reserve height unchanged.
- `students-join-link-load-error-en` (crop of the panel): alert, "Try again" and the empty region in one box.
- `students-join-link-replace-failed-en` (crop of the panel): the alert beside the region, below the old link.
- `students-join-link-create-failed-en` (crop of the panel): the no-link text, the enabled "Create link" and the danger alert below; this body is a separate branch from the replace case.
- `students-join-link-copied-en` (crop of the panel): "Copied." in the `bare` box beside the panel region.
- `admin-issued-link-copy-failed-en` (crop): whole link selected, start visible, on the other owner of the box; the link must be longer than its field.
- `before/students-join-link-field-en` (crop, taken before the first code change): the field scrolled to its end, the one look that changes.
- A screenshot cannot show: announcements, the stale-clipboard case (Vitest), iOS selection (live check), `scrollLeft = 0` on phones (Playwright).
