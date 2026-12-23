# Spec Delta

## MODIFIED Requirements

### Requirement: R29 Busy button

A button whose request is in flight SHALL be natively disabled, with `aria-busy="true"`,
its own busy label, no spinner and an unchanged width. This covers form submits, the
deactivate "Confirm" and the pressed row button, no other (not "Try again"); Log out has
its own state (R36-S30). A busy label ends with "…"; in Russian it is a noun. Login, set-password and "Add teacher" fields SHALL be
disabled while their request runs; after a failure focus follows R29-S9.

#### Scenario: web-client/R29-S1 A busy button is disabled, marked busy and named by its busy label
- **GIVEN** a `Button` with an idle label and a busy label, rendered idle and then busy (a unit test)
- **WHEN** it is read by role and name
- **THEN** idle, it is found by the idle label, is enabled and has no `aria-busy="true"`, and its `textContent` and accessible name are only the idle label; the busy label is reserved as hidden generated text (`aria-hidden`, `visibility: hidden`), so it is in neither
- **AND** busy, it is found by the busy label, is `disabled` and has `aria-busy="true"`, the idle label is not part of its accessible name (it is `aria-hidden`), no `svg` was added, and pressing it calls no handler

#### Scenario: web-client/R29-S2 The busy button never gets narrower
- **GIVEN** `Button.module.css`, read as text, and in `en` and in `ru` the login page on the desktop project and, on the 360-pixel phone project, a button that is not full width (profile Save, "Create teacher" or a row button), each with its request held
- **WHEN** the button is pressed
- **THEN** the button's width while the request runs equals its width before (within 0.5 CSS px), also where the busy label is longer than the idle one, and its height is the same
- **AND** the CSS puts the two labels in one grid cell both idle and busy (idle, the busy label as generated text with `visibility: hidden`; busy, the idle label with `visibility: hidden`), and the button has no `style` attribute

#### Scenario: web-client/R29-S3 Each form's submit button shows its own busy label
- **GIVEN** the login page, the set-password page, the profile form, the profile password form and the "Add teacher" dialog, each with its request held
- **WHEN** each form is submitted
- **THEN** the submit button is found by the text of its own key, `login.submitting`, `setPassword.submitting`, `profile.saving`, `profile.changingPassword` and `adminTeachers.create.submitting` in turn, and is `disabled` with `aria-busy="true"`
- **AND** when the request fails, the button is found by its idle label again and has no `aria-busy="true"`; when it succeeds the button is gone (the route changed or the dialog closed) or, for Save and Change password, idle again

#### Scenario: web-client/R29-S4 The pressed row button and Confirm show their busy labels
- **GIVEN** an admin page with an active teacher without a password, one with a password and a deactivated one, and the deactivate dialog open, each request held
- **WHEN** "New invite link", "Password reset link" or "Reactivate" is pressed on its row, and in the dialog "Confirm" is pressed
- **THEN** the pressed row button shows its own busy label (`adminTeachers.busy.inviteLink`, `adminTeachers.busy.resetLink` or `adminTeachers.busy.reactivate`) with `aria-busy="true"`, and the other buttons of that row keep their idle labels, are disabled and are not marked busy
- **AND** "Confirm" shows `adminTeachers.deactivate.confirming` with `aria-busy="true"`, and "Cancel" keeps its label and is disabled

#### Scenario: web-client/R29-S5 Busy labels exist in both languages and follow the copy rule
- **GIVEN** `en.json` and `ru.json`, read by a bundle test, and the keys `login.submitting`, `setPassword.submitting`, `profile.saving`, `profile.changingPassword`, `adminTeachers.create.submitting`, `adminTeachers.deactivate.confirming`, `adminTeachers.busy.inviteLink`, `adminTeachers.busy.resetLink` and `adminTeachers.busy.reactivate`
- **WHEN** the keys are read in both bundles
- **THEN** each exists in both with a non-empty text that ends with the single character "…", never three dots, and the Russian text differs from the English one
- **AND** the existing parity and copy-rule tests pass with the new keys

#### Scenario: web-client/R29-S6 Russian busy labels fit a phone screen
- **GIVEN** the browser has a 360-pixel-wide screen, the UI language is `ru`, and each request of R29-S3 and R29-S4 is held
- **WHEN** each button is pressed and shows its busy label
- **THEN** on every such page and dialog `document.documentElement.scrollWidth <= clientWidth` and no element is wider than the viewport

#### Scenario: web-client/R29-S7 Starting a request announces nothing and moves no focus
- **GIVEN** the login page, with the request held, and in a second run a form whose request then fails with field errors (R17-S1)
- **WHEN** the submit button is pressed
- **THEN** no element with `role="status"` or `role="alert"` and no live region appears while the request runs
- **AND** the login fields are disabled while it runs, so focus may leave a field that submitted the form by Enter; nothing moves it to another control meanwhile
- **AND** when the request fails with field errors, the focus goes to the topmost invalid field as web-client R17 says, and when it fails without them the button is enabled again with its idle label and focus is where R29-S9 says

