# Design

## Context

See proposal.md "Why". `toTeacher` (`frontend/src/api/adminTeachers.ts`) casts with `String(item.x)`; `createTeacher` throws after a 2xx answer when the id or the link is missing. PR #851 is open and edits `AdminTeachersPage.tsx` around lines 23, 244-270, 317, 403, 469 and 874-933, and appends tests at the end of `AdminTeachersPage.test.tsx` and `e2e/adminTeachers.spec.ts`.

No new dependency and no Flyway migration.

## Goals / Non-Goals

**Goals:** a malformed answer is never shown as data; a 2xx create is never shown as a failed create; no conflict with PR #851.

**Non-Goals:** see proposal.md "Out of scope".

## Decisions

1. **Item guard like `toCourse`** (`courses.ts`): `typeof` checks of `id` (non-empty string or number), `name`, `email`, `timeZone`, `active`, `hasPassword`; anything else throws `Error('Response is not a teacher')`. `role` stays lenient. One bad item fails the answer, so the existing callers need no new code: the list shows `errors.generic` with "Try again", the pin lookup catches it (no pin), the teacher page's lookup keeps the fallback title. Alternative, dropping the bad item: rejected, the count and the page would silently lie. The `hasPassword` comment on the `Teacher` type goes.
2. **`createTeacher` returns `{id?: string; link?: string}`.** `id` is a non-empty string or a number, `link` a non-empty string; otherwise the field is left out. It catches only the unreadable body (`response.json()` after `apiRequest` has resolved), never an `ApiError` or a network failure from `apiRequest`, so R2-S3, R2-S4, R2-S6 and R2-S12 are unchanged. Alternative, a typed error thrown to the dialog: rejected, it needs more dialog logic for the same result.
3. **Edit places that avoid PR #851:** the type of the `onCreated` prop of `CreateDialog` (about lines 226-231), the page's `onCreated` (about lines 932-951), `adminTeachers.ts` and `adminTeachers.create.noLink` in the two translation files. The `try` block of `onSubmit` stays textually unchanged. New page tests go beside the R2-S6 test, not at the file end. The unmount test's `import { apiRequest } from '../api/client'` goes right after `import { App } from '../App'`, where PR #851 adds the same line. No new module-level test helper is called `heldAnswer`, `refusing`, `teacherSelf` or `onTeacherCabinet` (main's `held()` can be reused).
4. **The page's `onCreated`:** `showLink` only with a link (a link without an id gets an id that matches no row, so it stands above the list); `pinCreated` only with an id; without a link `setActionError(t('adminTeachers.create.noLink', { email }))` with the trimmed email. The list reload and closing the dialog are as today. A link already on the page stays (R3: only "Close" or a new link removes it).
5. **The unmount proof** is a plain Vitest without a scenario ID: hold the create POST, end the session with another request that answers 401, release a 201, and assert that the number of list requests did not grow and the login page says the session ended. The other request is sent with `apiRequest`, imported as decision 3 says. It fails without the `onCreated` mounted guard. `inFlight` is already proven by R2-S5. The mounted ref of `CreateDialog` only skips state updates and focus on detached elements; React 19 is silent about them, so no test can prove it (from reading the code, not from a mutation run). The PR says so.
6. The extra `GET /admin/teachers` on a 401 comes from a row action's reload before the page unmounts, not from create. It is harmless and stays.

## Risks / Trade-offs

- [Mail mode (`teachdash.mail.delivery=smtp`, the backend default) answers `{id, mailedTo}`, so every create shows the banner although the mail was sent; "New invite link" there sends another mail and shows the generic error] → until #489. The text is conditional, so it stays true.
- [The banner stays after a later successful create until a row action starts] → #562; it names the email, so it is not mistaken for the new teacher.
- [After a failed refresh of a first create the banner can sit above "No teachers yet"] → same class as the #562 first-create item.
- [One malformed teacher fails the whole page view; on the teacher page the lookup then keeps the fallback title and an empty list reads "no students yet" for a deactivated teacher] → accepted: the backend's fields are required by the accounts spec.
- [A stricter guard breaks a test mock with a partial teacher] → the full Vitest and Playwright runs show it.

## What other issues keep

- #562: the row action's link POST with an unreadable body, past-the-end, `aria-busy`, the stale action error, the copying in `onCreated`.
- #489: `mailedTo` and its own message.
- #570: the malformed-response tests of other screens and the other test gaps.

## UI design

### Screens touched

`/admin` only: the teacher list's load error (existing) and the state after a create.

