# ui-forms-i18n-cleanup (#559)

## Why

Three forms (login, set password, join) still show the browser's untranslated bubble for an empty
field, the other forms show translated messages, and the generic field errors keep "Please" against
the neutral tone of #102. Native languages are listed in code order, not in the order of the names
shown. A few frontend code paths are duplicated or rest on a hard-coded path list.

## Clarifications

No engineer was available: the run is unattended. Each entry says who decided it.

### Decisions of the brief

"Delegation" means "decided by the main agent on the engineer's delegation".

1. (delegation) Scope is the 7 items of #559 and its issue comment; no new requirement. Scenarios of
   existing requirements are edited in `web-admin-teachers` (R2-S10 is the reference) and `web-auth`
   where an item names them. If the PR grows too large, items go in the listed order and the rest is
   a second PR of #559.
2. (delegation) The generic `fieldErrors` messages lose "Please" in `en` and get the neutral tone in
   `ru` too, as #102 decided (the neutral tone is the engineer's written decision of #102).
3. (Engineer 2026-12-22) The per-request session-check option is issue scope and not a weakening of
   authentication, provided the set of exempt requests stays exactly as today. If a refactor would
   change that set, that part is left out and logged.
4. (delegation) PR #851 (#558) is merged; research starts from main. Items already done there are
   said so here, not redone. Research found that none of the 7 items was done there; only the login
   429 text of item 3 already works.
5. (Engineer 2026-12-22) No parking. Open points: a researcher gives options, take the recommended or
   easiest to undo, log it. No design token, radius or shadow is changed or added and no dependency
   is added; an item needing one is left out and logged.
6. (Engineer 2026-12-22) `.agents/design/` is edited only where an issue asks; #559 does not.
7. (delegation) Stay inside scope (other pipelines run).
8. (delegation) Requirements modified by open PRs are not modified here: #863 `web-client` R2, R15,
   R43; #868 `web-teacher-students` R1, R2, R3 and R5 (added); #874 `web-course-students` R1, R2;
   #871 `web-course-students` R6; #873 `web-item-test` R5; #877 `web-content-items` R4, R5. New `ru`
   strings use U+00A0 after a one-letter word (the test of #863).

### Open PRs, checked again 2026-12-23

#877, #874, #873, #871 and #863 are as in decision 8. #868 also modifies `web-teacher-students`
R1-R3 (the brief had named only R5). #871 also modifies `web-item-free-text` R1, R3, R4 (and R5,
R6). #872 is tooling (no specs). #860 modifies `web-item-numeric` R1, R3, R4 (and R5, R6). #863
also edits `AddStudentDialog`, `AdminTeachersPage`, `JoinPage`, `ProfileForm`, `StudentsPage` and
`TimeZoneSelect`: text conflicts are possible there.

### Decisions after research

All decided by the main agent on the engineer's delegation (the recommended options taken).

