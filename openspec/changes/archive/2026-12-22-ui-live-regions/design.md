# Design

## Context

See proposal.md for the motivation. `ui/StatusMessage` renders `<p role="status|alert">` only while there is a message. `ui/LiveStatus` (always rendered, visually hidden) and `ui/Text live` (always rendered wrapper) already show the working pattern. `ui/IssuedLink.onCopy` sets the same state on a second press, so the DOM does not change. `passwordHints` is read by `PasswordForm`, `SetPasswordPage` and `JoinPage` and shown only through the field's `error` (`aria-describedby`). Line numbers below are as of main 90d13749.

## Goals / Non-Goals

**Goals:** a status region that exists before its message; a repeated copy and the password hints announced; no visual change.

**Non-Goals:** the items of proposal.md "Out of scope"; any new live-region mechanism; a change of copy, token or dependency.

No new dependency. No Flyway migration. No backend or API change.

## Decisions

### 1. Component API

The props of `StatusMessage` stay (`tone`, `id?`, `children`), with `children` optional. "Has a message" means `children` is not `undefined`, `null`, `false` or `''`.

- `success` and `neutral`: always `<div role="status">`, holding the `<p>` (classes, icon, text) only while there is a message.
- `danger`: the `<p role="alert">` mounted with its text; nothing without one.

`id` stays on the `<p>` (only the danger banner of `JoinPage` uses it for `aria-describedby`). The grid and tone classes stay on the `<p>`; the existing margin and stretch rules (`Page`, `Form`, `Panel`) now match the wrapper. A switch to `danger` unmounts the region and inserts the alert, which is announced; a next action clears the message first, so the region is back and empty before the success text.

The region is there before the message. It is empty before the first message of an action, except that a progress status ("opening", "closing", Lesson access) is written over the earlier text and replaced by its result in the same element. The Courses rename press therefore calls `setStatus(undefined)`, as the create press does (web-content-structure R3-S6 stays true).

Callers that convert render the element always and pass `undefined` for "no message". The component comment says so: a later `{x ? <StatusMessage/> : null}` around a success message brings the defect back silently.

Alternatives: an outer `aria-live` element around an inner `role="status"` paragraph (nested live regions, the role again mounts with its text); a hidden mirror region beside the banner (two status roles, double speech). Both rejected.

### 2. The empty region takes no space

Two CSS rules, no new token.

- `styles/base.css`: `[role='status']:empty { position: absolute; }`. Reason: an absolute child takes no flex gap and its margin moves nothing, while it stays in the accessibility tree. `display: none` would remove it from the tree, so the region would again appear together with its text. The rule also covers the empty `Text live` wrapper and leaves `LiveStatus` as it is (already absolute).
- `ui/Page.module.css`: `.content:not(:has(> :not([role='status']:empty))) { margin-block-end: 0; }`. Reason: with a region inside, `.content` no longer matches `:empty`, so without this rule Courses, Course and Lesson access gain 20 px under the header.

The banner's `<p>` keeps `margin: 0` from `StatusMessage.module.css`, so the wrapper adds no margin of its own. `cssRules.test.ts` (R43-S6) stays green.

### 3. Callers

