# Design

## Context

See proposal.md, "Why". The restore exists in `ui/useFieldErrors.ts` (`rememberFocus`, `endRequest`), and only the two profile forms and the item editor use it. The pending retry exists in `ui/ErrorWithRetry.tsx` (`busy`, `retryRef`), and several callers do not use it. Evidence: `.agents/reports/ui-focus-after-request/frontend-researcher-1.md` and `-2.md`.

## Goals / Non-Goals

**Goals:** the behaviour of the spec deltas with the two existing mechanisms; no new one.

**Non-Goals:** see proposal.md, "Deferred" and "Out of scope". One addition only to the restore of `useFieldErrors` (D19), and no change to `AppFrame`.

No Flyway migration and no new dependency.

## Decisions

### Form focus restore (D4)

- Each form calls `fieldErrors.rememberFocus(event.currentTarget)` after its own checks pass and before the state that disables anything, and `fieldErrors.endRequest()` before the state update that enables it again. Called after that render, the restore never runs.
- `useSubmit.run(request, onError, onEnd?)`: `onEnd` runs in `finally`, while mounted, before `setSubmitting(false)`. The dialogs pass `endRequest`. A call in `.then()` after `run` was rejected: React may render first.
- `useRefocusAfterError` stays as the fallback. It is declared after `useFieldErrors`, so the restore's effect runs first and the fallback then finds focus inside the dialog and does nothing.
- "Add teacher": its local focus effect is replaced by `useRefocusAfterError(nameRef, error, submitting)` plus a small effect for the 403 case that focuses the submit button. That effect is declared after `useFieldErrors`, so it wins over the restore (web-auth/R2-S12). `refused.current` is not read during render.
- Teaching `useSubmit` about forms was rejected: a second restore implementation.
- One addition to the restore (D19): `rememberFocus` also records `form.closest('dialog')`, and `restoreFocus` treats focus on that element as "not moved". A scripted close and reopen (web-client/R32-S3), or a click on blank dialog space while pending, leaves focus on the `<dialog>`, which is not a control the person chose; without this the restore gives up and the fallback focuses Name or Title. Nothing changes for the forms already opted in: the profile forms and the item editor are in no `<dialog>` (only `Dialog` and `TreePane` render one, and neither holds them). Unit test `[web-client/R29-S9]` in `ui/useFieldErrors.test.tsx`.
- Fields (D9): native `disabled` while pending on the inputs and selects of login, set-password and "Add teacher" (`PasswordInput` then also disables "Show"). `TitleDialog` keeps `readOnly`.

Files: `pages/LoginPage.tsx`, `pages/SetPasswordPage.tsx`, `pages/AdminTeachersPage.tsx`, `pages/CourseDialogs.tsx`, `pages/LessonDialogs.tsx`, `pages/useSubmit.ts`, `ui/useFieldErrors.ts`.

### Pending retry on lists (D11, D12)

- Each caller keeps its error until the answer arrives only for a retry press (D21), keeps a `retrying` flag, passes `busy` and `retryRef`, and clears the error on success. No new shared mechanism; moving the focus from `ErrorWithRetry`'s unmount was rejected because the alert would still vanish while pending.
- `load()` tells a retry press from every other call (first load, search, page change, row action, create, move, delete). Those others clear the error at the start, as today, so "Loading…" shows and a second failure is announced again.
- The answer of the newest load always clears `retrying`, success or failure (D20), so a retry superseded by another load leaves no pending button.
- `CoursePage` `onCreated` and `onRenamed` supersede a load without starting one (`loadSeq.current++`). They also clear `retrying`; the error stays and "Try again" works again. The other pages have no such path while an error is shown.
- Focus after success moves only when `document.activeElement` is nothing, `<body>`, `<main>` or the retry button (in a dialog, also the dialog frame). A repeated failure needs no code: the button stays mounted.
- Targets: `CoursePage` "Add lesson"; `CoursesPage` and `StudentsPage` the h1; `AdminTeachersPage` the search field.
- `AdminTeachersPage.load()` today tests `activeElement === document.body` before the state commits. With the button kept, it is still focused then, so the test must accept the button too, or the move is silently lost.

Files: `pages/CoursePage.tsx`, `pages/CoursesPage.tsx`, `pages/StudentsPage.tsx`, `pages/AdminTeachersPage.tsx`.

### Language retry (D11, D12)

