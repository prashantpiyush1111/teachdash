# Design: ui-auth-session

## Context

See proposal.md for the problems. `api/client.ts` calls one handler for every non-exempt 401 and
has no notion of which session a request belonged to. `AuthProvider` reads a ref updated in an
effect and takes the return path from `window.location` at 401 time. The startup `me` has no
timeout. `AppFrame` keys the logout banner to `location.key` and the layout, and takes its text at
the click.

## Goals / Non-Goals

**Goals:** the behaviour of the delta specs, with one capture point for the session epoch and one
for the 403 check.

**Non-Goals:** backend changes, new dependencies, new tokens, replacing the 401-exempt list (#559),
Flyway migrations (none).

## Decisions

### Session epoch (D10, D16)

A module counter in `api/client.ts`. `apiRequest` reads it before `fetch` and, when a 401 is
handled (after the body is read), calls the handler only if it is unchanged. The request still
rejects with the same `ApiError`. `AuthProvider` bumps it at the moment it applies a new session
state after a successful response: login, set-password, visitor join (with `details`), logout
(200 or 401) and a role switch found by the 403 check. It is not bumped by a student join (same
session), a profile save, the startup `me`, or a session ended by 401. A failed request bumps
nothing. `updateProfile` applies its answer only if the epoch is unchanged.

A Log out answer needs a narrower guard (D19): the epoch also moves on a role switch, after which
a real Log out must still end the session. `AuthProvider` keeps a second counter of sign-ins in
this tab (login, set-password, visitor join), read at the press. If it moved when the answer
arrives, success or failure, `logout` changes no state, bumps nothing and resolves, so no banner is
stored.

Alternatives: a ref passed through every request (changes every caller); bumping at request start
(a failed login or logout would make real 401s ignored).

The exempt sets in `client.ts` stay as they are.

### Session-end handler (D11)

The ref the handler reads is written in the same call as `setState`. `apiRequest` takes
`{pathname, search}` before `fetch` and passes it to the handler; if the pathname is unchanged at
401 time, the current query string is used (keeps `?item=` and `?page=` changed by replace), else
the start path. Alternative: the start path only (returns a stale query).

### Startup request and set-password (D6, D12, D13)

One helper "read the current user with a 10 s limit" (`setTimeout` and
`abort(new DOMException('', 'TimeoutError'))`, as `useReachability` does; `AbortSignal.any` needs
Safari 17.4), used by the startup effect and by the 403 check. The limit covers
`response.json()`. The effect's cleanup is told apart from a timeout by a separate flag: today's
`controller.signal.aborted` early return would swallow the timeout. The startup effect also
remembers the epoch and ignores its answer if it moved. No screen lets a person sign in while the
startup request is unanswered (`/login`, `/join` and `/set-password` wait), so this rule has no
scenario; task 2.1 proves it at provider level.

`SetPasswordPage` branches on the auth status inside the page (it must stay mounted: the token is
in its state and the fragment is already removed): `loading` shows the title and `ui.loading`;
`error` shows the title and `ErrorWithRetry(startup.error)`; otherwise the form. Without a token
the incomplete message shows in every state. "Try again" moves focus to the h1, as `/join` does.

### Reachability (D14)

`useReachability` no longer calls `check()` on mount; it starts with no warning and keeps the
`visibilitychange` and `online` checks. Alternative: a flag that is always false from the only
caller (more code, same behaviour).

### 403 check (D7, D15, D17)

The client awaits a handler set by `AuthProvider` before it throws, for status 403 with code
`FORBIDDEN`, when the request's epoch is still current, the request is not `GET me`, and a user is
signed in. So the pressed control stays busy and one place covers loads, actions and dialogs.
The handler keeps one in-flight promise for parallel 403s. Results: same role, nothing; another
role, bump the epoch and set the user (the role guard redirects); 401, end the session with the
request's path; network error, 5xx or timeout, nothing. The answer is dropped if the epoch moved
or the user is gone. The original error is always rethrown.

The list reload after a refused action is skipped on 403 `FORBIDDEN` only where no main spec
statement requires it (D20): the link request of `AdminTeachersPage` and of `StudentsPage`. The
lesson, part and item moves (web-content-structure R7 and R11, web-content-items R3) and
Deactivate and Reactivate (web-admin-teachers R4) reload as today; the reload succeeds for an
unchanged role, so one message shows. The "Add teacher" dialog reloads nothing. Alternative:
`flushSync` the role change so the old page unmounts before the caller's `catch` (unusual, harder
to reason about).