### Layout (desktop and 360 px)

No layout change. The banner is in the action-error slot under the page header, the same slot as a row-action error. At 360 px it has full width and the text and email wrap (`overflow-wrap: anywhere`). No button or close control in the banner.

### States per screen

- Empty: unchanged; a malformed answer is never shown as empty.
- Error: a malformed list answer (load, search, page, reload) shows the existing error with "Try again"; a failed refresh of the same view keeps its rows (R1-S8). A create without a link shows the danger banner; a link box already shown stays.
- Loading and disabled: unchanged.
- Success: a create with a link and an id as today; with a link and no id, the link box above the list, no badge.

### Copy

| Key | en | ru |
|---|---|---|
| `adminTeachers.create.noLink` | No set-password link was received for {{email}}. Search for this address: if the teacher is listed, use “New invite link”. | Ссылка для {{email}} не получена. Найдите этот адрес в списке: если учитель там есть, нажмите «Новое приглашение». |

### a11y

The banner is `role="alert"` (`StatusMessage tone="danger"`). After the dialog closes, focus is on "Add teacher", as after any create; the next Tab stops are the page's usual order, with the pinned row's "New invite link" when the teacher was pinned. Close on the link box above the list returns focus to "Add teacher". No new `aria-*`.

### Components and tokens

Reused only: `StatusMessage`, `IssuedLink`, `ErrorWithRetry`, with the existing tokens `--color-danger-background`, `--color-danger-text`, `--space-group`, `--space-inline`, `--icon-size`, `--radius`. No new component or token.

### Visual plan

- `/admin`, malformed list: no change; existing `ErrorWithRetry`, secondary "Try again".
- `/admin`, create dialog: no change in any state (idle, busy, field error, form error).
- `/admin`, created without a link: primary is the danger banner in the action-error slot under the page header; secondary, when an id came, the pinned row with "Just added" and "Waiting for password", whose quiet "New invite link" is the recovery; tertiary, the rest of the list. The header's "Add teacher" stays the only primary button.
- `/admin`, created with a link and no id: as R2-S18 today: the link box above the list, Copy primary, Close secondary, no badge.

### Live-check items

- `http://localhost:8081/admin`, admin, ru, 360 px: the no-link banner with a long email (about 60 characters) wraps, no horizontal scroll. Reason: needs a faked answer; phone and Russian are not shot.
- Same route, admin, en, 1280: keyboard create with the faked answer: focus lands on "Add teacher", Tab reaches the pinned row's "New invite link". Reason: focus order.
- Same route, admin, with a screen reader if at hand: the banner is read once. Reason: not visible in a shot.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Components/Banner`: "A block with the tone's fill and text, padding `--space-group`, `--radius`, icon at `--icon-size` and text side by side, no shadow. Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#States`: "Error: ... A form-level error is a banner." "Empty: text that says what is missing and, where there is one, a `src/ui/` action." "Page loading is the text "Loading…" in the page body, with the layout space kept."
- `design-code.md#Colour`: "The accent is for actions and place, never for status. ... danger is red".
- `design-code.md#Direction`: "Status is never colour alone: success, neutral and danger always carry an icon and a word."
- `design-code.md#Accessibility`: "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element"; "When the pressed control disappears, focus moves to a named target, never to `<body>`".
- `design-code.md#Components/Data table`: "the issued-link box sits in its own row directly after the person's row"; "Just added" "on the pinned row at the top"; "A search with no match ..." unchanged.
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; Russian: «вы», «» quotes, `…`, no «пожалуйста», always ё; "Avoid demonstratives and possessives next to a name".
- `project-rules.md#Resolved conflicts` C10: "A message says what happened and how to fix it." C13: only UI the change adds or edits is in scope. C3: tokens only, reuse first.
- `project-rules.md#Base rules`: UI copy goes through i18n; pages set no `className`, use `src/ui/`.
- `refactoring-ui-patterns.md#Text wrapping and truncation`: don't truncate "important information, search results, error messages".
- `critique-rubric.md#Nielsen's 10 heuristics` 5 and 9: work kept when something fails; an error names the problem and suggests a next step.
- `accessibility-patterns.md#Error handling`: "Focus moves once ... no error summary takes the focus after it."

### Shot list

1. `/admin`, 1280x800, admin, en: create answered 201 `{id}` only: banner, pinned row, list. Reason: the only new composition.

No other shots: the load error, the dialog and the link box above the list do not change, so there are fewer than 3 screens. No "before" shot: no component changes its look.
