## MODIFIED Requirements

### Requirement: R3 Issued link

A link SHALL be shown once in a separate full-span table row immediately after its teacher, as plain text and not as a
link, with "Copy", "Close" and the note of R3-S1. Only one link SHALL be shown: a new one closes the old one. Only
"Close" or a new link SHALL remove it. If the teacher's row is not in the shown view, the link SHALL be shown above the
list. Close SHALL restore focus to the available issuing action or Add teacher.

#### Scenario: web-admin-teachers/R3-S1 Link is shown as text with a note
- **GIVEN** the backend returned a set-password link for "Anna Smith"
- **WHEN** the link is shown
- **THEN** the full link text is shown in a labelled, selectable read-only field for "Anna Smith", no element with role `link` holds it, and the note is shown
- **AND** the note says that the link is shown only now, works once within 7 days, replaces any earlier unused link and is not to be opened in this browser
- **AND** Copy is the primary action of the issued-link group and Close is secondary

#### Scenario: web-admin-teachers/R3-S2 Copy puts the link on the clipboard
- **GIVEN** a link is shown
- **WHEN** the admin presses "Copy"
- **THEN** the clipboard holds the full link and a translated "Copied" confirmation is shown below the actions as a success status message

#### Scenario: web-admin-teachers/R3-S3 Copy fails
- **GIVEN** a link is shown and the browser refuses clipboard access
- **WHEN** the admin presses "Copy"
- **THEN** a translated neutral status message below the actions asks the admin to copy the link by hand, and the field has focus with the whole link text selected

#### Scenario: web-admin-teachers/R3-S4 Closing the link box
- **GIVEN** a link was issued from a row action and that action is still available
- **WHEN** the admin presses "Close"
- **THEN** the link is no longer on the page and keyboard focus returns to the issuing action

#### Scenario: web-admin-teachers/R3-S5 Link stays when the list fails to reload
- **GIVEN** the create request succeeds with a link and the lookup returns the teacher
- **WHEN** loading the list again fails
- **THEN** the teacher's pinned row is shown first with the rows that were on the page before, the link is in the full-span row after the pinned row, and the list's error and "Try again" are shown
- **AND** pressing "Try again" reloads the view and repeats the lookup, so the pinned row shows current data
- **AND** if the reload then succeeds and the repeated lookup fails, the pin and the badge end with no error, and focus is on the search field (the Try again rule wins over "Add teacher"), not on `<body>`

#### Scenario: web-admin-teachers/R3-S6 A new link moves to its teacher's row
- **GIVEN** a link for "Anna Smith" is shown immediately after her teacher row
- **WHEN** the admin presses the link button in the row of "Bob Brown" and gets a link
- **THEN** the link for "Bob Brown" is shown in its full-span row immediately after his teacher row
- **AND** no link box or follow row is left after "Anna Smith"
- **AND** dismissing Bob's link removes it and returns keyboard focus to Bob's issuing action

#### Scenario: web-admin-teachers/R3-S7 Closing the link when its issuing action is unavailable
- **GIVEN** a link is shown and its issuing action is absent or disabled, for example a Reactivate button replaced by the teacher's active row actions
- **WHEN** the admin presses "Close"
- **THEN** the link is removed and keyboard focus goes to Add teacher

#### Scenario: web-admin-teachers/R3-S8 A standalone link keeps its state when its teacher arrives
- **GIVEN** a just-created teacher's by-email lookup request is held (the list reload has already answered without them), so their issued link is shown above the list, with its Copy feedback visible and focus within the box
- **AND** in a separate run the admin deliberately moves focus to the available Add teacher button during the held lookup
- **WHEN** the held lookup succeeds and returns that teacher
- **THEN** the same active link appears once, in the full-span row immediately after the pinned teacher
- **AND** the Copy feedback persists, with focus restored to the equivalent control in the moved box if focus was still inside it
- **AND** in the separate run Add teacher retains focus

#### Scenario: web-admin-teachers/R3-S9 The link stays when the pin ends
- **GIVEN** a link was issued by creating "Zoe Young", whose row is pinned first with the link after it
- **WHEN** the admin changes the search or the page and the response does not hold "Zoe Young"
- **THEN** the Just added badge is gone and the same link box, with its Copy feedback, is shown above the list until "Close" or a new link
- **AND** if the response does hold "Zoe Young", the link box is in the full-span row after her row
- **AND** a link is likewise shown above the list when there is no pin because the lookup failed, found nothing or was not sent (R2)

#### Scenario: web-admin-teachers/R3-S10 Both the lookup and the reload fail
- **GIVEN** the create request succeeds with a link
- **WHEN** the lookup fails and loading the list again fails
- **THEN** the link is shown above the list with the teacher's name, together with the list's error and "Try again", and no row carries the badge
- **AND** pressing "Try again" reloads the view only, sends no lookup because no pin lasts, and the link stays above the list

#### Scenario: web-admin-teachers/R3-S11 A pending copy does not mark another person's link
- **GIVEN** a link for "Anna Smith" is shown, "Copy" was pressed and the clipboard write is still pending
- **WHEN** a link for "Bob Brown" replaces it in a new box (both pages mount one per link), and the write then succeeds or fails, in separate runs after the replacement and in the same moment as it
- **THEN** Bob's box shows neither "Copied" nor the copy-by-hand message
- **AND** the settled write selects no text in Bob's field and moves no focus into it
- **AND** in further runs where one box element is given Bob's link, it shows neither message and no text in its field is selected

#### Scenario: web-admin-teachers/R3-S12 A failed copy selects the whole link and shows its start
- **GIVEN** a link longer than its field is shown and the browser refuses clipboard access, also in a browser whose select-all of a read-only field selects nothing (iOS Safari)
- **WHEN** the admin presses "Copy"
- **THEN** the field has focus with the link selected from its first to its last character
- **AND** the field is not scrolled sideways, so the start of the link is visible

#### Scenario: web-admin-teachers/R3-S13 A moved box keeps the field at the start of the link
- **GIVEN** the standalone link of R3-S8 with focus on its link field, in one run without a "Copy", in a second run after a failed "Copy" and in a third after a successful "Copy"
- **WHEN** the held lookup succeeds and the box moves to the teacher's row
- **THEN** in the first and third runs the field of the moved box has focus with a caret at position 0 and is not scrolled sideways
- **AND** in the third run "Copied" is still shown
- **AND** in the second run the copy-by-hand message is still shown, the field of the moved box has focus with the whole link selected from its first to its last character, and it is not scrolled sideways

#### Scenario: web-admin-teachers/R3-S14 A pending copy shows its result in the moved box
- **GIVEN** the standalone link of R3-S8, where "Copy" was pressed and is still pending (the clipboard write, or the short wait of a repeated press), in `en` and in `ru`
- **WHEN** the held lookup succeeds, the box moves to the teacher's row, and the write then succeeds, in a second run fails
- **THEN** the moved box shows "Copied", in the second run the copy-by-hand message, which makes no claim that anything is selected
- **AND** after a failed write with focus inside the moved box, the field has focus with the whole link selected and its start visible
- **AND** after a failed write with focus outside the box, focus stays where it is
- **AND** in a further run where the box moves a second time before the write settles (R3-S9), the box shown above the list shows the result
- **AND** when "Close" is pressed in the moved box before the write fails, the page is told of no copy result after the close, no message appears and focus stays where "Close" put it
- **AND** when a link for another teacher replaces the moved box before the write fails, the new box shows no message, none of its text is selected and the page is told of no result
- **AND** when "Copy" is pressed again in the moved box, and the first write then fails and the newer one succeeds, only "Copied" is shown and no text is selected