With an unchanged role focus ends on the pressed control for the link requests, the moves and the
"Add teacher" dialog (D21); Deactivate and Reactivate keep today's focus behaviour. In the "Add teacher" dialog that is
the submit button: after a 403 `FORBIDDEN` it takes focus instead of the name field, which stays
the fallback for other form-level errors.

The guard redirect is a replace, which the frame's focus hook skips. `AppFrame` notes a change of
role from one signed-in user to another and focuses the h1 of the next location; first load and
opening another role's URL stay unfocused (web-client R36-S17). `/join` is public and has no
redirect: a student who became staff sees the staff message (web-auth R8-S6), and focus goes to
the title because the pressed button is gone.

An unsaved draft cannot block the replace and is dropped, as on a 401 today (D17).

### Log out (D1, D3, D4, D5, D19)

The in-flight state and the guard for the same-tick double press live in `AuthProvider`, not in
`Menu`, `Rail` or `AppFrame`: a layout switch remounts the menu, and `/join` and `/set-password` are
outside the frame, so Back and Forward remount it (D25). A newer sign-in starts idle. `Menu` checks
busy before the item's action, so a press on the busy item does not ask "Discard changes?". `Menu` actions gain a busy state: `aria-disabled`
and `aria-busy` (a natively disabled item would break the arrow keys), presses ignored, menu kept
open.

The failure is stored with no click-time view or language: the message is read from the i18n
instance in the `catch`, and the stored banner is cleared when the pathname or the layout changes
and when a new attempt starts, not on `location.key`. `FrameBanner` is added to
`LessonPreviewPage` and `StudentResultsPage`, first in the page intro.

### Departure from the design code (D22)

The busy "Log out" item uses `aria-disabled` and `aria-busy`, not the native `disabled` attribute.
`design-code.md#Space and shape` names the pending retry as the one exception; this item is a
second one, because a natively disabled item would break the menu's arrow keys.
`.agents/design/` is not edited by this change; the departure is noted on #816.

## Item to scenario

| Issue item | Scenarios, or proof |
|---|---|
| 1 late 401 | web-auth/R6-S5 (a Vitest test, as the issue asks), R6-S8, R6-S9; a late role-check answer: R6-S10 |
| 2 handler and return path | web-auth/R6-S6. The ref written with the state cannot be a scenario: task 1.3 |
| 3 set-password waits | web-auth/R5-S11, R5-S12. A late startup answer has no visible path: task 2.1 |
| 4 startup timeout | web-auth/R2-S8, R5-S12 |
| 5 duplicate `me` | web-client/R12-S5, R12-S2, R12-S3, R12-S4 |
| 6 403 after a role switch | web-auth/R2-S9 to R2-S14, R6-S7; web-admin-teachers/R5-S6, R5-S7 |
| 7 Log out busy | web-client/R36-S30, R29 statement; a late answer: web-auth/R6-S11, R6-S12 |
| 8 banner language and view | web-client/R36-S11, R36-S31, R36-S33 (each at both widths) |
| Comment 1 (e2e flake, early submit) | web-auth/R5-S11; the existing e2e web-client/R36-S10, task 2.3 |
| Comment 2 (banner lost on replace) | web-client/R36-S32 |

## Risks / Trade-offs

- [A slow but working backend, over 10 s on first load, now shows an error] → "Try again" loads.
- [A persistently failing `me` blocks setting a password (D12)] → accepted.
- [Reload of `/set-password` in the error state loses the token] → the link in the message still
  works; keeping the fragment longer would leave the token in the address bar.
- [A dialog opened on the new view hides the logout alert until it is closed] → accepted.
- [The module epoch persists across tests of one file] → only equality matters.
- [A logout in flight while a background request gets 401 can flash "session ended"] → unchanged.

## Migration Plan

Frontend only; rollback is reverting the PR.

## UI design

### Screens touched

Profile menu (rail and phone tab bar); every signed-in framed page (the banner), newly lesson
preview and student results; `/set-password`; `/join` (focus moves to the title after a role
switch); the startup error on `/`, `/login`, `/join` and the cabinets, now also reached by the
timeout; `/login` (only when the warning appears); `/admin`, `/teacher/students`, the course and
lesson pages and the "Add teacher" dialog after a 403.

