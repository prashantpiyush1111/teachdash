# Spec Delta

## MODIFIED Requirements

### Requirement: R29 Busy button

A button whose request is in flight SHALL be natively disabled, have `aria-busy="true"`
and show its own busy label, with no spinner and the same width idle and busy (the longer
label is reserved while idle). This covers the form submits, the deactivate "Confirm" and the pressed
row button, and no other button (not "Try again"). The Log out menu item has its own
busy state (R36-S30). A busy label ends with "…" and, in Russian, is a noun. Starting a
request SHALL announce nothing.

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
- **THEN** no element with `role="status"` or `role="alert"` and no live region appears while the request runs, and `document.activeElement` is the same element before the press and while the request runs when the form was submitted from a field (not moved by the busy state)
- **AND** when the request fails with field errors, the focus goes to the topmost invalid field as web-client R17 says, and when it fails without them the button is enabled again with its idle label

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
- **AND** keyboard focus is within the dialog and its normal tab order is available again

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

### Requirement: R35 Shared menu keyboard and focus behavior

A shared menu SHALL have a native opener and be named by its noninteractive header. It SHALL manage focus through its actionable items and preserve the normal focus destination on Tab, outside click and selection. Escape SHALL close the menu and restore focus to the opener. It SHALL fill at most one item that is not pressed: the focused one only for keyboard focus, a hovered one only where the primary input hovers. A pressed enabled item SHALL show the pressed fill; a busy item takes none.

#### Scenario: web-client/R35-S1 The menu opens from the native trigger and focuses its first action
- **GIVEN** a closed menu with a native opener, a noninteractive heading and multiple actions
- **WHEN** the opener is activated by click, Enter or Space in separate runs
- **THEN** the opener identifies a menu with `aria-haspopup="menu"`, `aria-expanded` changes from false to true, and `aria-controls` identifies the menu
- **AND** the menu has role `menu`, is labelled by the heading with `aria-labelledby`, and focuses its first actionable `menuitem`

#### Scenario: web-client/R35-S2 Arrow keys and endpoints move focus among the actions
- **GIVEN** the open menu has several actionable items
- **WHEN** a person presses ArrowDown, ArrowUp, Home or End
- **THEN** focus moves to the next, previous, first or last actionable item respectively, wrapping for ArrowDown and ArrowUp
- **AND** the heading and dividers do not receive focus

#### Scenario: web-client/R35-S3 Tab and Shift+Tab close the menu and continue the page focus order
- **GIVEN** the menu button sits between two focusable page controls and a middle menu item has focus in the open menu
- **WHEN** a person presses Tab or Shift+Tab in separate runs
- **THEN** the menu closes, the opener reports its collapsed state and focus goes to the next or previous page control respectively

#### Scenario: web-client/R35-S4 Escape closes the menu and restores the opener
- **GIVEN** an open menu with a menu item focused
- **WHEN** a person presses Escape
- **THEN** the menu closes, the opener reports its collapsed state and focus returns to the opener

#### Scenario: web-client/R35-S5 Outside click closes the menu and preserves resulting focus
- **GIVEN** an open menu and a focusable control outside it
- **WHEN** a person clicks the outside control
- **THEN** the menu closes, the opener reports its collapsed state and focus stays on the clicked control

#### Scenario: web-client/R35-S6 Selecting an action follows its focus destination
- **GIVEN** the open menu contains a same-view action targeting the opener and a view-changing action targeting the destination heading
- **WHEN** a person selects each action by pointer or by its native keyboard activation keys, in separate runs using Enter and also Space where the action is a native button
- **THEN** the selected action runs once, the menu closes and focus goes to the destination designated by the caller for that action

#### Scenario: web-client/R35-S7 At most one menu item is filled
- **GIVEN** the Profile menu in a browser whose primary input hovers
- **WHEN** in one run it is opened by a pointer press and the pointer then rests on another enabled item, in a second run it is opened from the keyboard and moved with the arrow keys, with the pointer away, in a third run the pointer rests on one enabled item while the arrow keys move focus to another, and in a fourth run the logout request is held, the busy item (R36-S30) is given keyboard focus, and the pointer then rests on it while another item has keyboard focus
- **THEN** in the pointer run the focused first item has no fill (also before the pointer reaches an item), and the hovered item is the only filled one
- **AND** in the keyboard run the focused item has the `--color-surface-sunken` fill and its `:focus-visible` ring
- **AND** in the third run the focused item keeps its ring and has no fill, and the item under the pointer is the only filled one
- **AND** in the fourth run the busy item is filled only while it has keyboard focus, and the pointer resting on it takes no fill from the other focused item
- **AND** while the pointer is held down on the keyboard-focused item, it has the `--color-neutral-background` fill
- **AND** the CSS declares the hover fill only inside `@media (hover: hover)`

### Requirement: R45 The password toggle keeps its width

The Show/Hide toggle of `PasswordInput` SHALL be as wide in "Show" as in "Hide", in `en` and `ru`, so the input beside it keeps its width and position, with no horizontal scroll at 360 CSS pixels. The width SHALL come from a shared `Button` option that reserves the widest label, not from a `.toggle` rule (R30-S8). The toggle SHALL keep its accessible name, `aria-pressed` and disabled behaviour; a `Button` without the option and without a `busyLabel` SHALL render as before.

#### Scenario: web-client/R45-S1 The profile password fields do not shift
- **GIVEN** a logged-in teacher on `/profile`, in `en` and in `ru`, at 1280 and at 360 CSS pixels
- **WHEN** the toggle of the new password field is pressed to show the password and pressed again
- **THEN** the toggle's `getBoundingClientRect().width` and the input's left edge and width are the same in both states, and in both states the toggle is not narrower than an offscreen probe button with the toggle's classes and font that holds the longer word
- **AND** the test fails on current main in `ru` (the toggle is narrower in «Скрыть» than in «Показать» and the input changes width); that failing run is the red-before proof, noted in the PR

#### Scenario: web-client/R45-S2 Login and set-password do not shift
- **GIVEN** the login page and the set-password page with a valid link, in `en` and in `ru`, at 1280 and at 360 CSS pixels
- **WHEN** each password toggle is pressed and pressed again
- **THEN** the same widths and positions are kept as in R45-S1 (measured the same way), and the page has no horizontal scroll
- **AND** the test fails on current main in `ru`, as R45-S1 does

#### Scenario: web-client/R45-S3 The toggle keeps its name, state and disabled behaviour
- **GIVEN** `PasswordInput` rendered hidden and shown, enabled and disabled (a unit test)
- **WHEN** the toggle is read by role
- **THEN** its accessible name, `aria-pressed` and `disabled` follow R30-S8, and pressing it still switches the field type between `password` and `text`

#### Scenario: web-client/R45-S4 Button reserves the width of its widest label
- **GIVEN** a `Button` rendered with the reserve option and two labels of different length (a unit test in `Button.test.tsx`), and one rendered without the option and without a `busyLabel`
- **WHEN** each is read
- **THEN** the button with the option holds both labels in one cell, the shown one visible and the other hidden from the accessibility tree (`aria-hidden`, `visibility: hidden`), its accessible name is the `ariaLabel` or the shown label only, and the button without the option renders exactly its label as before (web-client R29 stays green)
- **AND** with the option and `busy` with a `busyLabel`, the busy grid is the only one rendered; with `busy` and no `busyLabel` the reserve grid is still rendered and the button is disabled; with the option and `rowAction`, the `rowAction` branch wins (one test line each)
