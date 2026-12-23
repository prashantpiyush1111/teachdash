# Design: ui-join-page-fixes

## Context

`pages/JoinPage.tsx` reads the token once, so a second link pasted into the same tab changes nothing. `pages/JoinLinkPanel.tsx` clears its load error before the retry answers. `ui/IssuedLink.tsx` drops a pending copy when its box moves. The findings are in `.agents/reports/ui-join-page-fixes/frontend-researcher-1.md`; decisions D1-D13 and C1-C5 are in the proposal.

## Goals / Non-Goals

Goals: the fixes of the proposal, with no layout, token or API change.

Non-goals: everything under the proposal's "Out of scope"; no edit of `useFieldErrors.ts`, `useSubmit.ts`, `ErrorWithRetry.tsx`, `Button.tsx`, `AuthProvider.tsx`, `.agents/design/` or the tokens.

Files edited: `pages/JoinPage.tsx`, `pages/JoinLinkPanel.tsx`, `ui/IssuedLink.tsx`, `issuedLink.copyByHand` in `i18n/en.json` and `i18n/ru.json`, and tests. The owners of `focusMemoryRef` (`AdminTeachersPage.tsx`, `StudentsPage.tsx`) are not edited: the added field of `IssuedLinkFocus` is optional. They are edited only if the type turns out to need it.

## Decisions

### 1. An outer page owns the token, a keyed inner view owns the rest (D1-D4, C3)

```tsx
// outer JoinPage
const [latest, setLatest] = useState(readToken)          // updated by a `hashchange` listener
const [shown, setShown] = useState({ token: latest, n: 0 })
const [hold, setHold] = useState<'none' | 'running' | 'answered'>('none')
const { state, joinWithLink } = useAuth()
if (hold === 'answered' && state.status === 'anonymous') setHold('none')
else if (hold === 'none' && latest !== shown.token) setShown({ token: latest, n: shown.n + 1 })
return (
  <JoinView key={shown.n} token={shown.token} focusTitle={shown.n > 0}
    answered={hold === 'answered'} joinWithLink={tracked} />
)
```

- `tracked` wraps `joinWithLink`: `setHold('running')`, then await; after the answer `setHold('answered')` and return the user; on a throw `setHold('none')` and throw again.
- The hold has three states. A failed join ends it at once. A success never releases it in a `finally`: `AuthProvider` applies the new user inside `joinWithLink`, and a signed-in student's `onJoined`, which leads to the navigation, runs after it, so a release there could swap the key in that render and a join that worked would show "Join {other teacher}" instead of the cabinet.
- After a success the hold stays while the cabinet opens or the startup error is shown, and a join whose session load fails resolves, so "Try again" opens the cabinet (R7-S16). It ends only when the session status is `anonymous` after the answer (the retried load found no session): the newest link is then checked (C3). The `answered` state is needed because a visitor's status is also `anonymous` while the join runs. `apply` runs inside `joinWithLink`, before `setHold('answered')`, so the status of before the answer never meets `answered`.
- The key is the counter `n`, never the token. The token stays in memory and in the address bar as today: no key, storage, log or request URL holds it; the preview and join requests carry it in their bodies.
- The key change unmounts the old view, which aborts a pending preview through the effect that exists today (O3).
- The inner view focuses its title in a mount effect when `focusTitle` is true.
- `useState` plus a listener, not `useSyncExternalStore(readToken)`: the latter re-reads the address on any render and could see an empty fragment while a `navigate` away is pending.

When the join worked and the session load failed, the startup error replaces the form or the button, so the title takes focus (C2). An effect in the inner view does it, for the visitor and the signed-in student:

```tsx
useEffect(() => {
  if (answered && state.status === 'error') titleRef.current?.focus()
}, [answered, state.status])
```

The outer `answered` is used, not the view's `joined`: a signed-in student's `joined` is set only after `joinWithLink` resolves.

Alternative: reset each state by hand. That is about 15 pieces of state and two hooks, and one forgotten item is a stale banner.

### 2. `EMAIL_TAKEN` (D5)

The email field's `onChange` also calls `setEmailTaken(false)`. One flag drives the banner, `aria-invalid` and `aria-describedby`, so they go together.

### 3. Focus and disabled fields on the join form and the signed-in button (D6, D7)

- Join form: `fieldErrors.rememberFocus(event.currentTarget)` after the client checks, before `run`. Pass `fieldErrors.endRequest` to `run` as its `onEnd`, as the course and lesson dialogs do since #889 (C7). After `EMAIL_TAKEN` the page's own layout effect focuses the email field before the restore runs (an effect of the same render), and the restore leaves a focus that has moved. A 410 and a join that worked remove the form and a placed field error drops the restore, so none needs a branch of its own.
- Signed-in button: wrap the alert and the button in `<Form onSubmit>`, make the button `type="submit"` (`preventDefault`, no `onClick`), and use `useFieldErrors([])` for `rememberFocus` and `endRequest` the same way.
- The six fields of the join form get `disabled={submitting}`; the password "Show" buttons follow their field.

### 4. Panel retry (D8)