- `useLanguages.retry` keeps `failed` true and sets a `retrying` flag until the answer; `Languages` exposes it.
- `LanguagesError` passes `busy` and moves focus to the given select after a successful retry, under the rule above. It stays mounted and returns nothing once loaded, so its effect can run. A select with its own load passes its own ref (merged with `inputRef`); the course dialogs pass the instruction language select.

Files: `api/useLanguages.ts`, `ui/LanguageSelect.tsx`, `pages/CourseDialogs.tsx`.

### `ErrorWithRetry` and Safari (D14)

`Button` gets an `onMouseDown` prop. `ErrorWithRetry` calls `preventDefault` there only while `busy`, and in the click handler, before `onRetry`, focuses the button when focus is nowhere or on an element that contains the button (D24). Never preventing unconditionally: Chromium would then stop focusing the button, and pages that test for focus on it would lose their target.

Files: `ui/Button.tsx`, `ui/ErrorWithRetry.tsx`.

### Startup retry (D13, D18)

Checked against `auth/guards.tsx`, `auth/AuthProvider.tsx`, `App.tsx` and `ui/AppFrame.tsx`: `/` renders `HomeRedirect` outside both frames, the guarded pages are under `AppFrame`, `/login` is under `PublicFrame` with `AnonymousOnly`, and `AppFrame` moves no focus on a first render or a REPLACE.

- `SetPasswordPage` and `JoinPage` also call `retry()` and rely on it showing "Loading…" (web-auth/R5-S12, R7-S15). `retry()` therefore stays as it is, and the guards get their own `retryStartup()`.
- `retryStartup()` records the focused element and the path, applies `{ status: 'error', retrying: true }` and starts the next attempt. `StartupError` passes `retryVariant="secondary"` and `busy={retrying}`. It stays mounted, so a failed attempt keeps focus on the button.
- When the answer is a user or anonymous, the provider arms a one-shot ref only if a press is recorded, the path is still the same and focus has not moved (nothing, `<body>`, `<main>` or the recorded button). The button is still mounted at this point, so the check can see it. A failed attempt clears the record.
- A gate consumes the ref, only where it renders a page: a small component rendered beside `children` in the page branch of `RequireRole`, `RequireUser` and `AnonymousOnly` reads and clears it in a mount effect and focuses `main h1`. The `Navigate` branches and `HomeRedirect` render no such component, so from `/`, `/login` or another role's path the gate of the target page consumes it.
- Every guarded page renders an h1 with `tabIndex={-1}` on its first render (`TitleBar`, `PageHeader`, `BuilderHeader`, the login `Title`). Should a page have none at mount, the flag is still consumed and focus stays where it is.
- The flag cannot move focus later: it is armed only by a successful answer on the path of the press, and is consumed by the page mounted from that answer (at once, or after the redirect chain). A person who pressed Back during the retry gets no arming.

- The same `startup.error` on `/set-password` and `/join` stays as it is (D23): a primary button, "Loading…" during the retry and focus on the page title. They are not guards, and the join files belong to #888.

Files: `auth/AuthProvider.tsx`, `auth/guards.tsx`.

### `design-code.md`

In "Focus after actions", the sentence that starts "After a form request ends" is replaced by:

> After a form request ends, in every form, focus returns to the control that had it when the request started (the field that submitted by Enter, or the submit button), else to the submit button, because Safari, Firefox on macOS and touch do not focus a clicked button; after a password change succeeds it goes to the submit button; a field error keeps the focus on that field (web-client R17), and where a spec names another target for a failure, that target wins (the Name field in "Add student", the email field on a taken email at join, "Assign" in "Assign student"); nothing is restored to a control that has left the page, and nothing is restored when the person moved focus to another control during the request.

The join form and the "Join" button do not follow "every form" yet (D3). This is a follow-up, commented on #563.

## Risks / Trade-offs