- D1. A small `frontend/src/userRules.ts` (beside `passwordRules.ts`) holds one shared empty-field
  check (text trimmed; password and select exact) and the user field names. No client copy of max
  200 / 320, email format or the time zone list: the backend sends these codes and `web-client` R17
  already shows them under the field (shared by #101/#151, which the issue says to skip); the time
  zone is a select of known ids. A client regex would drift from the backend's.
- D2. `ui/Form.tsx` always sets `noValidate`; the prop and the call-site attributes go away. Login,
  set password and join (visitor) get the shared check; Add student uses it too. Native `required`
  stays on the inputs, the language select keeps `aria-required`.
- D3. Every empty field is marked at once, focus goes to the topmost, no request, no summary banner,
  the submit button stays enabled. The empty check runs before the password length and match rules.
- D4. Email format with native validation off is the backend's answer only. Login with a malformed
  email gets the normal failed-login answer; join gets `INVALID_FORMAT` under Email.
- D5. Add student: empty name, email and language are all marked at once with no request. No spec
  text (`web-teacher-students` R2 is held by #868); unit tests hold it. **Engineer must look.**
- D6. Native-language options are sorted inside `ui/LanguageSelect.tsx` by the shown name with
  `localeCompare` in the UI language, at every render; empty options stay first; the choice
  survives. The course selects sort too, with no visible change today. `web-teacher-students` R2-S2
  lists the names as a set and stays true.
- D7. `en` `REQUIRED` "Fill this in.", `INVALID_FORMAT` and `INVALID_TYPE` "This value is not valid.
  Check it."; `ru` is already neutral and unchanged. `languages.required` becomes "Choose a native
  language." (it stands beside "Fill this in." on four forms; no spec quotes it).
- D8. Specs that quote the old `en` text or native validation are updated: `web-profile` R6 (R6-S4
  is replaced), `web-content-items` R7, R8, R10, `web-item-dropdown` R2, `web-item-matching` R2,
  `web-item-numeric` R2, `web-item-test` R2, `web-student-content` R4 (text only). No open PR
  modifies these. This is wider than decision 1. **Engineer must look.**
- D9. No `maxLength` on name or email (it would cut a paste silently).
- D10. Login 429 already works (`en` and `ru` keys exist, text without a wait time). Nothing in the
  product changes; one new scenario in `web-auth` R1 and its test in `App.test.tsx`.
- D11. `sessionCheck?: boolean` in the options of `apiRequest`, default true, governs the 401 branch
  only. The six call sites exempt today pass `false`; no other caller does. The set of exempt
  requests stays exactly as today (table in `design.md`). The path lists go away.
- D12. Left out: the separate 403 condition (`GET me`) stays as it is; putting it under the option
  would take login, Log out and set password out of the 403 check, a change of the set. **Engineer
  must look** (access).
- D13. Item 4 tests: a caller test (the seven flows answer 401, the session-end handler is never
  called) and a source-count test (the number of `sessionCheck: false` per file). The path tests of
  `client.test.ts` are reworded to the option; not a weakening because the two new tests hold the
  path guarantee. A fresh reviewer checks that test diff in the code phase.
- D14. `AuthGate({ layout, children: (state) => ... })` renders Loading or StartupError, else the
  children with the narrowed state. Used inside all four guards (`RequireUser` too); the guards stay
  exported, `sawAnonymous` stays in `AnonymousOnly`, no behaviour change. `SetPasswordPage`,
  `JoinPage` and `NotFoundPage` differ and stay.
- D15. `errorMessage(failure, t)` in `api/client.ts`, used in all 14 equal places (11 files).
  `LessonPage.tsx` (item limit) and `saveErrors.ts` differ and stay. The signature takes `t` (the
  issue writes one argument) so hook dependencies, and the courses reload on a language switch, stay
  as they are. **Engineer must look** (the two-argument signature).
- D16. One PR. If it must be split: items 1-3 and the comment first, then 4-7.
- D17. The heading of `web-profile` R6-S4 is renamed in the main spec and in the delta in one commit
  (only the heading line of the main spec), because its old text says the opposite of the new behaviour.

### Decisions after critique round 1

All decided by the main agent on the engineer's delegation.

- D18. On join and Add student an empty submit clears the old form banner too, as login, set
  password, Add teacher and Profile do: `useSubmit` returns a small `clearError`.
  `AssignStudentDialog` keeps its behaviour.
- D19. `web-client` R14 is modified in one sentence: a refused submit focuses the first field with a
  hint or a required message (no open PR holds R14). To stay under the validator's limit, two other
  phrases of the requirement are shortened with no change of meaning.
- D20. `web-admin-teachers` R2 is modified: the option order in R2-S9; its description is shortened
  to the validator's limit and every detail it drops is in a scenario of R2 (R2-S25 is new).
  **Engineer must look.**

### Research angles

Agreed under the delegation.

- A1, items 1, 2, 7 and the comment (every form, its rules, empty-field handling, native-language
  options, affected scenarios). Conclusion: D1-D9. Only login, set password and join still use
  native `required`; item 1 reduces to one shared empty-field check; item 7 is a sort inside
  `LanguageSelect`.
- A2, items 3-6. Conclusion: D10-D16. Items 4-6 are pure refactors, item 3 adds a scenario and a
  test, and nothing of them was done by #851.

## What Changes

- Login, set password and join (visitor) mark empty fields with translated messages instead of the
  browser bubble; every form sets `noValidate`; Add student marks all its empty fields at once.
- One shared empty-field check and one definition of the user field names.
- `en` generic field errors and `languages.required` are reworded without "Please".
- Native-language options follow the names shown in the UI language.
- A login 429 test; no product change.
- Refactors with no behaviour change: `sessionCheck` request option instead of the exempt path list,
  `AuthGate` in the route guards, `errorMessage` helper.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-auth`: R1, R5, R7 (empty submit, malformed email, 429, option order on join).
- `web-client`: R14 (a refused submit focuses the first field with a hint or a required message).
- `web-admin-teachers`: R2 (option order in R2-S9; description shortened under 500 characters with
  its detail in the scenarios, R2-S25 new, no behaviour change).
- `web-profile`: R2 (option order; description shortened under 500 characters with its detail moved
  into the scenarios, no behaviour change), R6 (login and set password follow the convention).
- `web-content-items` (R7, R8, R10), `web-item-dropdown` (R2), `web-item-matching` (R2),
  `web-item-numeric` (R2), `web-item-test` (R2), `web-student-content` (R4): quoted `en` text only.

`web-admin-teachers` R2-S10 already holds the empty-field convention and does not change. The order
in the Add student dialog comes from the same component and is held by its unit test:
`web-teacher-students` R2-S2 lists the names as a set and its requirement is held by #868.

## Impact

- `frontend/` only: `userRules.ts` (new), `ui/Form.tsx`, `ui/LanguageSelect.tsx`, `api/client.ts`,
  `api/useReachability.ts`, `auth/AuthProvider.tsx`, `auth/guards.tsx`, `pages/useSubmit.ts`, the form
  pages and dialogs,
  `i18n/en.json`, tests.
- No backend, API, database, dependency or design-token change.

## Out of scope

- Client copies of the backend's length, email-format or time-zone rules (D1); `maxLength` on name
  or email (D9).
- The 403 `GET me` condition (D12); `errorMessage` in places that differ (D15).
- A Retry-After time in the 429 message; other "Please" strings in `errors.*` and banners.
- Time zone names and the one-letter-word rule (#560, PR #863).
- `.agents/design/` edits.