In `JoinLinkPanel.load` remove `setLoadFailed(false)`, and pass `busy={running === 'load'}` to `ErrorWithRetry`. A loaded link wins over `loadFailed` in the render. The `focusTarget` `'retry'` goes: the button stays on the page and `ErrorWithRetry` takes and keeps its focus since #889, so a failed retry moves no focus, and a control the person moved to keeps it (C8).

### 5. The pending copy moves with the focus memory (D9, D10)

- `IssuedLinkFocus` becomes `{ link: string; index: number; pending?: Promise<'copied' | 'manual'> }`; `index` is `-1` when focus is outside the box.
- The promise of a press covers the whole result: the clipboard write and, for a repeated press, the 100 ms wait.
- The box keeps the promise of its current press; it is cleared when it settles and when the link or `disabled` changes.
- The layout cleanup writes the memory when focus is inside the box **or** a press is pending. On mount, focus is restored only for `index >= 0` with focus on `<body>`, as today.
- On mount a box with a memory of the same link that carries `pending` follows it: it takes a press number, keeps that promise as its current press (so the cleanup writes it again when the box moves a second time, R3-S9, or strict mode mounts it again) and, when the promise settles and the number is still current, shows the result through `setCopy`. For `'manual'` it selects the link (`selectFromStart`) only when `document.activeElement` is inside its own box.
- React strict mode mounts, unmounts and mounts again: the drop effect's cleanup then invalidates the press number, so the second setup must follow the promise again. The focus-memory effect stays declared before the drop effect, so its cleanup reads the pending press before it is dropped. The memory effect does not depend on the result (code review F1): a run for a new result would follow again a press that the drop effect cancelled in the same commit, when `disabled` and the result change together. It runs only when the box mounts or its link changes.
- A closed box has no new box; another link does not match the memory; a newer press changes the number (R3-S11).
- `issuedLink.copyByHand` changes its text (copy below).

Alternative: a module-level `Map<link, Promise>` (the research proposal), rejected by D10. Undo: revert the one file.

No new dependency. No Flyway migration.

### 6. Proof

- jsdom does not move focus off a disabled element, so a unit focus test can pass without the fix. A unit test blurs the control while the request is held, and focus after a failure (R7-S12, R8-S5) and after a link change (R7-S21) also gets an assertion in Chromium and WebKit, in `e2e/join.spec.ts` or a neighbour, run on `desktop-chromium`, `phone-chrome` and `phone-safari`. The title focus of R7-S16 and R8-S1 needs no browser run: jsdom drops focus to `<body>` when the focused element is removed, so a unit test fails without the effect. A link change is a same-document `page.goto` from `#token=abc` to `#token=def` (see `openJoin` in `e2e/joinFrame.spec.ts`).
- The changed Then of web-teacher-students R4-S10 ("the new Try again" becomes the same button) changes an existing test in `pages/StudentsJoinLink.test.tsx`: it asserts the same element, so it is not weaker.
- `ui/IssuedLink.test.tsx` gets the two runs of D11: a move after a successful "Copy" with focus in the field (caret at 0, "Copied" shown), and two presses, a link change and one press whose result shows with no 100 ms wait.

## Risks / Trade-offs

- A join that never answers holds the new link until a reload (the join has no client timeout; inferred).
- A visitor submits, pastes a new link and the old join answers `EMAIL_TAKEN`: the page switches and they never see that answer (D3).
- The `setState` in the `hashchange` effect may meet the `react-hooks/set-state-in-effect` lint rule; it is set from the listener, not in the effect body.
- A second identical failure of the panel retry is silent for a screen reader, as on the other pages (D8).

## Migration Plan

None: frontend only.

## UI design

### Screens touched

`/join` (visitor and signed-in student), `/teacher/students` (join-link panel), and the issued-link box on `/admin` and `/teacher/students`.

### Layout (desktop and 360 px)

Unchanged.

### States per screen

- `/join` visitor: loading, incomplete link, invalid link, check failed with "Try again", form, form sending (fields, "Show" buttons and submit disabled), form with field errors, `EMAIL_TAKEN` banner (gone on typing in email), 429/500/network banner. A link change shows the new link's states from the start.
- `/join` signed-in student: button, sending, failure banner above the button, refusal message, invalid link. Teacher or admin: unchanged.
- Join-link panel, load error: alert and "Try again"; retry pending: the same, the button `aria-disabled` and dimmed; then the link, "Create link" or the same error.
- Issued-link box: idle, "Copied", copy-by-hand; a moved box shows the pending result when it arrives.

### Copy (i18n keys and text)

| Key | en | ru |
|---|---|---|
| `issuedLink.copyByHand` | The link could not be copied. Copy it by hand. | Не удалось скопировать ссылку. Скопируйте её вручную. |

No other string changes.

### A11y (focus order, keyboard, aria-*)

- Focus order is unchanged.
- A link change focuses the new page title (`h1`, `tabIndex={-1}`).
- A join that worked while the session load failed focuses the page title.
- A form-level failure returns focus to the field that submitted by Enter, else to the submit or "Join" button; a control the person moved to keeps it. `EMAIL_TAKEN` focuses the email field; a field error focuses that field.
- Disabled fields use native `disabled`. The pending "Try again" is `aria-disabled` with no native `disabled`.
- The `EMAIL_TAKEN` banner stays the email field's description only while it is shown.