#### Scenario: web-client/R29-S8 The shown label and its icon stay centred in the button at every width
- **GIVEN** `Button.module.css`, read as text, and the admin page at 360 pixels in `ru`: a teacher row's "Password reset link" button, idle and then busy, and the "Add teacher" dialog's submit, busy, whose busy label is shorter than its idle one, each request held
- **WHEN** each button is set to each of a range of widths and its visible label, its box and its icon are measured
- **THEN** at every tested width the centre of the visible label, idle or busy, is within 2 CSS px of the button's vertical centre, also when the hidden label takes more lines
- **AND** the row button's icon is within 2 CSS px of the centre of the visible label
- **AND** the row button's tested widths include, idle, one where the label wraps and one where the visible label has fewer lines than the hidden one
- **AND** the submit's tested widths include one where the visible busy label has fewer lines than the hidden idle label
- **AND** the shared label grid rule centres its labels (`align-items: center`)

#### Scenario: web-client/R29-S9 A failed request without field errors keeps focus in the form
- **GIVEN** the login page, the set-password page, the "Add teacher", "Create course" and "Rename course" dialogs and the create and rename lesson and part dialogs, each with its request held, submitted in one run by a click and in another by Enter in a field, on `desktop-chromium`, `phone-chrome` and `phone-safari`
- **WHEN** the request fails and no field error is placed
- **THEN** focus is on the control that had it when the request started (such as the field that submitted by Enter), else on the submit button, also after a click in a browser that does not focus a clicked button
- **AND** focus is never on `<body>` or on the dialog itself
- **AND** a control the person moved focus to while the request ran keeps it (on the login page, the interface language select)
- **AND** a click on blank space of a dialog while the request runs, which focuses the dialog itself, is not such a move: focus still returns as above
- **AND** while the request runs, the fields of the login, set-password and "Add teacher" forms are disabled, with the "Show" buttons of the password fields
- **AND** where another scenario names a target for a failure, that target wins (web-auth/R2-S12)

### Requirement: R32 Admin modal dialog dismissal and focus

Admin dialogs SHALL be native modals named by their titles and set initial focus as described below. Localized header Close, the footer dismissal action and Escape SHALL dismiss an idle dialog and restore opener focus. Escape SHALL first dismiss a visible tooltip without moving focus. The dialog SHALL stay open during the action request. Focus after the request SHALL follow the scenarios.

#### Scenario: web-client/R32-S1 The first field or safe action receives focus
- **GIVEN** a logged-in admin and an available teacher to deactivate
- **WHEN** the admin opens Add teacher and the deactivate confirmation in separate runs
- **THEN** each is a modal named by its visible title
- **AND** Name has focus in Add teacher and Keep active has focus in the confirmation, with Keep active before Deactivate in the footer order

#### Scenario: web-client/R32-S2 Idle dismissals return focus to the opener
- **GIVEN** an idle Add teacher or deactivate dialog opened by its page action, with a run for each dismissal method and UI language, and with the tooltip hidden for the Escape run
- **WHEN** the admin activates the header button named “Close dialog” or «Закрыть диалог», presses footer Cancel in Add teacher or Keep active in the confirmation, or presses Escape
- **THEN** the dialog closes without sending its action request, and focus returns to the element that opened it

#### Scenario: web-client/R32-S3 A running request keeps the dialog open
- **GIVEN** a held create or deactivate request after the corresponding dialog is submitted
- **WHEN** the admin tries to use either dismissal button, presses Escape three times in a row, also with focus on `<body>`, and the native modal is then closed by a script, as a browser may still do
- **THEN** header Close and the footer dismissal action (Cancel in Add teacher or Keep active in the confirmation) are disabled, the action keeps its existing busy treatment, and the dialog stays open or recovers from the native close while the request is running
- **AND** the Escape presses give no native `cancel` and no native `close` event on the dialog, which stays the open modal throughout them
- **AND** the header Close tooltip stays hidden
- **AND** after a failed request, in a dialog that stays open (Add teacher), one Escape closes it again as when idle (R32-S2)

#### Scenario: web-client/R32-S4 The replacement action receives focus after deactivation
- **GIVEN** a logged-in admin who opened a teacher's deactivate dialog
- **WHEN** confirmation succeeds and the refreshed row replaces Deactivate with Reactivate
- **THEN** focus goes to Reactivate if it was lost or was still on Deactivate when it disappeared
- **AND** if the admin moved focus to another available control before the replacement, that control keeps focus

#### Scenario: web-client/R32-S5 A create error keeps the keyboard flow in the dialog
- **GIVEN** the admin entered valid values in Add teacher and the request will fail with a form-level error
- **WHEN** the admin submits the form and the error arrives
- **THEN** the dialog stays open with its entered values and its localized error alert
- **AND** keyboard focus is on the control that had it when the request started, else on "Create teacher" (R29-S9), and the normal tab order of the dialog is available again

#### Scenario: web-client/R32-S6 A deactivation error returns focus to the opener
- **GIVEN** the admin opened the deactivate dialog and the request will fail while the original Deactivate action remains available
- **WHEN** the admin confirms and the error arrives
- **THEN** the dialog closes, the localized error appears as an alert in the list feedback area, and focus returns to the original Deactivate action

#### Scenario: web-client/R32-S7 Escape dismisses the tooltip before dismissing the modal
- **GIVEN** an idle Add teacher or deactivate dialog in the running app, in a browser with hover support, with the localized tooltip revealed by keyboard focus on Close or pointer hover while another control in the dialog keeps focus, in separate runs per dialog and reveal method
- **WHEN** the admin presses Escape
- **THEN** the tooltip hides, the dialog stays open and focus remains on the control that held it
- **AND** pressing Escape again closes the dialog without sending its action request and returns focus to its opener
- **AND** displaying and positioning the tooltip does not violate the app's style Content Security Policy
