# Proposal

## Why

The admin teachers page trusts the backend's answers (issue #571). A malformed teacher item renders as "undefined", or a `null` item breaks parsing. A 2xx answer to "Create teacher" without an id or a link is shown as "Something went wrong" with the dialog still open, although the teacher exists, so a retry gets `EMAIL_TAKEN`.

## Clarifications

All answers below are decided by the main agent on the engineer's delegation (unattended run); each is easy to undo.

1. Which list items are valid? Only an item with `id` (a non-empty string or a number), `name`, `email`, `timeZone` strings, `active` and `hasPassword` booleans; otherwise the whole answer is malformed: the existing load-error state with "Try again" (R1). `role` stays lenient, no screen renders it. A malformed answer to the pin lookup is a failed lookup (R2, no pin, no error); to the teacher page's lookup, the fallback title (R7-S10, unchanged). Decided by the main agent on the engineer's delegation.
2. Should a missing `hasPassword` still read as true? No, dropped: the backend always sends it (#70 closed, accounts spec). Decided by the main agent on the engineer's delegation.
3. Is a 2xx answer to create ever a failed create? Never. With a link and no usable id: the dialog closes, the link is above the list (the place R3 already has), no lookup, no pin, no message. Decided by the main agent on the engineer's delegation.
4. What happens with no usable link (with an id, without one, or an unreadable body)? The dialog closes, the list reloads, an id is looked up and pinned as today, and one translated danger banner (role `alert`) in the existing action-error slot names the email. Focus as after any create ("Add teacher"). No link box for the new teacher; a link already shown stays (R3). Decided by the main agent on the engineer's delegation.
5. What does the banner say (`adminTeachers.create.noLink`)? en: "No set-password link was received for {{email}}. Search for this address: if the teacher is listed, use “New invite link”." ru: «Ссылка для {{email}} не получена. Найдите этот адрес в списке: если учитель там есть, нажмите «Новое приглашение».» Decided by the main agent on the engineer's delegation.
6. How is the unmount during create proven? A plain Vitest without a scenario ID (nothing visible changes): it proves the page's `onCreated` guard (no list or lookup request after unmount). The dialog's in-flight ref is proven by R2-S5. The dialog's mounted ref has no observable effect in React 19, so no test can prove it; the PR says so. The harmless extra GET on a 401 is noted in design.md. Decided by the main agent on the engineer's delegation.
7. Is `toTeacherStudent` (the same cast) in scope? No: it belongs to R7 and the issue does not name it. Decided by the main agent on the engineer's delegation.
8. What about mail mode, which answers `{id, mailedTo}` with no link? `mailedTo` stays with #489; until then the banner shows in mail mode, which is better than today's generic error and `EMAIL_TAKEN` on retry. The alternative, no banner when `mailedTo` is a string, is rejected: the admin would then get no feedback at all until #489. Decided by the main agent on the engineer's delegation.
9. Which existing test changes? Only the R2-S18 `test.each` in `AdminTeachersPage.test.tsx`: it gets one more case, "a malformed answer". Nothing is removed or weakened; a fresh `reviewer` checked the test diff. Decided by the main agent on the engineer's delegation.

## Research

One angle, a `frontend-researcher` on the API guards, the create cases and the unmount test (agreed by the main agent on the engineer's delegation). Conclusion: guard list items like `toCourse`; never treat a 2xx create as a failure: show the link if there is one, else close the dialog and say that no link was received. `listTeachersPage` already throws for a body that is not `{items, total}`, so what is left of that item is its test. Only the page-level `onCreated` mounted guard can be proven by an unmount test.

## What Changes

- A teacher item that lacks a required field or has it with another type makes the whole answer malformed: the load-error state, never an empty list or a row with a missing value.
- A missing `hasPassword` is no longer read as true.
- A 2xx answer to create closes the dialog in every case. A link without an id is shown above the list; an answer without a link gets an error banner that names the email.
- Tests for `{items}` without `total` and `total: "5"`, and for the page unmounting during a create.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-admin-teachers`: R1 (malformed item is a load error, new R1-S13; R2-S18 covers a malformed lookup answer) and R2 (a 2xx create answer is never a failed create, new R2-S23 and R2-S24). No added requirement.

## Out of scope

- The page fixes of #562: a row action's link POST whose body fails parsing, past-the-end, `aria-busy`, a stale action error, and the copying in `onCreated`.
- Mail mode and `mailedTo` (#489).
- `toTeacherStudent` and the teacher page (R7).
- The malformed-response tests of other screens (#570).
- R3, R5 and R7 are unchanged.

## Impact

`frontend/src/api/adminTeachers.ts`, `frontend/src/pages/AdminTeachersPage.tsx`, `frontend/src/i18n/en.json` and `ru.json` (one key), Vitest tests. No backend, API, migration or dependency change. PR #851 also edits the page (other lines, and R5 only).
