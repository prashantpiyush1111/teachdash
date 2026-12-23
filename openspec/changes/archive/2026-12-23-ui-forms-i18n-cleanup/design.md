# Design

## Context

See `proposal.md`. Frontend only. `ui/Form.tsx` takes an optional `noValidate`; eight call sites pass
it, login, set password and join do not. `api/client.ts` holds two path sets that exempt requests
from the 401 session-end handler. The four guards of `auth/guards.tsx` repeat the loading and error
branches.

No new dependency, no Flyway migration, no new design token.

## Goals / Non-Goals

**Goals:** one empty-field convention on every form; item 4-6 refactors with no behaviour change.

**Non-Goals:** the list in `proposal.md` "Out of scope".

## Decisions

The choices and their reasons are D1-D20 in `proposal.md`. The shapes below follow from them.

### Empty-field check (D1-D3, D18)

`frontend/src/userRules.ts`, beside `passwordRules.ts`, holds the user field names and one
`missingFields` helper: text values are empty when `trim() === ''`, passwords and selects when
`=== ''`. The helper takes `t` and gives each empty field its message: `languages.required` for
`nativeLanguage`, `fieldErrors.REQUIRED` for the rest. Add teacher, Add student, Profile and join use it for the user fields; login, set
password, join and the password form use the generic part. `items/isBlank.ts` copies Java whitespace
for item text and is not used here.

Order in a submit handler:

1. The in-flight guard.
2. Clear the old banner, then `fieldErrors.clearAll()` (the hook records the focused element there).
   On login this and the check run before `inFlight` is set. On join and Add student the banner is
   `useSubmit().error`, so `useSubmit` also returns `clearError()`, called here (D18); `run` still
   clears it itself. `AssignStudentDialog` does not call it.
3. The empty check, collecting **all** empty fields.
4. Only then the password length and match rules.
5. The request.

On a form with two new-password fields the empty check must come before `passwordProblem`: otherwise
an empty submit gives `tooShort`, no hint is visible and focus lands on the repeat field with no
message. When anything is missing, or a password rule is broken, one `fieldErrors.show` marks the
missing fields and focuses the first field from the top that has a message or a hint, as
`PasswordForm.tsx` does today (keep its hint announcer handling).

Set password and join gain a `confirm` key in `useFieldErrors` (a backend name the server never
sends, as `repeat` in `PasswordForm.tsx`), `error = hint ?? errors.confirm` on the repeat field, and
`clear` on its edit.

### `errorMessage` (D15)

```ts
errorMessage(failure: unknown, t: TFunction): string
// failure instanceof ApiError ? failure.message : t('errors.generic')
```

In `api/client.ts`. The 14 places: `LoginPage`, `SetPasswordPage`, `useSubmit`, `CoursesPage`,
`StudentLessonsPage` (the one ternary), `ProfileForm`, `PasswordForm`, `StudentsPage`,
`JoinLinkPanel` (2), `AdminTeachersPage` (3), `JoinPage`. The text is still chosen when the request
fails, so a later language switch does not re-translate it (`web-client` R20-S7). Hook dependency
lists keep `t`.

### `sessionCheck` (D11, D12)

`apiRequest` options get `sessionCheck?: boolean` (default true), documented as "401 only". The 401
branch becomes `status === 401 && options.sessionCheck !== false && epoch === sessionEpoch`. Epoch
capture, `sentFrom` and the 403 branch do not change. `UNAUTHORIZED_EXEMPT`,
`UNAUTHORIZED_EXEMPT_GET` and `isExemptFromUnauthorized` are deleted.

| Call site | Request | Flow | Exempt today | After |
|---|---|---|---|---|
| `AuthProvider` `login` | POST auth/login | login | yes | `sessionCheck: false` |
| `AuthProvider` `logout` | POST auth/logout | Log out | yes | `sessionCheck: false` |
| `AuthProvider` set password | POST password-links | set password | yes | `sessionCheck: false` |
| `AuthProvider` `readCurrentUser` | GET me | startup and the 403 check | yes | `sessionCheck: false` |
| `AuthProvider` after a join | GET me | join | yes | `sessionCheck: false` |
| `api/useReachability.ts` | GET me, `credentials: 'omit'` | reachability (login page) | yes | `sessionCheck: false` |
| `api/profile.ts` | PATCH me, POST me/password | profile | no | unchanged |
| every other `apiRequest` (`join-links/*`, `admin/*` included) | any | - | no | unchanged |

No caller adds a query or a slash to the three paths, so the old path cleaning changes no real
request. A request that no code sends (for example `GET auth/login`) was exempt by the list and is
not by default under the option. The 403 condition `!(method === 'GET' && path === 'me')` stays.

### `AuthGate` (D14)

```tsx
AuthGate({ layout, children: (state) => ReactNode })
// loading -> Loading, error -> StartupError, else children(state) with state anonymous | user
```

In `auth/guards.tsx`, used inside `RequireRole`, `RequireUser` (`reading`), `AnonymousOnly` (`form`)
and `HomeRedirect` (`reading`). `App.tsx` does not change, so the element tree does not remount
pages. No hook is called inside the render function; `sawAnonymous` stays in `AnonymousOnly`, above
the gate.