- [`endRequest` after the re-enabling render] The restore never runs. → The call order above and the per-form e2e.
- [Effect order between the restore, `useRefocusAfterError` and the 403 effect] A wrong order moves focus to Title, Name or the wrong button. → Declaration order as above; web-auth/R2-S12 and the per-form e2e.
- [Enter in a field that becomes disabled] Focus is on `<body>` while the request runs, then returns, as in the profile forms. → Tests assert the focus after the request, not during it.
- [WebKit leaving focus somewhere else after a disabled field, other than `<body>`, the dialog or what was focused at the start] The restore condition would not match. → The per-form e2e on `phone-safari`; report it, do not widen the hook further.
- [The admin list's `activeElement === body` check] See above. → R6-S23 and R1-S3 tests assert the search field.
- [A kept `role="alert"` is not announced again when the retry fails too] Accepted, as on the pages that already use `busy`.
- [web-client R31 says guarded startup shows loading text "while the session is being checked"] During a startup retry the error stays instead, which web-auth R2 now states (D22). R31 is owned by #880, so it is not edited here; R31-S4 and S5 stay true.
- [Real Safari may differ from Playwright WebKit] → Live check.
- [h1 targets on pages that already move focus after a retry ignore a moved focus] Existing behaviour, out of scope.

## Migration Plan

Static frontend deploy; rollback by reverting the PR.

## UI design

### Screens touched

`/login`, `/set-password`, `/admin` (list, "Add teacher"), `/teacher` (list, "Create course", "Rename course"), `/teacher/courses/:id` (lesson list, lesson and part dialogs), `/teacher/students`, the language selects (course dialogs, "Add teacher", "Add student", profile, join) and the startup error of the guarded routes (not of `/set-password` or `/join`, D23).

### Layout (desktop and 360 px)

No layout change.

### States per screen (empty, error, loading, disabled, success)

- Forms: pending disables the fields of login, set-password and "Add teacher"; a failure keeps the banner or field errors; success as today.
- Lists, languages, startup: a load error stays with its button while a retry is pending; success shows the content. No new empty or loading state.

### Copy (i18n keys and text)

None new or changed.

### A11y (focus order, keyboard, aria-*)

The focus targets of the spec deltas. A pending "Try again" has `aria-disabled="true"`, no `aria-busy` and no native `disabled`. Focus order is unchanged.

### Components and tokens (reused or new)

Reused: `Button`, `ErrorWithRetry`, `TextInput`, `PasswordInput`, `Select`, `LanguageSelect`, `TimeZoneSelect`, `Dialog`, `StatusMessage`. No new component or token.

### Visual plan per screen and state

No new tokens, components, keys or layout. Hierarchy and density of every screen stay as they are.

- Login, set password, pending: primary = the busy submit button ("Signing in…", same width); secondary = the disabled fields and "Show" at `--opacity-disabled`; tertiary = help line. 360 px: same stack.
- Login, set password, failed: banner under the fields (danger tokens), ring (`--color-focus-ring`, `--border-width-strong`, `--focus-offset`) on the restored control; a field error keeps its field.
- Add teacher, pending: the four fields, "Cancel" and Close disabled; "Create teacher" busy. Failed: all enabled, banner, ring on the control of D1. 360 px: footer buttons stacked, no new scroll.
- Course, lesson, part dialogs: no change in look; only the ring's place after a failure.
- Error, success, empty states: unchanged. Success closes the dialog, ring on the opener.
- "Try again" pending (course page, admin language list): the alert and the secondary button stay; label and edge dimmed, ring kept, no busy label, no height change (`design-code.md#States` focus-keeping pending retry). `ErrorWithRetry` supports `busy` only with `retryVariant="secondary"`.
- Reactivate after deactivate: ring on the row's new button, row layout unchanged.
- Move and delete focus: proof only, no visual change.
- Courses, Students, admin teacher list, "Try again" pending: heading and header action unchanged; the alert and the secondary button stay (label and edge dimmed, ring kept). No "Loading…" in place of the alert; no height change. 360 px: same stack.
- Same screens, success: ring on the named target; failure: ring stays on "Try again".
- Language retry (dialogs, profile, join): as above under the select(s); success: ring on the select.
- Startup error of the guarded routes: the button becomes secondary; pending is dimmed; success: ring on the h1.

### Live-check items

| Route, account | State | Why not a shot |
|---|---|---|
| `/login`, signed out, en and ru, Safari and phone | wrong password by click and by Enter; focus after | focus path, not a look |
| `/set-password#token=…`, en, Safari | server failure; focus and disabled "Show" | needs real Safari |
| `/admin`, admin, ru, 360 px | Add teacher pending and failed, disabled fields, no horizontal scroll | other width and locale |
| `/admin`, admin, Safari | click on "Create teacher", 500: ring not on the dialog frame | real Safari |
| `/teacher`, `/teacher/courses/:id`, teacher, Safari | course, lesson and part dialogs: failure by click and Enter | real Safari |
| `/teacher/courses/:id`, teacher, 360 px and ru | "Try again" pending and failed again | phone width |
| `/admin`, admin, 360 px | Reactivate focused after deactivate, not under the tab bar | phone width |
| `/teacher/courses/:id`, ru, 360 and 1024 | move at both edges, three delete-focus cases, failed reload, presses during a throttled move | list from the issue |
| `/teacher`, `/teacher/students`, teacher, 360 px and ru | "Try again" pending, failed again, succeeded | phone width, ru |
| `/admin`, admin, Safari | list retry by click and by Enter; ring on search field | real Safari |
| `/teacher/courses/:id`, teacher, desktop Safari | mouse press on the pending "Try again" keeps focus | real Safari; no desktop WebKit project |
| `/teacher` course dialogs and `/teacher/students` "Add student", teacher, en, with `/api/languages` blocked in DevTools, then unblocked | language retry by keyboard: focus stays, then lands on the select | focus path |
| `/admin` "Add teacher", admin, en, same blocking | the same | focus path |
| `/profile`, teacher, en, same blocking | the same | focus path |
| `/join#token=<token of a teacher's join link>`, signed out, en, same blocking | the same | focus path |
| `/teacher`, teacher, en, with `/api/me` blocked before a reload, then unblocked | startup retry: failed again, then succeeded | focus path |

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Accessibility`: "After a form request ends, … focus returns to the control that had it when the request started (the field that submitted by Enter, or the submit button), else to the submit button, because Safari, Firefox on macOS and touch do not focus a clicked button"; "a field error keeps the focus on that field (web-client R17), nothing is restored to a control that has left the page, and nothing is restored when the person moved focus to another control during the request. When the pressed control disappears, focus moves to a named target, never to `<body>`" (the first sentence is the one this change widens).
- `design-code.md#Accessibility`: "Inside a dialog, … With the tooltip hidden, Escape closes an idle dialog and returns focus to its opener. A pending request keeps the dialog open."
- `design-code.md#Components/Dialog`: "First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields."
- `design-code.md#States`: "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never used."
- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form …, `aria-busy="true"`, and its width does not change".
- `design-code.md#States`: "One exception, the focus-keeping pending retry ("Try again" while its retry runs): `aria-disabled="true"` and no native `disabled`, so focus stays on it; its label and edge are dimmed with `--opacity-disabled` (not the element, so the focus ring keeps 3:1), `cursor: not-allowed`, no hover or press fill, presses ignored, no `aria-busy`."
- `design-code.md#States`: "Error: … `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."
- `design-code.md#Space and shape`: "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute (the focus-keeping pending retry in States is the one exception)."
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Accessibility`: "Every sticky or fixed bottom bar … reserves its height on the scrolling container with `scroll-padding-bottom`" (a moved focus is not hidden under the phone tab bar).
- `project-rules.md#Resolved conflicts`: C7 "Native elements first … Never add key handlers to a `<button>`"; C12 "Focus on error follows the specs … R14 (R14-S12) and R17 (R17-S3)."
- `checklist.md#Focus States`: "Sticky headers/footers/overlays must not cover the focused element". `#Forms`: "Submit button stays enabled until request starts".
- `accessibility-wcag22.md#Level A (minimum)`: 2.4.3 "Focus order preserves meaning"; `#Level AA (standard)`: 2.4.7 Focus Visible, 2.4.11 Focus Not Obscured.

The second report adds no rules: these quotes cover its screens.

### Shot list

Desktop 1280x800, en. Folder `frontend/screenshots/ui-focus-after-request/`.

1. Full: `/login` pending (disabled fields, busy button); "before" as a crop of the form.
2. Full: `/set-password` pending; "before" crop.
3. Full: `/admin` with Add teacher pending; "before" crop of the dialog.
4. Crop: login after a 500, banner and focused "Sign in" (keyboard), the restored focus.
5. Crop: Add teacher after a 500, focus on the target of D1.
6. Crop: course page load error, "Try again" pending and focused; "before" crop (today it gives way to "Loading…").
7. Crop: admin language-list error, Retry pending and focused.
8. Crop: the row's focused "Reactivate" after deactivate.
9. Crop: the startup error of a guarded route, before and after (primary to secondary), and `startup-error-pending.png` (retry held and focused).

No shots for the course, lesson and part dialogs or for move and delete (no look changes), nor for the courses, students and admin lists (the same component as shot 6).