### Layout (desktop and 360 px)

No new layout. The busy item sits in the menu (right of the item on the rail, above the tab bar on
the phone). The banner is the first block under the h1 inside `<main>`; on preview and results it
is first in `PageIntro` (keeps `--space-block` below, phone title bar above) and wraps at 360 px.
`/set-password` keeps the band and the `--form-width` column.

### States per screen

- Profile menu: idle; busy (request held); failed (item idle again, banner shown).
- Framed pages: banner absent or shown (danger).
- `/set-password`: loading; error or timeout with retry; form; incomplete link; submitting and
  errors as today.
- `/login`: no warning on load; warning after a visibility or online check fails.
- `/admin`, "Add teacher": busy during the 403 check; one alert; or the other role's cabinet.
- `/join`: the staff message after a role switch, with focus on the title.
- Empty, disabled and success states of these screens are unchanged.

### Copy (i18n keys and text)

One new key, `header.loggingOut`: en "Logging out…", ru «Выход…». Existing: `header.logoutError`,
`startup.error`, `ui.loading`, `ui.tryAgain`, `setPassword.incompleteLink`, `errors.FORBIDDEN`.

### A11y (focus order, keyboard, aria-*)

- Log out: the menu closes and focus goes to the Profile button, as today. The busy item has
  `aria-disabled="true"` and `aria-busy="true"`, stays in the arrow-key order with a full focus
  ring; `cursor: not-allowed`, no press fill; Escape, Tab and outside press close as usual.
- The banner is `role="alert"` and moves no focus.
- `/set-password`: no autofocus and no focus move when the form appears; after "Try again" the h1
  (`tabIndex={-1}`) takes focus.
- 403 with another role: focus on the new h1. `/join`: focus on the title.
- 403 with the same role, for link requests, moves and the "Add teacher" dialog: focus on the
  pressed control.

### Components and tokens

Reused: `Menu` (gains a busy action state), `StatusMessage` through `FrameBanner`,
`ErrorWithRetry`, `Title`, `Page`, `Text`. No new component and no new token; the dimming uses
`--opacity-disabled`, the focus fill `--color-surface-sunken`, the menu keeps `--menu-width`.

### Visual plan

Common: no new token, radius, shadow or component. Density and widths as the neighbouring screens.

**Profile menu, request running** (rail: right of the item; phone: above the tab bar)
- Hierarchy: head (name, role) first; items unchanged; "Logging out…" is the quietest (dimmed).
- Tokens: `--opacity-disabled` on icon and label only; `--color-surface-sunken` focus fill and
  inset ring kept; `--menu-width` fixed, so no width jump.
- Extends `Menu` action with a busy flag and busy label; trigger and rail look unchanged.

**Signed-in page, Log out failed** (all framed pages, incl. lesson preview and student results)
- Hierarchy: h1, then the danger banner, then content. `StatusMessage tone="danger"` via
  `FrameBanner`, text `header.logoutError`.
- Layout: first block under the h1 inside `<main>`; on preview and results first in `PageIntro`
  (keeps `--space-block` below, phone title bar above). Wraps at 360 px.