| file:line | change, or why it is left |
|---|---|
| `ui/IssuedLink.tsx:131,134` | one region for "Copied" and copy-by-hand (tone `success` or `neutral`, message only when copied or manual) |
| `pages/ProfileForm.tsx:164` | convert |
| `pages/PasswordForm.tsx:170` | convert |
| `pages/JoinLinkPanel.tsx:189` | rendered always and in place, so "replaced" has a persistent region; "created" and "off" swap the box, their region mounts with the text, focus moves to the field or "Create link" (D-D) |
| `pages/CoursesPage.tsx:136` | convert; the rename press (line ~197) clears the status, as the create press does |
| `pages/CoursePage.tsx:565-575` | convert (lesson statuses; `danger` for gone and error) |
| `pages/CoursePage.tsx:715-723` | convert (students statuses; `danger` for "not assigned") |
| `pages/LessonPage.tsx:2600-2610` | convert (part statuses); the region is remounted after the phone editor view, where a waiting message comes with its block |
| `pages/StudentLessonsPage.tsx:352` | convert |
| `pages/AssignStudentDialog.tsx:218,229` | one region, rendered in the form from the loading phase on, for "no students" and "all assigned"; the "Students" link stays outside it |
| `ui/AnswerFrame.tsx:322` | left: inside the new result block, it comes with that block |
| `pages/LoginPage.tsx:98` | left: it comes with the page |
| `pages/CabinetPage.tsx:107` | left: a new page after joining, focus on the title |
| `pages/LessonPreviewPage.tsx:157` | left: it comes with the page |
| `pages/JoinPage.tsx:158,167` | left: a body swap with the h1 focused (#563's area) |

The left callers need no edit: the component wraps them and they behave as before. Danger-only callers need no edit.

### 4. Repeated Copy

In `IssuedLink.onCopy`:

1. Count the press. A press is a *repeat* when a copy status is shown, or an earlier repeat press is still waiting.
2. For a repeat, set `idle` at once.
3. Call `writeText` at once (keeps the click's user activation). In the manual branch focus and select the field at once.
4. A repeat waits about 100 ms before it sets `copied` or `manual`; a first press sets it without a wait.
5. Before setting, drop the result if a newer press was counted or the press was cancelled.

A press is cancelled when the box unmounts (closed or moved), `link` changes, or `disabled` becomes true (the owner started a request): an effect cleanup on `[link, disabled]` raises the counter. `setCopy` still calls `onCopyChange`, so an owner that holds the status sees `idle` and then the new value; `JoinLinkPanel` clears its own message on it, as today.

Alternative: a new `key` on the paragraph (no blink). Rejected: no source says identical text in a new node is announced again, and sources say it is often dropped. MDN documents clear-then-set. Cost: the banner blinks for about 100 ms; the pressed button does not move, the banner is below it.

### 5. Password hints

New `ui/useHintAnnouncement.ts`, used with one `<LiveStatus message={announcement}/>` inside each of the three forms:

```ts
useHintAnnouncement(password: string, repeat: string): {
  announcement: string   // for LiveStatus
  // called with the field, showing a hint, that a submit is about to focus; returns it
  beforeFocus: (field: HTMLElement | null) => HTMLElement | null
}
```

- **State:** the announced hint keys, and in refs the hints already heard per field, the timer and the UI language last seen. The hook reads `passwordHints` only, so REQUIRED and backend errors never enter it.
- **Timer:** restarted on every change of either value, 1000 ms (effect cleanup). At the timeout only the hints that differ from the heard ones are put in the text, the new password's first, joined with a space (the strings end with a period). When no hint is new, the text is not touched.
- **Gone hint:** forgotten at once, so it is announced if it comes back; if the shown text names it, the text is emptied (silent). A change from "too short" to "too long" is a new hint.
- **Submit:** `beforeFocus(field)` stops the timer and marks all current hints heard, the repeat's too: the next submit focuses the repeat field and reads it. A caller calls it only when the field it is about to focus shows a hint: that field's description then reads the hint. It does nothing when the field is already focused. Enter inside that field moves nothing, so the timer runs on; otherwise nothing would be said. Focus going to a field without a hint (REQUIRED, the native language on join) does not cancel.
- **Language:** a change of the UI language clears the stored announcement and any pending timer, and the current hints count as heard. A switch, and a switch back, announce nothing; no timer is left to pick a language.
- **Success and unmount:** success empties the fields, the hints go and the timer is cleared; unmount clears it.

About 40 lines, and 3 lines plus imports per caller. Text is the hint alone, with the existing keys (D-E). Alternative: `aria-live` or `role="alert"` on the field message. Rejected: it speaks on each key, and twice when the field takes focus.

### 6. Seams

- **PR #851** (open) re-indents the whole `return` of `SetPasswordPage.tsx` into `body()`. Keep this change's hunk there to the hook line (after `const hints`), the submit line and one `LiveStatus` line, plus imports, so a text conflict is trivial for whoever merges second. In `JoinPage.tsx` #851 edits near line 115, this change `JoinForm`. `ProfilePage.tsx`, `AdminTeachersPage.tsx` and `StudentsPage.tsx` are not edited. No requirement that #851 modifies becomes false.
- **#562** (admin teachers page): the page is not edited; only one of its existing tests changes (table below).
- **#563** (join page, issued-link box): it plans to tie clipboard feedback to its link in the same `onCopy`. It has to keep the cancellation of decision 4, so a replaced link never gets a late "Copied". A persistent region for "created" and "off" is noted there.
- **#567** (banner width and heights): for success and neutral banners the outer element is now the wrapper and the painted box the `<p>` inside; width rules belong on the wrapper.

## Testing

One test per new scenario, with `[web-client/R<n>-S<m>]` at the start of its title.

| scenario | proven by |
|---|---|
| R31-S7 | Vitest, beside each caller's page test: take the empty status element before the action, then check `toBe` the element that holds the message; in `pages/CoursesPage.test.tsx` also the second rename with the same title |
| R31-S8 | Vitest with fake timers in `ui/IssuedLink.test.tsx`: empty at once, filled at 100 ms, both branches; focus without a wait; close (unmount), link rerender, `disabled` and a second press within the wait |
| R31-S9 | Vitest in `styles/cssRules.test.ts` (both rules, no `display: none`) and Playwright geometry on every screen of the scenario, Lesson parts and Lesson access too: the count of empty status elements is above 0, the boxes of the screen's elements are equal before and after removing them, and their computed `display` and `visibility` |
| R31-S10 | Vitest in `pages/ProfilePage.test.tsx` (both forms, held response) and `pages/StudentLessonsPage.test.tsx` |
| R31-S11 | Vitest in `pages/StudentsJoinLink.test.tsx` |
| R14-S13 to S17 | Vitest with fake timers on the three forms, in `pages/PasswordHints.test.tsx`; "text changes no further" by the region's text over time or a `MutationObserver`; the hook alone may add cases in `ui/useHintAnnouncement.test.tsx`, among them the language switch there and back |

R31-S3 keeps its tests; "no status message" becomes an assertion on non-empty status texts. Speech itself cannot be tested; it is a live check.

### Existing tests to change

A prototype with the wrapper, the converted rows except the two assign dialog ones, and the hint region fails 46 of 3557 Vitest tests, all from the added status elements. Line = the first failing assertion of a test; later ones in the same test may need the change too. Paths under `frontend/src`.

| file | tests | lines |
|---|---|---|
| `pages/CoursePage.test.tsx` | 15 | 418, 438, 614, 741, 850, 879, 930, 1079, 1166, 1226, 1366, 1429, 1724, 1821, 2021 |
| `pages/CourseStudents.test.tsx` | 9 | 281, 405, 463, 550, 629, 658, 872, 991, 1299 |
| `pages/LessonPageActions.test.tsx` | 5 | 410, 767 (3 tests, one helper), 1623 |
| `pages/ProfilePage.test.tsx` | 4 | 1130, 1313, 1345, 1374 |
| `pages/PartDialogs.test.tsx` | 3 | 1197, 1256, 2339 |
| `pages/StudentsJoinLink.test.tsx` | 2 | 259, 398 |
| `ui/IssuedLink.test.tsx` | 2 | 44, 55 |
| `pages/AdminTeachersPage.test.tsx` | 1 | 2543 |
| `pages/CoursesPage.test.tsx` | 1 | 849 |
| `pages/LessonPage.test.tsx` | 1 | 914 |
| `pages/SetPasswordPage.test.tsx` (the hint region) | 1 | 264 |
| `pages/StudentLessonsPage.test.tsx` | 1 | 342 |
| `pages/StudentsPage.test.tsx` | 1 | 420 |

The assign dialog conversion adds `pages/CourseStudents.test.tsx:1040,1076`. Not failing: `App.test.tsx` (R29-S7), `cssRules.test.ts`, `StatusMessage.test.tsx`.

Replacements of equal strength, with a helper `statusTexts(scope)` = the non-empty texts of `queryAllByRole('status')`:

- `queryByRole('status')` is null → `statusTexts()` equals `[]`.
- `getByRole('status').textContent` is `x` → `statusTexts()` equals `[x]`; `toContain(x)` → equals `[expect.stringContaining(x)]`.
- `findByRole('status')` (the empty region resolves at once) → `findByText(x)`, then `.closest('[role="status"]')`.
- `querySelector('[role="status"], [role="alert"]')` → `'[role="status"]:not(:empty), [role="alert"]'`.
- `IssuedLink.test`: the tone class is read on the `<p>`; `copy.parentElement.nextElementSibling` is still the region.

Playwright, predicted by reading, not run:

- `fieldErrors.spec.ts:82,110` (count 0 in profile and admin forms) → count the non-empty status or alert (`:not(:empty)`).
- `studentsJoinLink.spec.ts:126,183` (panel status beside the empty copy region, strict mode) → filter by text.
- `lessonMarks.spec.ts:549,588` (`pageAnnounced`: main `getByRole('status')` with `toHaveText` finds the hidden `LiveStatus` and the empty parts region, a strict-mode failure; callers at 766-890) → the non-empty status; `:589` in the same helper (count 1) and `:1159` (`.first()` can pick an empty region) → non-empty status.
- `fieldStates.spec.ts:109` (`expectHintLooksLikeError`, callers at 125-150: `getByText(hint, {exact: true})` also finds the hint region after 1 s) → locate the message by the field's description.
- `fieldStates.spec.ts:68,189`, `russianFit.spec.ts:80`, `publicFrame.spec.ts:303` (`getByText` of a hint also finds the hidden region after 1 s) → locate by the field's description.

The same equal-strength rule holds for Playwright. A fresh `reviewer` checks the diff of all changed existing tests (D-J).

## Risks / Trade-offs

- [A create, rename or delete message is set in the commit that closes a modal dialog; the region was inert until then] → VoiceOver live check; if it stays silent, a follow-up sets the status a tick after the close.
- [A focus move at the same moment can cut or delay a polite message] → live check.
- [Lesson access can go from an error straight to the "opening" or "closing" text, which then mounts with its region] → accepted (R31-S10); the success that follows is announced.
- [The `.content` rule uses `:has`] → supported by the three Playwright projects' browsers; R31-S9 checks the result.
- [A second copy within 100 ms of closing] → cancelled by decision 4.

Rollback: revert the frontend commits; nothing is stored.

## UI design

### Screens touched

No screen changes its look. Courses, a Course (lessons and students), Lesson parts, a student's Lesson access, the assign student dialog, Profile (details and password forms), Set password, Join, and the issued-link box (students, join-link panel, admin).

### Layout (desktop and 360 px)

Unchanged at both widths. Banners keep their place, width and spacing; empty regions take no space; the hint region is visually hidden. No ASCII sketch: no layout change.

### States per screen

| screen | empty | error | loading | disabled | success |
|---|---|---|---|---|---|
| Courses, Course, Lesson parts, Lesson access | list's empty text unchanged; status region empty | alert banner as today | unchanged; no region before the page has loaded | unchanged | banner inside the region that was there |
| Assign student dialog | the two notes, inside the region | unchanged | "Loading…", region already there, empty | unchanged | unchanged (the dialog closes, the page's region says it) |
| Profile forms | region empty | alert banner replaces the region | unchanged; region empty while the request runs | unchanged | success banner in the region |
| Set password, Join | hint region empty | field hints and alerts as today | unchanged | unchanged | page changes; join body swap as today |
| Issued-link box | region empty | unchanged | unchanged | Copy disabled while the owner's request runs | "Copied" or copy-by-hand; a repeat blinks once |

### Copy

No new or changed i18n key. The hint region uses `password.tooShort`, `password.tooLong` and `password.mismatch` as they are.

### A11y

- Focus order, keyboard use and the existing focus moves are unchanged; the manual copy branch still focuses and selects the field at once.
- `role="status"` elements exist before their success or neutral messages; errors keep `role="alert"` mounted with the text.
- One visually hidden `role="status"` region per password form announces the hints; the fields keep `aria-invalid` and `aria-describedby`, with no alert role on field messages.

### Components and tokens

Reused: `StatusMessage` (changed inside), `LiveStatus`, `IssuedLink`, `PageContent`. New: the hook `useHintAnnouncement`, no new component. No new token.

### Visual plan

- Converted screens, message shown: the same banner (icon and text, tone pair, `--radius`, `--space-group`) at the same place with the same spacing, secondary to the page title and primary action.
- Converted screens, no message: nothing visible and no space. `[role='status']:empty` is absolute; a `PageContent` with only empty regions has no bottom margin.
- Courses, Course, Lesson access (1280 and 360): the table starts where it starts today under the header.
- Profile, set password, join: field hints unchanged (danger border, icon, text); the announcement region is visually hidden.
- Issued-link box: box height unchanged when idle; a second Copy blinks the banner once, and what follows the box moves once and back.
- Loading, disabled and error states: unchanged.

### Live-check items

Each needs a person with VoiceOver (Safari, macOS); a second pass with NVDA if someone has Windows.

- `/teacher`, teacher, en: create and rename a course; the success text is spoken after the dialog closes (speech is not testable; inert-dialog risk).
- `/teacher/courses/:id`, teacher, en: move and delete a lesson, assign a student (focus moves at the same time).
- `/teacher/students`, teacher, en: press Copy twice, spoken both times; with clipboard access blocked, "copy by hand" is spoken.
- `/teacher/students`, teacher, en: create and turn off the join link (box swap, D-D).
- `/profile`, teacher, ru: save the profile and change the password; type a short password and a different repeat, pause: each hint spoken once, in Russian.
- `/set-password#token=...`, signed out, en: the same hints; Enter at once in the repeat field: spoken once; switch language: nothing spoken.
- `/join#...`, signed out, en: the hints once.
- `/teacher` and `/profile` at 360 CSS px: no empty gap (phone width is not shot).
- `/teacher/courses/:courseId/students/:studentId`, teacher, en: open and close a lesson; "opening" or "closing" and then the result are spoken from the one region.
- `/teacher/courses/:courseId/lessons/:lessonId`, teacher, en: create or move a part; the status is spoken.
- `/teacher/courses/:id`, teacher with no students (or all assigned), en: open the assign student dialog; the note that follows "Loading…" is spoken.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- "Error banners are `role="alert"`; success and neutral banners are `role="status"`." (`design-code.md#Components/Banner`)
- "A block with the tone's fill and text, padding `--space-group`, `--radius`, icon at `--icon-size` and text side by side, no shadow." (`design-code.md#Components/Banner`)
- "A visually hidden always-rendered `role="status"` region (`LiveStatus`) announces the result after a search or page response." (`design-code.md#Components/Data table`)
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon ... and the message below it ...; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." (`design-code.md#States`)
- "Focus moves to the field as the specs say (C12), and the field reads its description; a `role="alert"` on the message as well would announce it twice." (`accessibility-wcag22.md#Error states`)
- "Async updates (toasts, validation) need `aria-live="polite"`" (`checklist.md#Accessibility`)
- "Use live regions to announce dynamic content changes without moving focus." (`accessibility.md#Robust`)
- "Clear the container before writing to ensure the same message triggers a new announcement." (`accessibility-patterns.md#Live regions and notifications`)
- "Do empty, loading and error states keep the layout steady, with no jumps?" (`visual-criteria.md#6. Density`)
- "Parents lay children out with `gap`; components do not carry outer margins." (`design-code.md#Space and shape`)
- "All colours, fonts, sizes, spacing, radii and shadows are tokens ... custom properties are defined only in `tokens.css`" (`project-rules.md#Base rules`)
- "Reduced motion keeps state changes visible as an instant change" (`design-code.md#Space and shape`)
- "UI copy is neutral, sentence case, second person, no apologies" (`design-code.md#Copy and languages`)
- "After a form request ends, ... focus returns to the control that had it when the request started" (`design-code.md#Accessibility`)

### Shot list (desktop 1280x800)

1. Full: `/teacher` with a course, no status; with a "before" shot. Reason: proves no gap under the header; the look must not change, so comparison is the only proof.
2. Full: `/teacher/courses/:id` with lessons and students, no status; with a "before" shot. Reason: two empty regions on one screen must take no space.
3. Full: `/profile` after "Save". Reason: the success banner now sits inside a wrapper; its place, width and spacing must be as before.
4. Crop: the issued-link box on `/teacher/students` after Copy. Reason: the box's child rules now match the wrapper.
5. Crop: the password form on `/profile` with both hints. Reason: the new hint region must stay hidden and move nothing in the form.
6. Crop: the part status after a create on `/teacher/courses/:courseId/lessons/:lessonId`. Reason: the converted banner inside `BuilderBody`, a flex column with a gap.
7. Crop: the assign student dialog's "no students" or "all assigned" note, opened on `/teacher/courses/:id`. Reason: the converted banner inside a dialog's form.
8. Crop: the issued-link box on `/teacher/students` after Copy with clipboard access refused. Reason: the copy-by-hand state (neutral tone, wrapped text, focused field) of the same region.