### Overlap with open PR #863

#863 swaps the time zone `Select` for `TimeZoneSelect` in `JoinPage`, `AddStudentDialog`,
`AdminTeachersPage` and `ProfileForm`, adds `id` to `ui/Select.tsx` and a `timeZone` block in
`en.json` next to `languages`. Keep the edits there to `onSubmit`, the `useFieldErrors` list, the
repeat field, the `<Form` line and the catch blocks. Do not touch the time zone JSX or
`ui/Select.tsx`. A small conflict in `en.json` is possible. `required` carries over to the new
component. #868 changes lines of `StudentsPage` near the catch that gets `errorMessage`.

## Risks / Trade-offs

- [web-profile/R6-S4 needs a new heading, and `openspec validate` refuses a renamed heading in a MODIFIED
  block] → the heading line is renamed in `openspec/specs/web-profile/spec.md` in this PR too (D17).
- [An empty submit on set password focuses the repeat field with no message] → the empty check runs
  before the password rules; web-auth/R5-S13.
- [A repeat error stays after the person fills the field] → `onChange` calls `clear`;
  web-auth/R5-S13 and R7-S18.
- [`GET me` after a join or in reachability misses `sessionCheck: false`; no screen changes today] →
  the caller test and the source-count test.
- [Someone later adds `sessionCheck: false` to a normal request] → the source-count test fails.
- [Lint cleanup drops `t` from `CoursesPage.load` and the list stops reloading on a language switch]
  → `errorMessage` takes `t`.