- Focus stays where it is (Profile button, or the new view's h1).

**/set-password, checking** (band as now, `--form-width` column)
- h1 "Set your password" (primary), then plain `ui.loading` text. No fields, button, banner or
  spinner.

**/set-password, startup error or timeout**
- h1, then `ErrorWithRetry`: danger alert `startup.error`, primary "Try again" below
  (`--space-block`, start-aligned, not full width, as guards). Band stays, language select works.

**/set-password, ready / incomplete link:** unchanged.

**Guarded routes, `/`, `/login`, `/join`, startup timeout:** the existing startup error; unchanged
look.

**/admin and "Add teacher" dialog, 403 with the same role**
- One danger alert: under the page header (row action) or above the dialog footer (create). Rows,
  toolbar and pager stay. Focus is on the pressed control.

**403 with another role:** the new role's cabinet as on any visit; no banner; h1 focused.

### Live-check items

| Route, account | State | Why not a shot |
|---|---|---|
| `/student`, student, en and ru, 360 px | menu reopened while logout is held: «Выход…» above the tab bar, a second tap sends nothing | phone, locale |
| `/teacher`, teacher, ru, 1280 | rail menu busy label | locale |
| `/teacher/courses/:id/lessons/:lid/preview`, teacher, 360 px, ru | logout failure banner under the title bar, no horizontal scroll | phone, locale |
| `/teacher/courses/:courseId/students/:studentId/lessons/:lessonId`, teacher, 360 px, ru | logout failure banner under the title bar, no horizontal scroll | phone, locale |
| `/teacher` to `/teacher/students` during a held, then failing logout, both widths | banner on the new view, spoken once | timing, screen reader |
| lesson page, teacher, 1280 | banner stays after selecting an item and renaming the lesson | interaction |
| `/set-password#token=…`, anonymous, 360 px and ru | loading, then error with "Try again" (backend stopped or held), focus after retry | phone, locale |
| any route, 1280 | backend hanging: error after about 10 s | timing |
| `/admin`, admin, second tab uses a set-password link, ru | "New invite link": lands on `/teacher`, focus on h1 | two tabs |
| `/login`, anonymous, both widths | backend stopped after load, tab hidden then shown: warning appears; one `me` on load | interaction |
| `/admin`, admin, two tabs | "Add teacher" after the other tab used a teacher link: lands on `/teacher` | two tabs |
| `/teacher/courses/:id/lessons/:lid`, teacher, two tabs | unsaved draft, other tab signs in a student, Save: student cabinet, no dialog | two tabs |
| `/join#token=…`, student then staff in another tab | press Join: staff message, focus on title | two tabs |

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- "Loading (a request in flight): the button is disabled, its label becomes the progressive form
  (...), `aria-busy="true"`, and its minimum width is kept so the layout does not jump. Page loading
  is the text "Loading…" in the page body, with the layout space kept: no spinner or skeleton until
  lists are real." (`design-code.md#States`)
- "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute (the
  focus-keeping pending retry in States is the one exception)." (`design-code.md#Space and shape`)
- "its label and edge are dimmed with `--opacity-disabled` (not the element, so the focus ring keeps
  3:1), `cursor: not-allowed`, no hover or press fill, presses ignored" (`design-code.md#States`,
  pending retry; the pattern for the busy menu item)
- "Disabled | `--opacity-disabled`, and `aria-disabled`"
  (`refactoring-ui-patterns.md#Dropdowns and menus`)
- "Opening the menu focuses the first actionable item (not the head); Arrow keys, Home and End move;
  Tab closes the menu and moves focus on as usual; Escape closes it and returns focus to the trigger;
  an outside click closes it and leaves focus where the click put it" (`design-code.md#Components/Menu`)
- "when Log out is chosen, focus moves to the Profile trigger at once, and on failure the danger
  banner shows inside `<main>` under the h1 while focus stays on the trigger."
  (`design-code.md#Accessibility`)
- "When the pressed control disappears, focus moves to a named target, never to `<body>`; a view
  change focuses the new view's heading unless a rule names another target"
  (`design-code.md#Accessibility`)
- "A block with the tone's fill and text, padding `--space-group`, `--radius`, icon at `--icon-size`
  and text side by side, no shadow. Error banners are `role="alert"`" (`design-code.md#Components/Banner`)
- "Log out is in the Profile menu at every width." (`design-code.md#Components/Rail and phone tab bar`)
- "A band at the top (...). The form is centred, `--form-width` wide, with its top at
  `--login-top-offset` (...) labelled fields, one primary button"
  (`design-code.md#Components/Login and set-password`)
- "A busy label on a button is a noun too («Вход…», «Сохранение…», ...): it names the process, and
  the ellipsis is the single «…»." (`design-code.md#Copy and languages`)
- "UI copy is neutral, sentence case, second person, no apologies" (`design-code.md#Copy and languages`)
- "Say what went wrong and how to fix it (C10). Errors don't apologise and are never vague about
  what happened." (`frontend-design-copy.md#Writing in the interface`)
- "At 360 every page fits without horizontal scroll" (`design-code.md#Layout and screens`)

### Shot list (desktop, 1280x800, en)

1. Full: `/set-password` startup error (new state).
2. Full: `/set-password` checking (new state).
3. Full: lesson preview with the logout failure banner (new placement).
4. Full: `/admin` after a 403 with the same role: a single alert.
5. Crop: Profile menu, "Logging out…" focused. Before crop: the same menu with "Log out".
6. Crop: student results page head with the banner (second new placement; reason: it uses another
   page intro).
7. Crop: the "Add teacher" dialog after a 403 with the same role: the alert and the focused
   "Create teacher" button.
