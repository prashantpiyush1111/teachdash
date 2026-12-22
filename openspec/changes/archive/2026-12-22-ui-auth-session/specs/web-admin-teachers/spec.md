# Spec Delta

## MODIFIED Requirements

### Requirement: R5 New link for an active teacher

Each active teacher's row SHALL offer a new link: "New invite link" when the teacher has
no password yet, "Password reset link" otherwise. Pressing it SHALL request a reset link
and show it (R3). A deactivated teacher's row SHALL NOT offer a link. While any request
for a row is in progress, none of that row's buttons SHALL send another.

#### Scenario: web-admin-teachers/R5-S1 New invite link for a teacher without a password
- **GIVEN** an active teacher "Anna Smith" who has no password yet
- **WHEN** the admin presses "New invite link" on her row
- **THEN** a reset link is requested for her and the returned link is shown for "Anna Smith"

#### Scenario: web-admin-teachers/R5-S2 Password reset link for a teacher with a password
- **GIVEN** an active teacher who has a password
- **WHEN** the admin looks at the row
- **THEN** the row offers "Password reset link" and not "New invite link"

#### Scenario: web-admin-teachers/R5-S3 No link for a deactivated teacher
- **GIVEN** a deactivated teacher
- **WHEN** the admin looks at the row
- **THEN** the row offers "Reactivate" and no link button

#### Scenario: web-admin-teachers/R5-S4 A row's buttons wait for its request
- **GIVEN** a link request for a teacher is in progress
- **WHEN** the admin presses that row's link button again (the same button, now showing its busy label, `adminTeachers.busy.inviteLink` or `adminTeachers.busy.resetLink`, web-client R29), or its "Deactivate"
- **THEN** no second request is sent and no dialog opens
- **AND** the pressed button is disabled and has `aria-busy="true"`, and the row's other buttons are disabled and keep their own labels

#### Scenario: web-admin-teachers/R5-S5 A failed link request is reported
- **GIVEN** the backend answers the reset link request with 403 `CSRF_INVALID`
- **WHEN** the admin presses the row's link button
- **THEN** the translated `CSRF_INVALID` message is shown, no link is shown and the row's buttons work again

#### Scenario: web-admin-teachers/R5-S6 A link request after the session became a teacher's
- **GIVEN** an admin on `/admin`, and another tab has used a teacher's set-password link, so the session is now that teacher's
- **WHEN** the admin presses "New invite link" on a row
- **THEN** `/teacher` is shown with that teacher's name in the Profile menu head, no error message is shown, and focus is on the h1

#### Scenario: web-admin-teachers/R5-S7 A refused link request shows one message
- **GIVEN** the link request is answered with 403 `FORBIDDEN` and the current user is still an admin
- **WHEN** the admin presses the row's link button
- **THEN** exactly one alert with the translated `FORBIDDEN` message is shown, no link is shown, the row's buttons work again and focus is on the pressed button
- **AND** the rows stay and the list is not reloaded
