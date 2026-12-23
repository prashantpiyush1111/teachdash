# Proposal

## Clarifications

Unattended run. Source: `.agents/reports/ui-focus-after-request/clarify.md`.

### Engineer's decisions (given to the main agent)

1. E1: Agents may edit `.agents/design/` where the issue asks: only the focus rule for every form in `design-code.md` ("Focus after actions").
2. E2: No design token, radius or shadow is changed or added; an item that needs one is left out and logged.
3. E3: No parking for doubts: the recommended or easiest-to-undo option, logged in Clarifications and "Decisions to check".
4. E4: Stay inside the issue's scope (`useFieldErrors`, `useSubmit.ts` and `ErrorWithRetry` are shared with other pipelines).
5. E5: Follow-up issues: fix a defect of this PR here; else comment on an open issue of the area (#817, #685, #753, #816, #829, #815); a new issue only when neither fits.
6. E6: Commit messages are one English line, with no body and no trailers.
7. E7: No delta for a requirement an open PR modifies (checked with `gh pr list` on 2026-12-23: #888 web-admin-teachers R3, web-client R36, web-teacher-students R4; #880 web-admin-teachers R7, web-client R31 R42, web-content-structure R13, web-course-students R1; #877 web-content-items R4 R5; #887 vocabulary R2 R4 R5). An item that can only be specified there is deferred and logged.

### Decisions on forms

Each was decided by the main agent on the engineer's delegation.

1. D1. Q: Where does focus go on a banner failure in "Add teacher"? A: the control that had it when the request started, else "Create teacher", not Name; the 403 case keeps the submit button. Reason: the design-code rule for focus after a form request.
2. D2. Q: The same in the course, lesson and part dialogs? A: the same rule, not Title; `TitleDialog` keeps `readOnly` (the issue does not name it); the part dialogs share `TitleDialog`, so they get it too. Reason: the same design-code rule.
3. D3. Q: Are the join form and join button included? A: no; a follow-up comment. The design-code text states the rule for every form, with "where a spec names another target for a failure, that target wins". Reason: they are not in the issue's list, and open PR #888 is about the join page.
4. D4. Q: How are the forms wired? A: `rememberFocus` and `endRequest` at the forms; `useSubmit.run` gets an optional `onEnd`, called before submitting turns false; `useRefocusAfterError` stays as the fallback; the hook's logic is unchanged except for the one addition of D19. Reason: no change for the other forms.
5. D5. Q: Focus after a successful login or set-password? A: not in this change; logged, follow-up comment. Reason: the issue does not ask for it.
6. D6. Q: The stale "#317" sentence in `accessibility-patterns.md`? A: not edited; logged, comment on #816. Reason: E1 allows only `design-code.md`.
7. D7. Q: The issue's first comment? A: (1) Save across 64rem is an item editor remount, out of scope, follow-up comment (posted on #612); (2) it follows the rule, no change. The second comment (a phone R8-S18 run) is in scope, test only. Reason: (1) is not a form to opt in (E4).
8. D8. Q: How many per-form tests? A: one e2e test per form component (login, set-password, "Add teacher", "Create course", "Rename course", `TitleDialog`), on all three projects, by click and by Enter. Reason: one per component covers the wiring.
9. D9. Q: How are the inputs locked while pending? A: native `disabled` in login, set-password and "Add teacher"; no new copy, keys or tokens. Reason: issue item 5 and `design-code.md#Space and shape`.

### Decisions on retries, rows, move and delete

Each was decided by the main agent on the engineer's delegation.

1. D10. Q: Item 4 (Reactivate focus)? A: no change; it is already on main (web-client/R32-S4 and its e2e test prove it) and is ticked on that proof. Reason: nothing is left to do.
2. D11. Q: Which callers get the pending retry (item 6)? A: the course page's lesson list, the courses page, the students page, the admin teacher list, the language selects (item 3) and the guards' startup error, with the existing pattern (`busy`, `retryRef`), fixed per caller. The join-link panel is deferred, follow-up comment. Reason: web-teacher-students R4 is owned by #888, which also edits the file.
3. D12. Q: Where does focus go after a successful retry? A: only if the person has not moved it (focus on the button, `<body>`, `<main>` or nothing): course page "Add lesson"; courses and students pages the h1; admin list the search field; languages the select that failed, or the instruction language select when two share one load. A repeated failure keeps focus on "Try again". Reason: a named target, never `<body>`, and a moved focus is respected.
4. D13. Q: The startup error? A: the banner and button stay while pending, the button becomes the secondary variant, and success focuses the h1 of the page that opens, also after a redirect from `/` or `/login`. Reason: only the secondary variant supports the pending look, and every other load error already uses it. This is a visible change.
5. D14. Q: Item 7 (desktop Safari mouse press)? A: prevent the default of `mousedown` only while the retry is pending, and also focus the button in the click handler, so Safari's first click keeps focus too; `ErrorWithRetry` only, not the editor pane's own button. Reason: it covers the first press as well.
6. D15. Q: How is item 8 proven? A: a mocked backend, tests in `e2e/lessons.spec.ts` on the existing scenarios R7-S3 and R7-S8, all three projects, `ru` at 360 and 1024; the phone R8-S18 run with a mouse click in `e2e/itemsPhone.spec.ts`. Reason: a mock can hold and fail requests.
7. D16. Q: Where are the rules specified? A: the shared form focus rule is one new scenario in a free web-client requirement, not repeated per capability; the language retry is in web-admin-teachers R2-S13, naming the other places of the shared select; scenarios that become false are edited in place (web-client R29-S7, R32-S5). Reason: fewer deltas, fewer conflicts with other pipelines.
8. D17. Q: Which requirement hosts the shared scenario? A: web-client R29, as R29-S9. Reason: R29-S7 changes anyway and R31 is owned by #880.
9. D18. Q: How does the startup retry reach the h1? A: the retry keeps the error state with a pending flag and sets a one-shot ref; the auth gate that renders a page with an h1 consumes it (a gate that only redirects does not); no change in the app frame. Reason: `/` has no frame.

### Decisions after spec critic round 1

Each was decided by the main agent on the engineer's delegation.

1. D19. Q: A focused `<dialog>` drops the focus restore? A: the restore in `useFieldErrors` treats focus on the enclosing `<dialog>` as "not moved"; D4 becomes "only this addition". Reason: a dialog frame is not a control the person chose.
2. D20. Q: Who clears the pending flag of a superseded retry? A: the answer of the newest load, always. Reason: "Try again" must never stay pending.
3. D21. Q: Which loads keep the old error until the answer? A: only a retry press; searches, page changes and other reloads clear it at once, as today. Reason: the other loads keep their behaviour.
4. D22. Q: A startup retry against web-client R31's loading text? A: web-auth R2 says that a retry keeps the error until the answer; R31 is not touched. Reason: #880 owns R31.
5. D23. Q: The startup error on `/set-password` and `/join`? A: it stays primary and keeps its own focus on the title. Reason: they are not guards, and the join files belong to #888.

### Decisions during implementation

Each was decided by the change orchestrator (unattended run).

1. D24. Q: Focusing "Try again" in every click handler (D14) moves focus off the `h1` in web-content-structure/R9-S5 ("focus stays on the `h1`"). A: the click focuses the button only when focus is nowhere or on an element that contains the button (`<body>`, `<main>`, a dialog frame), where Safari leaves it after a mouse press. Reason: it covers Safari, and the R9-S5 test stays as it is.
2. D25. Q: Existing tests that change although tasks.md does not name them? A: changed with the same or stronger assertions: web-admin-teachers/R2-S6 (focus on "Create teacher", D1), web-content-structure/R5-S6 (waits for the alert's text, because the load error now stays while the retry is pending), web-content-structure/R9-S20 (the press now leaves focus in the part, so the test moves it out before it checks the hidden head). A fresh reviewer checks the test diff.

### Research angles

1. Forms (focus restore, disabled inputs, the design-code rule): `frontend-researcher-1`. Conclusion: only the profile forms and the item editor restore focus today; the existing hook serves the other forms with wiring only, plus native `disabled` fields and a design-code sentence that lets spec-named targets win.
2. Retry, rows, move and delete: `frontend-researcher-2`. Conclusion: item 4 is done; six retry callers lose focus and need per-caller fixes with the existing pattern; the join-link panel must wait for #888; move and delete focus need browser tests only.

## Decisions to check

- D13: the startup error's button changes from primary to secondary, a visible change (engineer must look).
- D1, D2: after a failed request in "Add teacher" and in the course, lesson and part dialogs, focus moves to the submit button (or the field that submitted by Enter), no longer to Name or Title.
- D3: the design-code sentence says "every form" while the join form and button do not follow it yet.

## Why

After a request, a retry or a refused submit, keyboard focus often falls to `<body>` or to the dialog frame, so keyboard and screen reader users lose their place (issue #561).

## What Changes

- Login, set-password, "Add teacher" and the course, lesson and part dialogs return focus to a control of the form after a failed request. The fields of login, set-password and "Add teacher" are disabled while it runs.
- A pending "Try again" keeps its error, its button and focus on the courses, course, students and admin teacher pages, on the language selects and on the startup error; success moves focus to a named target. A mouse press in Safari keeps focus on the button.
- The startup error's button becomes secondary on the guarded routes.
- `design-code.md` states the focus rule after a form request for every form.
- Browser tests prove move focus, delete focus and the phone item-conflict retry. Item 4 (Reactivate focus) is already done.

## Deferred

- The join-link panel's retry (web-teacher-students R4 is owned by #888; commented on #563).
- The join form and the "Join" button (commented on #563).
- Focus after a successful login or set-password (commented on #340).
- The stale "#317" sentence in `.agents/design/accessibility-patterns.md` (commented on #816).
- The item editor's remount when a Save crosses 64rem (commented on #612).

## Out of scope

- Any backend change, new copy, key, token or dependency.
- The startup error of `/set-password` and `/join` (D23).
- `EditorPane`'s own "Try again" button and other `aria-disabled` buttons outside `ErrorWithRetry`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R29 (focus after a failed form request), R32 (the target of R32-S5).
- `web-admin-teachers`: R1 (list retry), R2 (disabled fields, focus after create failures, language retry), R6 (page retry).
- `web-content-structure`: R1, R5, R7 (load retries).
- `web-teacher-students`: R1 (list retry).
- `web-auth`: R2 (startup retry).
- `web-student-teachers`: R1 (mouse press on the pending button).

## Impact

- `frontend/` only: forms and dialogs, `useSubmit`, `useFieldErrors`, `ErrorWithRetry`, `Button`, `useLanguages`, `LanguageSelect`, `AuthProvider`, guards, four list pages, unit and e2e tests.
- `.agents/design/design-code.md`, one sentence.