### Components and tokens

Reused: `Form`, `Button`, `ErrorWithRetry` (`busy`), `StatusMessage`, `IssuedLink`, `Panel`, the existing inputs with `disabled`. No new component and no new token.

### Visual plan

Hierarchy, layout and tokens do not change. No new token or component. Density as today.

**/join, visitor, after a link change**
- Same views as a first opening; h1 is primary and focused (focus ring visible).

**/join, visitor, EMAIL_TAKEN then typing**
- Banner and red field border go; the submit moves up by the banner height; the edited field does not move.

**/join, visitor, sending**
- Primary: busy submit. Fields and Show buttons at `--opacity-disabled` with the native `disabled`; values stay visible.

**/join, after a failure (429, 500, network), form and signed-in button**
- Banner above the button as today; focus ring on the button or the field that submitted. Signed-in: `<Form>` wrapper, no visible change.

**/teacher/students, join-link panel, retry pending**
- Same `Panel`; danger alert, then secondary "Try again" with dimmed label and edge. No "Loading…", no reserve.

**Issued-link box (/admin, /teacher/students, join panel), failed Copy**
- Same neutral banner, shorter text (one line shorter at 360 px).

**Issued-link box moved to its row with a pending Copy**
- The result banner appears in the moved box once the write settles (D10); nothing new in look. After a failed write the link is selected only when focus is inside the box.

### Live-check items

| Route, account, locale | State | Why not a shot |
|---|---|---|
| `/join`, visitor, en, Chrome, Firefox, Safari | paste a second link with half-filled form; Back/Forward | behaviour, real address bar |
| `/join`, visitor, ru, 360 px | EMAIL_TAKEN, then type | phone width |
| `/join`, visitor, en, Safari and phone | 429 after a tap, and after Enter; focus and keyboard | WebKit focus |
| `/join`, student without a teacher, en | failed "Join": alert spacing and focus | no look change |
| `/teacher/students`, teacher, ru, 360 px, Safari | panel "Try again" pending and failed again | phone, locale, reader |
| `/admin`, admin, ru, 360 px | failed Copy text | locale and phone |

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

**Focus** (`design-code.md#Accessibility`)
- "When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading unless a rule names another target"
- "After a form request ends, in every form, focus returns to the control that had it when the request started (the field that submitted by Enter, or the submit button), else to the submit button, because Safari, Firefox on macOS and touch do not focus a clicked button; [...] a field error keeps the focus on that field (web-client R17), and where a spec names another target for a failure, that target wins (... the email field on a taken email at join ...); nothing is restored to a control that has left the page, and nothing is restored when the person moved focus to another control during the request."

**States** (`design-code.md#States`)
- "Loading (a request in flight): the button is disabled, its label becomes the progressive form [...], `aria-busy="true"`, and its width does not change"
- "the focus-keeping pending retry (\"Try again\" while its retry runs): `aria-disabled=\"true\"` and no native `disabled`, so focus stays on it; its label and edge are dimmed with `--opacity-disabled` [...], `cursor: not-allowed`, no hover or press fill, presses ignored, no `aria-busy`."
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border [...]; `aria-invalid=\"true\"` and `aria-describedby`. A form-level error is a banner."
- "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`"

**Spacing and shape** (`design-code.md#Space and shape`)
- "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute (the focus-keeping pending retry in States is the one exception)."
- "Buttons never touch fields, cards or each other"

**Components** (`design-code.md#Components/Banner`, `#Components/Data table`, `#Components/Login and set-password`)
- "Error banners are `role=\"alert\"`; success and neutral banners are `role=\"status\"`."
- "Its states with no link in it (loading, load error, no link) use `Panel` in `src/ui`"
- "set-password and the join page (`/join`) use the same band and form layout."

**Copy** (`design-code.md#Copy and languages`, `project-rules.md#Resolved conflicts`, `frontend-design-copy.md#Writing in the interface`)
- "action buttons are verbs in the infinitive [...]; messages are in the imperative"; "Always write ё"; "No «пожалуйста»".
- C10: "A message says what happened and how to fix it."
- "Say what went wrong and how to fix it (C10). Errors don't apologise and are never vague about what happened."

**Checks** (`checklist.md#Rules`, `accessibility.md#Understandable`)
- "Submit button stays enabled until request starts"
- "Show each error under its field, set `aria-invalid=\"true\"` on the field and link the message with `aria-describedby`"
- "work kept when something fails (no wiped form)" (`critique-rubric.md#Nielsen's 10 heuristics`)

### Shot list

Desktop 1280x800, crops only: no screen changes its layout, so no full screens.

| Shot | Before | Reason |
|---|---|---|
| `/join` form while sending (form crop) | yes | fields now disabled |
| Join-link panel, retry pending (crop) | yes ("Loading…") | new state look |
| Issued link on `/admin` after failed Copy, en (crop) | yes | text changes |
