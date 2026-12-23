# Design: ui-admin-teachers-feedback

## Context

See proposal.md "Why". All behaviour sits in `frontend/src/pages/AdminTeachersPage.tsx` and `frontend/src/api/adminTeachers.ts`, plus one condition each in `StudentsPage.tsx` and `CoursesPage.tsx`. The scenarios are in the delta specs.

## Goals / Non-Goals

Goals: the eight items of #562 and the comment on the two other lists, in one frontend-only PR.

Non-goals: proposal.md "Out of scope". No edit in `.agents/design/`, no new token, component, icon or dependency, no access, auth or backend change.

## Decisions

### 1. A page the total says exists, with no rows, is a malformed answer

In `load()`, right after the `seq` check:

```ts
if (result.items.length === 0 && result.total > (view.page - 1) * PAGE_SIZE) {
  throw new Error('Response is not a page')
}
```

The existing catch gives the generic alert with "Try again", keeps rows of the same view and drops them on a view change. The redirect below it now only gets a strictly smaller last page, so it cannot loop. Alternative, redirecting to the same page: the URL does not change, the effect does not rerun and "Loading..." stays for ever (today's defect).

### 2. `aria-busy` only for a new view

```tsx
aria-busy={loaded && (loaded.q !== q || loaded.page !== page) ? true : undefined}
```

design-code.md#Components/Data table asks for it "While a new view loads". Reloads after a row action, a create or "Try again" announce nothing before or after this change, so nothing is lost. No separate `loading` flag is needed: `loaded` differs from the URL's view only until that view's load ends (a failure or the past-the-end replace drops it), so the flag is removed.

### 3. The empty list under a load error

```tsx
) : shown.length === 0 && !loadError ? (        // hides both empty states
message={loaded?.total === 0 ? t('adminTeachers.refreshFailed') : loadError}
```

`loaded` is the last successful answer of the shown view, so the text stays stable when the pinned row arrives. The heading count is not touched: R1 defines it as the last successful `total`. `StudentsPage` and `CoursesPage` get `&& !loadError` on their empty branch only; their alerts already say the list could not be loaded.

### 4. web-client R29 words

Text only: the dialog's buttons are "Deactivate" and "Keep active". The busy assertions do not change.

### 5. Two kinds of page message

```ts
const [actionError, setActionError] = useState<{ text: string; instruction?: boolean }>()
// drops a failure message, keeps an instruction
const dropFailure = () => setActionError((e) => (e?.instruction ? e : undefined))
```

- Instructions (`noLink`, `linkNotShown`) are set with `instruction: true`.
- `dropFailure` is called by `closeLink`, by the `onRetry` press, and by an effect keyed on `[q, page]` (search, pager, Back, Forward).
- A row action start already clears both. `onCreated` clears both when it shows a link, and sets `noLink` when there is none.
- Nothing is cleared inside `load()`: the reload that follows a failed action must keep its error. For the same reason the past-the-end replace, which is part of that reload, stores the view it goes to in a ref, and the `[q, page]` effect skips once for exactly that view. A Back that overtakes the replace is a real view change and clears the error.

Alternative, clearing in the `[load, q, page]` effect: it also reruns on a UI language change, which the decision does not list.

### 6. The link box goes with a successful deactivation

```ts
const dropLink = (id: string) => setShownLink((c) => (c?.id === id ? undefined : c))
// onConfirmDeactivate: if (done) { dropLink(target.id); setRefocusId(target.id) }
```

The backend voids the links on deactivation (`accounts` R7), so the box holds a dead link. A link without a usable id has `id: ''` and matches no teacher. Focus rules do not change.

### 7. A 2xx answer with no readable link

In `api/adminTeachers.ts`, replacing `requireLink`, for `issueResetLink` and `reactivateTeacher`:

```ts
export class LinkNotShownError extends Error {}

const body = await readJson(response).catch(() => undefined)
const link = stringField(body, key)
if (link) return link
if (stringField(body, 'mailedTo') !== undefined) throw new Error(`Response has no ${key}`)
throw new LinkNotShownError()
```

The link is a secret (constitution §5): the error has no message from the body and **no `cause`**, because a `SyntaxError` can quote the body. Nothing is logged or stored. `apiRequest` has already thrown for a network failure or a non-2xx, so those stay ordinary errors. A `mailedTo` string keeps today's generic message (#489): "create a new one" there would send repeated mails.

In the catch of `runRowAction`: on `LinkNotShownError`, `dropLink(teacher.id)`, set the instruction `adminTeachers.linkNotShown` with `action` = `adminTeachers.actions.resetLink` when the pressed action is `reset`, else `inviteLink`, and, when there is an `issuer`, set `refusedIssuer.current = issuer` so the existing effect gives the button its focus back. That effect now asks `focusUnmoved(button)` instead of comparing with `<body>` only: on phone-safari a tap leaves focus on `<main>`, so focus never returned. The 403 path (R5-S7) uses the same effect and gets the same fix. `keepList` stays false: the list reloads.

The secrecy test must be able to fail: its body is one that `JSON.parse`'s own message quotes (the bare token as the whole body), and the test first asserts that.

### 8. Busy rows written in one place

`busyRef` stays (it stops a second press before the next render, R4-S2, R5-S4) beside the `busyActions` state. One helper, `setBusy(id, action | undefined)`, writes the ref and then the state if mounted. No behaviour change; existing tests cover it. `onCreated`'s copy stays: it adds `id ?? ''` and the issuer and must reset the copy state.

## Existing tests that change

| Test | Change | Reason |
|---|---|---|
| `AdminTeachersPage.test.tsx`, `[web-admin-teachers/R2-S22]` | the last assertion (her link is above the list) becomes "her link is nowhere on the page"; one assertion added before the deactivation: her link is shown | R3-S15 removes the link on deactivation; with the added precondition the absence check cannot pass when no link was ever shown |
| `AdminTeachersPage.test.tsx`, `[web-client/R29-S4] Confirm shows its busy label, Cancel ...` | title only: "Confirm" to "Deactivate", "Cancel" to "Keep active", and the clause "and the row Deactivate is not busy" dropped; no assertion changes | the words of R29-S4; its THEN does not say that clause and nothing asserted it |
| `frame.test.tsx`, `[web-client/R36-S32] A query change and Back or Forward keep the failure banner` | the stubbed teacher list gets one well-formed teacher in `items`, `total` 60 kept; no assertion changes | `{items: [], total: 60}` is a load error under R6-S31, so no pager was shown (proposal Clarification 12) |

No other existing test changes. If another one fails, the implementer stops and reports it.

## Scenario title

`openspec validate --strict` matches a scenario of a MODIFIED requirement by its whole title, so the delta keeps the title of `main`. After the sync, in the archive commit, web-client R29-S4 is renamed in `openspec/specs/web-client/spec.md` (id and text unchanged; the coverage script matches ids only), as `2026-12-23-ui-question-preview-picks` did:

| Scenario | New title |
|---|---|
| R29-S4 | The pressed row button and the dialog's Deactivate show their busy labels |

## Open PRs

| PR | Its requirements | Shared files | Note |
|---|---|---|---|
| #907 ui-media-upload | web-client R5, web-media | `en.json`, `ru.json` | we change R29 only |
| #902 ui-item-link | web-content-items, web-item-link, web-item-sort, web-item-word-box | `en.json`, `ru.json` | text merge only |
| #921 ui-course-delete | web-content-structure, ADDs R22-R25 | `CoursesPage.tsx`, `CoursesPage.test.tsx`, `en.json`, `ru.json` | we touch the empty branch only; the new test does not stand at the end of the test file |
| #913, #923 | backend capabilities | none | none |

## Engineer must look

- The heading count stays 0 after a failed refresh of an empty list, also over one pinned row, although the issue comment asks to hide the stale count: R1, R1-S8 and web-teacher-students R1-S5 define the count as the last successful answer.
- `onCreated` is left as it is (the second half of item 8).
- The instruction messages ("No set-password link was received ...", "... could not be shown") survive a search, a page change, "Try again" and "Close".
- `{mailedTo}` answers stay a generic error until #489.
- The existing test of R2-S22 changes (table above).

## Risks / Trade-offs

- [While the reload after a create is pending, an empty list still reads "No teachers yet"] → left as is (decision in proposal.md).
- [After "Reactivate" the pressed button is replaced and focus is not moved] → not in the issue, left as is.
- [With SMTP delivery the link actions still show a generic error] → #489.
- [An instruction message stays on other pages of the list until the next row action or create] → accepted: the admin follows it there.

## Migration Plan

Static frontend deploy; no data change, no Flyway migration, no new dependency. Rollback is a revert.

## UI design

### Screens touched

`/admin` (admin). `/teacher/students` and `/teacher` (teacher): the empty text under a load error only.

### Layout (desktop and 360 px)

No layout change. A long banner wraps to 2-4 lines and the link box stacks under it at 360 px, with no horizontal scroll.

### States per screen

| Screen | Empty | Error | Loading | Disabled | Success |
|---|---|---|---|---|---|
| `/admin` | hidden while the load error is shown | new refresh text for an empty list; past-the-end answer; "could not be shown" | `aria-busy` for a new view only | unchanged | link box removed on deactivation |
| `/teacher/students` | hidden while the load error is shown | unchanged text | unchanged | unchanged | unchanged |
| `/teacher` | hidden while the load error is shown | unchanged text | unchanged | unchanged | unchanged |

### Copy

| Key | EN | RU |
|---|---|---|
| `adminTeachers.refreshFailed` | The list of teachers could not be refreshed. | Не удалось обновить список учителей. |
| `adminTeachers.linkNotShown` | {{name}}: a link was created, but it could not be shown. Earlier links no longer work. To create a new one, use “{{action}}”. | {{name}}: ссылка создана, но показать её не удалось. Прежние ссылки больше не работают. Чтобы создать новую, нажмите «{{action}}». |

`{{action}}` is the label of that teacher's link button.

### A11y

Both messages are `role="alert"` (the existing danger `StatusMessage` and `ErrorWithRetry`). After a link button press with an unreadable answer, focus returns to that button unless the person moved it. Tab order is unchanged. No new ARIA attribute; `aria-busy` is set less often.

### Components and tokens

Existing `ui/` components only. No new, changed or removed token, radius, shadow or component.

### Visual plan per screen and state

No new token, component, radius, shadow or dependency. Tokens in use: `--color-danger-background/-text` (banner), `--color-text`/`--color-text-muted`, `--space-*` as they are.

- **`/admin`, empty list, refresh failed.** Primary: the issued-link box (Copy). Secondary: danger banner "The list of teachers could not be refreshed." with secondary "Try again" below. Tertiary: header count "0", search field. No empty text, no table. With a pinned teacher: table with pin and link row, banner above it. Density unchanged; 360: stacks in one column.
- **`/admin`, unreadable link.** Danger `StatusMessage` in the header feedback area (above the toolbar); wraps to 2-3 lines, never truncated. The teacher's old link box is gone. Rows unchanged; the pressed button returns to idle.
- **`/admin`, after deactivation.** The link row under that teacher disappears; row reads "Deactivated" with "Reactivate" focused; no message added.
- **`/admin`, page past the end that the total says exists.** First load: banner and "Try again" instead of "Loading...", no count. With rows shown: rows and count stay, banner above.
- **`/admin`, reloads.** No visual change (`aria-busy` had no look).
- **`/teacher/students` and `/teacher`, empty and load error.** Banner and "Try again" only (link box above it on Students); the muted empty text is gone; header action unchanged.

### Live-check items

- `/admin` (admin, ru, 360): empty list, create with the reload blocked; long banner and link box wrap, no horizontal scroll. Not a shot: phone/locale.
- `/admin` (admin, en and ru, 360): unreadable reset answer; the 3-4 line banner wraps. Not a shot: phone/locale.
- `/admin` (admin, en, screen reader): press a row link action, then Copy; "Copied" is announced. Not a shot: not visual.
- `/admin?page=2` (admin, en): stubbed `{items: [], total: 45}`; Try again keeps focus while pending and after a repeat failure. Not a shot: behaviour.
- `/teacher` (teacher, en): empty course list, switch language with the request failing; no "No courses yet". Not a shot: same look as the Students crop.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- "Error: ... A form-level error is a banner." / "Empty: text that says what is missing and, where there is one, a `src/ui/` action" (design-code.md#States)
- "Loading (a request in flight): the button is disabled, its label becomes the progressive form ..., `aria-busy="true"`, and its width does not change" (design-code.md#States)
- "One exception, the focus-keeping pending retry ...: `aria-disabled="true"` and no native `disabled` ... no `aria-busy`." (design-code.md#States)
- "While a new view loads the old rows stay and the list area has `aria-busy="true"` (no spinner, no dimming)." (design-code.md#Components/Data table)
- "A visually hidden always-rendered `role="status"` region (`LiveStatus`) announces the result after a search or page response." (design-code.md#Components/Data table)
- "the issued-link box sits in its own row directly after the person's row" (design-code.md#Components/Data table)
- "Error banners are `role="alert"` ... The icon is aligned to the first text line. A banner fills its column or container ... the retry button sits below it at its own width." (design-code.md#Components/Banner)
- "Primary: accent fill ... one primary per group. Secondary: surface fill, control border." (design-code.md#Buttons, icons and tooltips/Button roles)
- "When the pressed control disappears, focus moves to a named target, never to `<body>`" (design-code.md#Accessibility)
- "After a form request ends ... nothing is restored ... when the person moved focus to another control during the request." (design-code.md#Accessibility)
- "A query-only change made by a page's own controls (a search commit, a pager press) is not a view change" for focus (design-code.md#Accessibility)
- "UI copy is neutral, sentence case, second person, no apologies" (design-code.md#Copy and languages)
- "formal «вы» ...; «» quotes; `…` for the ellipsis" / "A name stays in the base case through a colon form" / "Always write ё" / "a one-letter word is followed by a non-breaking space" (design-code.md#Copy and languages)
- "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ..., not by truncating." (design-code.md#Layout and screens)
- "Error messages say what happened and how to fix it, not just the problem (C10)" (checklist.md#Rules)
- "Async updates (toasts, validation) need `aria-live="polite"`" (checklist.md#Rules)
- "Say what went wrong and how to fix it (C10). Errors don't apologise and are never vague" (frontend-design-copy.md#Writing in the interface)
- "Don't truncate: body text, important information, search results, error messages." (refactoring-ui-patterns.md#Text wrapping and truncation)
- "UI the change adds or edits" includes copy and behaviour (handlers, focus, states) (project-rules.md#Resolved conflicts, C13)

### Shot list

Desktop 1280x800.

1. Full `/admin` (admin, en): first teacher created, refresh failed: link box, new banner, Try again, no empty text. Main changed state.
2. Full `/admin` (admin, en): after deactivating the teacher whose link was shown: no box. Absence, so the whole screen.
3. Full `/admin` (admin, en): unreadable-link banner above the toolbar, rows below. New copy.
4. Crop, `/admin?page=2`: past-the-end error state. Was "Loading...".
5. Crop, `/teacher/students`: empty and failed refresh after add, "before" and "after". Look changes (text removed).
6. Crop, `/admin` (admin, en): as 1, but the lookup finds the teacher (R1-S14, second run): banner above the pinned row and its link row, count 0.

No shot for `aria-busy`, message clearing, R29-S4 or the busy refactor (no look change). No "before" for 1: crop 5 shows the same defect.
