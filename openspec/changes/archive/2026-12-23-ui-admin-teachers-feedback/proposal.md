# Proposal: ui-admin-teachers-feedback (#562)

## Clarifications

The run was unattended. The decisions below are recorded as given.

1. **Past the end.** An answer with no items while `total` says the asked page exists (`total > (page - 1) * 20`, page 1 included) is a malformed answer: load-error state with "Try again". Rows of the same view stay, a view change removes them (as for every failed load). No URL replace, no request without a press. A really past-the-end page still redirects as today. New R6-S31. (Decided by the main agent on the engineer's delegation.)
2. **Busy only for a new view.** The list area has `aria-busy="true"` only while a view (q, page) other than the shown one loads. Not for a reload after a row action, after a create or Try again. R6 statement changes; new R6-S32; R6-S10 and R6-S15 stay as they are (both are view changes) and their tests are not changed. (Decided by the main agent on the engineer's delegation.)
3. **Empty list and failed refresh.** While the load error is shown, neither "No teachers yet" nor "No teachers match ..." with "Clear search" is shown. If the last successful answer had `total` 0, the error reads `adminTeachers.refreshFailed`: EN "The list of teachers could not be refreshed.", RU «Не удалось обновить список учителей.» (the generic text next to a fresh link reads as a failed create). Link box and "Try again" stay. The heading count stays the last successful `total` (R1), so "0" also stays: this departs from the comment's "stale count" on purpose, because R1, R1-S8 and web-teacher-students R1-S5 define the count so. The page's own pin stays (issue decision). New R1-S14. (Decided by the main agent on the engineer's delegation.)
4. **web-client R29-S4** and the R29 statement: "Confirm" -> the dialog's "Deactivate", "Cancel" -> "Keep active". #889 rewrote R29 but not these words. Busy assertions unchanged. (Decided by the main agent on the engineer's delegation.)
5. **Stale action error.** Two kinds of text. (a) A failure message of a row action is cleared when a row action starts (today), a create succeeds, a link box is closed, "Try again" is pressed, or a new view loads (search, page, Back, Forward). (b) A message that tells the admin what to do next, the "no link received" text of R2-S24 and the new "link could not be shown" text, is cleared only when a row action starts or a create succeeds: "Search for this address" must survive the search it asks for, and closing another teacher's link box must not remove it. The reload that follows the failed action itself never clears its error; so nothing is cleared inside `load()`. New R4-S10. (Decided by the main agent on the engineer's delegation.)
6. **Link box after deactivation.** A successful deactivation removes that teacher's issued-link box (the backend voids the links), wherever it stands (row or above the list) and also for a new, pinned teacher. A failed deactivation keeps it; another teacher's box stays. Focus rules do not change (R32-S4, R2-S22). R3 statement; new R3-S15; R2-S22's "her issued link, if shown, is above the list" becomes "her issued link is no longer shown", and its existing test changes with it (stricter, not weaker). A link created without a usable id (R2-S23) matches no teacher and stays until Close or a new link. (Decided by the main agent on the engineer's delegation.)
7. **2xx but no readable link**, for "New invite link", "Password reset link" and the 200 answer of Reactivate: body not JSON or not fully read, no link, link not a string, empty link. The admin sees one alert `adminTeachers.linkNotShown`: EN "{{name}}: a link was created, but it could not be shown. Earlier links no longer work. To create a new one, use “{{action}}”." RU «{{name}}: ссылка создана, но показать её не удалось. Прежние ссылки больше не работают. Чтобы создать новую, нажмите «{{action}}».» `{{action}}` is the label of that teacher's link button ("New invite link" after Reactivate and for a teacher without a password, else "Password reset link"). That teacher's older link box is removed (its link is dead); another teacher's stays. The list reloads as today. After a link button press focus is on the pressed button, unless the admin moved it. The link is a secret: the thrown error carries no body, link, token or `cause`; nothing is logged or stored. A network failure or a non-2xx answer stays the ordinary error, because nothing is known about a link. An answer with a string `mailedTo` (mail mode) keeps today's generic message: #489 owns it, and "create a new one" there would send repeated mails. Create already reports it (R2-S24): no change. New R5-S8. (Decided by the main agent on the engineer's delegation.)
8. **Duplicated state, no behaviour change.** `busyIds` is now `busyActions` beside `busyRef`. The ref is needed: it stops the second press before the next render (R4-S2, R5-S4). Both are written through one helper. `onCreated`'s field-by-field copy is left out: it now adds `id ?? ''` and the issuer and must reset the copy state, so `setShownLink(created)` would change behaviour. (Decided by the main agent on the engineer's delegation.)
9. **Comment (students, courses).** Taken here: one condition each in `StudentsPage.tsx` and `CoursesPage.tsx` (no empty text while the load error is shown). New web-teacher-students R1-S10 and web-content-structure R1-S8. No new text; the students count stays (see 3). Open PR #921 changes other lines of `CoursesPage.tsx` and ADDS R22-R25, so no requirement is shared; the new courses test does not stand at the end of `CoursesPage.test.tsx`. (Decided by the main agent on the engineer's delegation.)
10. **Own reload past the end.** The past-the-end URL replace that belongs to a failed action's own reload keeps the error (R4-S10). (Decided by the main agent on the engineer's delegation.)
11. **Language switch.** A UI language switch does not clear the action error. (Decided by the main agent on the engineer's delegation.)
12. **Frame test fixture.** The list stub of the `[web-client/R36-S32]` test (`frame.test.tsx`), `{items: [], total: 60}`, is malformed under R6-S31. It gets one well-formed teacher, `total` 60 kept; the assertions are unchanged. (Decided by the change orchestrator on the engineer's delegation.)
13. **Focus back to a link button on Safari.** The effect that returns focus to the pressed link button also accepts focus on `<main>` (the shared `focusUnmoved` rule), because Safari leaves a tap's focus there; found by the R5-S8 Playwright test on `phone-safari`. A control the admin moved to still keeps focus. It also makes R5-S7 hold on Safari. (Decided by the change orchestrator on the engineer's delegation.)

Also given with the decisions: left as is are the empty list that still reads "No teachers yet" while the reload after a create is pending, and the focus after "Reactivate" replaces its button (not in the issue). Open PRs share no modified requirement (design.md "Open PRs").

### Research

One angle, run under the same delegation: `frontend-researcher-1` (the eight items of #562 and the comment on the students and courses pages, at main ac30b8c3). Conclusion: none of the items was fixed before; item 8 changed form (`busyIds` is now `busyActions`); one frontend-only PR with no new requirement. Where its report differs from a decision above (decision 5, two kinds of message; decision 7, focus on the pressed button), the decision holds.

## Why

The admin's Teachers page has states that mislead: an endless "Loading..." or an empty list that is not empty, a stale error, a dead link left on screen after deactivation, and a generic error after a link was in fact created (#562).

## What Changes

- A list answer with no rows for a page that `total` says exists is a load error.
- `aria-busy` on the list only while a new search or page loads.
- No empty text while the load error is shown; an empty list that fails to refresh says so (also on the students and courses pages, without the new text).
- A stale row action error is cleared; the two instruction messages stay until a row action or a create.
- A successful deactivation removes that teacher's link box.
- A 2xx link answer with no readable link says that a link was created and how to get a new one.
- The busy spec words of web-client R29 name the dialog's real buttons.
- A small refactor of the busy-row state, with no behaviour change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-admin-teachers`: R1 (new S14), R2 (S22), R3 (statement, S9, new S15), R4 (statement, new S10), R5 (statement, new S8), R6 (statement, new S31, S32).
- `web-client`: R29 (statement and S4 words).
- `web-teacher-students`: R1 (new S10).
- `web-content-structure`: R1 (new S8).

## Out of scope

- Mail mode's `{mailedTo}` answers to the link actions (#489).
- Rewriting `onCreated` to use the link helper (decision 8).
- Focus after "Reactivate" replaces its button: follow-up issue #926.
- The count of the last successful answer (R1) and the page's own pin.
- The students page's link actions and the teacher page `/admin/teachers/<id>`.
- Backend, API, access rules, auth, tokens, design files and dependencies.

## Impact

`frontend/src`: `pages/AdminTeachersPage.tsx`, `api/adminTeachers.ts`, `pages/StudentsPage.tsx`, `pages/CoursesPage.tsx`, `i18n/en.json` and `ru.json` (two new keys), their tests, and one Playwright test in `frontend/e2e/adminTeachers.spec.ts`.
