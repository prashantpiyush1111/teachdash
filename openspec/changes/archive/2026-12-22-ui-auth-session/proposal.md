# Proposal: ui-auth-session (#558)

## Why

The web client has session races around sign-in, set-password, session end, role switch and
Log out: a late answer of an old session can log out or replace the next user, `/set-password`
can be submitted before the CSRF cookie exists, a hung startup request shows "Loading…" forever,
a failed Log out can show nothing, and a 403 after a role switch shows the same unhelpful message
twice. The fault behind item 3 also makes an e2e test flake.

## Clarifications

The engineer was not asked in a dialogue: the run is unattended. Decisions 1-6 come from the
engineer or from the main agent on his delegation; D1-D27 are all decided by the main agent on the
engineer's delegation.

1. Scope is the 8 checklist items of the issue and its two comments; no new requirement.
   Scenarios of existing requirements are edited or added in web-auth, web-admin-teachers and
   web-client where an item names them. If the PR grows too large, items go in the listed order
   and the rest is a second PR of #558.
2. Ignoring a 401 of an older session epoch, and per-request session-check handling, are in scope
   and are not a weakening of authentication. The set of 401-exempt paths stays exactly as today
   (#559 owns replacing the hard-coded list).
3. No parking. Open points: a researcher gives options, take the recommended or easiest to undo,
   log it. No design token, radius or shadow changed or added, no dependency; an item needing one
   is left out and logged.
4. No edits in `.agents/design/`.
5. Stay inside the issue's scope (other pipelines). The open PRs modify only `web-item-*`
   requirements: no overlap (checked 2026-12-22).
6. The second issue comment (banner tied to `location.key`) is in scope.

Decided by the main agent on the engineer's delegation:

- D1. Busy Log out: the menu closes on press as today; reopened while the request runs, the
  "Log out" item is busy (`aria-disabled` and `aria-busy`, not native disabled), with the label
  `header.loggingOut` ("Logging out…" / "Выход…") and a dimmed icon and label; presses are ignored.
  Reason: easiest to undo; keeping the menu open contradicts design-code Accessibility.
- **D2 (deviates from the issue text; engineer must look).** `CabinetPage` and `ProfilePage` have
  no Log out button any more, so item 7 is the Profile menu item only.
- D3. The banner wording is fixed in the language active at the failure.
- D4. The banner shows on the view the person is on when the failure arrives, also on lesson
  preview and student results.
- D5. The banner is dropped by a real view change (pathname), a layout switch at 64rem or a new
  Log out attempt. It is kept on a same-path replace and on query-only changes.
- D6. `/set-password` while `me` is pending: title and "Loading…"; on error or timeout: title,
  `startup.error`, primary "Try again"; an incomplete link shows its message at once.
- D7. 403 with the same role: one alert at the action, no second one from a list reload (D20 says
  which lists still reload). 403 with
  another role: no alert, the control stays busy during the check, the own cabinet opens and its
  h1 is focused.
- **D8.** The web-client R29 sentence "busy covers ... not Log out" is modified to match D1.
- D9. A 403 where the role is the same but the person differs is out of scope.
- D10. A session epoch, captured at request start, is bumped on a successful login, set-password,
  visitor join, logout (200 or 401) and a role switch found by the 403 check. A 401 of an older
  epoch does not end the session; its caller still gets its error.
- D11. The session-end handler reads a value written together with the state; the remembered path
  is the path at request start, with the latest query if the pathname is unchanged.
- D12. `/set-password` waits for the current-user check, and the startup request ignores its
  answer if the epoch moved. When it fails there is no form until "Try again" succeeds (accepted
  cost: a persistently failing `me` blocks setting a password).
- D13. The startup `me` aborts after 10 s and ends in the error state.
- **D14 (changes web-client R12; engineer must look).** No reachability request on load; the
  checks on `visibilitychange` and `online` stay. A backend that is down on the first load shows
  the startup error instead of the "unreachable" warning.
- D15. On 403 `FORBIDDEN` only (not `CSRF_INVALID` or other codes), and only for a signed-in
  client, one shared `GET /api/me`; another role: switch and open the own cabinet, focus its h1.
- D16. `updateProfile` is guarded by the epoch too.
- D17. An unsaved draft is discarded on a role switch, as on a 401 today.
- D18. One PR; five slices.
- D19. A late Log out answer (success or failure) is ignored, with no banner, only when a newer
  sign-in in this tab (login, set-password, visitor join) happened after the press. A role switch
  found by the 403 check does not make it stale: a real Log out still ends the session on screen.
- D20. The reload after a lesson, part or item move stays as web-content-structure R7 and R11 and
  web-content-items R3 say; those requirements are not modified. "Not reloaded after a 403" applies
  only where no main spec statement requires the reload. After a refused move the list reloads and
  exactly one alert shows.
- D21. After a 403 with an unchanged role focus is on the pressed control.
- D22. No `.agents/design/` edit: the busy Log out item's use of `aria-disabled` is a departure
  recorded in design.md and commented on #816.
- D23 (engineer must look, in the code phase). Existing tests not named in tasks.md changed, with no assertion
  weakened (checked by a fresh `reviewer`, no findings): in `pages.test.tsx` the "hidden tab" test
  now expects no request on load and one after `online` (R12 as modified); the e2e R43-S4 gained an
  `online` trigger; `languageSwitch.test.tsx` R20-S3 opens `/set-password` with a token and waits
  for the field; `LessonPageActions.test.tsx` gained the usual `overlayPosition` mock.
- D24. The e2e `partsPhone.spec.ts` web-content-structure/R12-S9 fails as often on `main` (13 of
  120 runs) as on this branch (12 of 120): not fixed here, noted on #817.
- D25. A Log out in flight stays busy when the person leaves the frame for `/join` or
  `/set-password` and returns. A failure that arrives after the return shows on the view that is
  open then (D4). A failure that arrives while a page outside the frame is open is not shown on
  return: the item is idle again, as D5 drops a banner on a view change. The alternative, showing
  it on return, needs a second rule for when it ends.
- D26. After a role switch in place on `/profile` the forms start again with the new user's data and
  focus goes to the h1.
- D27 (engineer must look). D25 is written into web-client R36, R36-S30 and R36-S31 after the spec
  approval, because the main spec would otherwise contradict the code.

## Research angles

- A1 (design sources): Log out busy state and failure banner, the set-password waiting, timeout
  and role-switch states. Conclusion: no new token, component or copy except one busy label;
  `CabinetPage`/`ProfilePage` have no Log out button; lesson preview and student results never
  render the failure banner.
- A2 (behaviour): `AuthProvider`, the API client, guards, set-password, reachability, the 403.
  Conclusion: items 1-6 are all still open on `main`; one epoch and start path captured in the
  client, a startup request with timeout, a form that waits, no on-load reachability check, one
  shared `me` check on 403 `FORBIDDEN`. No backend, dependency or token change.

## What Changes

- A 401, profile answer or role-check answer of a replaced session no longer changes who is logged
  in, and the remembered page is the one that sent the request.
- A Log out answer that arrives after a newer sign-in in the tab changes nothing and shows no
  banner.
- `/set-password` waits for the current-user check.
- The current-user request gives up after 10 s and ends in the startup error.
- `/login` sends no second current-user request on load.
- After 403 `FORBIDDEN` the client checks who is logged in: another role is sent to its cabinet,
  the same role sees one message.
- A Log out in progress is shown busy on the menu item and is not sent twice.
- The failed Log out banner uses the language of the failure, shows on the page the person is on,
  survives changes that keep the path, and appears on lesson preview and student results.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-auth`: R2 (timeout, 403 check), R5 (the form waits), R6 (replaced sessions, sending page).
- `web-client`: R12 (no check on load), R29 (the Log out item's busy state), R36 (busy item,
  banner). R36's description is shortened below 500 characters by moving detail into its
  scenarios, with no behaviour change.
- `web-admin-teachers`: R5 (new scenarios for the refused link request). The "Add teacher" case is
  web-auth/R2-S12.

## Impact

- `frontend/src`: `api/client.ts`, `auth/AuthProvider.tsx`, `api/useReachability.ts`,
  `pages/SetPasswordPage.tsx`, `pages/JoinPage.tsx`, `ui/AppFrame.tsx`, `ui/Rail.tsx`,
  `ui/Menu.tsx`, `AdminTeachersPage` and `StudentsPage`, lesson preview and student results, `en.json`,
  `ru.json`; tests in Vitest and Playwright.
- No backend, API, database, dependency or token change.

## Out of scope

- The list of 401-exempt paths (#559).
- A 403 where the role is unchanged but the person differs (D9).
- Keeping an unsaved draft across a role switch (D17).
- The focus behaviour of the guards' own "Try again".