- [`errorMessage` applied to the `LessonPage` item-limit case would show server messages] → it stays.
- [Add student has behaviour that no spec states, `web-teacher-students` R2 is held by #868] → unit
  tests hold it.
- [A stale MODIFIED block of `web-item-*` or `web-content-items` overwrites text that #877 or #860
  archives first] → copy each block again from `main` at archive time.
- [Login with a malformed email uses one rate-limit attempt] → accepted (D4).

## UI design

### Screens touched

`/login`, `/set-password`, `/join` (visitor), the Add student dialog on `/teacher/students`, the
native-language selects (Add teacher, Add student, Profile, Join), and every form or editor that
shows a generic field error (text only).

### Layout (desktop and 360 px)

No layout change. An empty submit removes an old form banner on every converted form (D18). Messages sit under their fields in the existing field layout; the form grows
downward only and scrolls; at 360 px `ru` messages wrap with no horizontal scroll.

### States per screen

| Screen | Empty submit | Error | Loading, disabled, success |
|---|---|---|---|
| `/login` | both fields marked, focus topmost, no request | backend banner as today, 429 included | unchanged |
| `/set-password` | both fields marked, focus "New password" | hints as today | unchanged |
| `/join` visitor | five fields marked, focus Name, old banner gone | `INVALID_FORMAT` under Email | unchanged |
| Add student dialog | name, email, language marked, focus Name, old banner gone | as today | unchanged |
| Language selects | - | unchanged | options in shown-name order |

### Copy (i18n keys and text)

| Key | `en` | `ru` |
|---|---|---|
| `fieldErrors.REQUIRED` | "Fill this in." | «Заполните это поле.» (unchanged) |
| `fieldErrors.INVALID_FORMAT`, `fieldErrors.INVALID_TYPE` | "This value is not valid. Check it." | «Значение недопустимо. Проверьте его.» (unchanged) |
| `languages.required` | "Choose a native language." | «Выберите родной язык.» (unchanged) |
| `errors.RATE_LIMITED` | "Too many requests. Try again in a few minutes." (unchanged) | «Слишком много запросов. Попробуйте через несколько минут.» (unchanged) |

No new key.

### A11y (focus order, keyboard, aria)

Every empty field is `aria-invalid` and described by its message; focus moves once, to the topmost;
no error summary takes focus. Native `required` stays on the inputs (it exposes the required state),
with no duplicate `aria-required`; the language select keeps `aria-required`. No asterisk or marker.
The language hint stays in the select's description with the error. Keyboard behaviour is unchanged.

### Components and tokens

Reused: `Form` (always `noValidate`), `TextInput`, `PasswordInput`, `Select`, `LanguageSelect`,
`StatusMessage`, the existing field error look. No new component and no new token.

### Visual plan

`/login` (empty submit)
- Hierarchy: h1, then fields with their messages, then the primary button (full width on phones only).
  Banners stay as today.
- Tokens/components: existing `TextInput`/`PasswordInput` error (2px danger border, alert icon,
  `--text-small`). No new token.
- Layout/density: `--form-width`, `--space-block` between fields; the form grows downward only; same
  at 360 px.

`/set-password#token=` (empty submit)
- Both fields show `REQUIRED`; focus on "New password"; no hint region text. A length or mismatch
  hint never shows with `REQUIRED` on the same field.
- Layout as login; the Show buttons stay beside the inputs, the message sits under the row.

`/join#token=` visitor (empty submit)
- Name, Email, Native language (`languages.required`), Password, Repeat marked; time zone is
  preselected. Focus on Name. No banner.
- The language hint stays in the description with the error. Five messages lengthen the page; it
  scrolls, nothing is fixed.
- 360 px `ru`: messages wrap under their fields, no horizontal scroll.

`/teacher/students` Add student dialog (empty submit)
- Name, Email, Native language marked at once; focus on Name; dialog footer unchanged; the dialog
  body scrolls if taller than the window.

Language selects (Add teacher, Add student, Profile, Join)
- Options in shown-name order; closed control unchanged; "Choose a language" stays first and hidden
  in the list as today.

Reworded field errors (all forms and editors)
- Text only; shorter in `en`, so no layout risk. No change in `ru`.

Loading, success, disabled states: unchanged.

`/login`, 429 (items 3-6)
- Existing danger banner above the submit button, existing text; no new token or component. Guard
  loading and startup error: same components and layouts as today.

### Live-check items

- `/login`, visitor, `ru`, 360 px and desktop: empty submit; both messages, focus on email.
- `/login`, visitor, Chrome with saved credentials, `en`: press "Sign in" on the autofilled form; no
  false `REQUIRED` (autofill cannot be shot or faked).
- `/login`, visitor, Safari/WebKit: click "Sign in" empty; focus reaches the email field (engine not
  shot).
- `/set-password#token=<link>`, `ru`, 360 px: empty submit (width not shot).
- `/join#token=<link>`, visitor, `ru`, 360 px: empty submit, five messages, no horizontal scroll.
- `/teacher/students` Add student, teacher, `ru`, 360 px: empty submit.
- `/profile`, teacher: open the native language list, switch the UI language from the Profile menu,
  reopen; order re-sorted and the choice kept (native popup cannot be shot).
- `/admin` Add teacher, admin, iOS Safari: native picker shows the sorted order.

### Shot list (desktop, 1280x800)

1. Full: `/join#token=`, visitor, `en`, empty submit. Main changed screen, five messages.
2. Full: `/login`, visitor, `en`, empty submit. The issue's named screen.
3. Full: `/set-password#token=`, `en`, empty submit. Third converted form.
4. Crop: Add student dialog, teacher, empty submit. Changed component state (all at once).
5. Crop: `/join` Email field with a mocked backend `INVALID_FORMAT`. The reworded text.
6. Crop: `/join` repeat field with the submit button, empty submit. The end of the form, below the
   fold in shot 1.

No "before" shots: idle looks do not change and the native bubble is not captured by Playwright
screenshots. No shot of the sorted list (native popup); unit tests prove order.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#States`: "Error: an input gets a `--border-width-strong` `--color-danger-text`
  border (padding reduced by one border width so the text does not move), an alert icon at
  `--icon-size-small` and the message below it in danger text at `--text-small`;
  `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."
- `design-code.md#States`: "Focus: `:focus-visible` shows a `--border-width-strong` outline in
  `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never
  used."
- `design-code.md#Components/Fields`: "A field is a label (600), the control, an optional hint
  (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are
  `--space-block` apart."
- `design-code.md#Components/Fields`: "Optional fields get "(optional)" in the label (#165, its own
  change): the exceptions are marked, not the required fields."
- `design-code.md#Components/Fields`: "Select: native `<select>` with `appearance: none` and an inset
  chevron icon".
- `design-code.md#Components/Dialog`: "First focus skips the head close button and goes to the first
  field, or to the safe choice when there are no fields."
- `design-code.md#Components/Login and set-password`: "The form is centred, `--form-width` wide, with
  its top at `--login-top-offset` (... so an error banner grows the form downward only ...)"; `/join`
  uses the same band and form layout.
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no
  apologies (project rules C1, C10)."
- `design-code.md#Copy and languages`: "messages are in the imperative («Обновите список»)" and "No
  «пожалуйста», even where the English copy keeps "Please"."
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll
  (`specs/web-client` R7)." and "Russian runs 20 to 40 percent longer: layouts absorb it with
  wrapping".
- `design-code.md#Accessibility`: "a field error keeps the focus on that field (web-client R17)".
- `accessibility.md#Error handling (3.3.1, 3.3.3)`: "Show each error under its field, set
  `aria-invalid="true"` on the field and link the message with `aria-describedby`; the message says
  what happened and how to fix it (C10)."
- `accessibility-patterns.md#Error handling`: "Focus moves once, to that field, which reads its
  description; no error summary takes the focus after it."
- `checklist.md#Forms`: "Submit button stays enabled until request starts"; "Errors inline next to
  fields; focus on error follows web-client R14-S12 and R17-S3 (C12)".
- `checklist.md#Forms`: "Use correct `type` (`email`, ...)"; "Never block paste".
- `frontend-design-copy.md#Writing in the interface`: "Say what went wrong and how to fix it (C10).
  Errors don't apologise and are never vague about what happened."
- `project-rules.md#Resolved conflicts`: C3 (tokens only, reuse first), C7 (native elements first),
  C8 (autocomplete tokens), C10, C12.
- `critique-rubric.md#9. Help users recognise, diagnose and recover from errors`: "the user's input
  kept."
