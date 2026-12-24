# Spec Delta

## MODIFIED Requirements

### Requirement: R13 The delete dialogs show the affected students

The lesson, part and item delete dialogs (R7, R12, web-content-items R3) SHALL read the affected-student count (content-delete-impact R1, R2) when they open and show it in one line after the body text, looking like it: "Counting students…" while it loads, for n ≥ 1 a sentence that those students lose access and the answers in the content are deleted, nothing for n = 0, and a failure line when the read fails. The count never disables Delete. The line SHALL be a polite status region.

#### Scenario: web-content-structure/R13-S1 While the count loads the dialog says so and Delete stays enabled
- **GIVEN** every count request held; the course c1 lists the lesson "Past simple", in a second run the lesson l1 holds the part "Quiz", and in a third run the item "Theory" of the part "Greetings" (item 1 of 2) is selected
- **WHEN** the teacher presses "Delete" of "Past simple", in the second run "Delete" of "Quiz", and in the third run the editor head's "Delete"
- **THEN** exactly one count request is sent as the dialog opens, `GET /api/teacher/courses/c1/lessons/{lessonId}/delete-impact`, `GET /api/teacher/courses/c1/lessons/l1/parts/{partId}/delete-impact` and `GET /api/teacher/courses/c1/lessons/l1/parts/{partId}/items/{itemId}/delete-impact` respectively, and no `DELETE` is sent
- **AND** the line "Counting students…" is shown as its own paragraph after the body text (in the item dialog after the position line and the body text), before the buttons, with the look of the body text, which is in the normal text colour and not muted (web-client R50-S2), no icon and no banner
- **AND** "Delete lesson", "Delete part" and "Delete item" are enabled and not busy, focus is on "Keep lesson", "Keep part" and "Keep item", and the danger button is the only element of the dialog in a danger colour

#### Scenario: web-content-structure/R13-S2 The count is shown in the line
- **GIVEN** the count request answered 200 `{"affectedStudents": 3}`, UI language `en`
- **WHEN** the teacher opens the lesson, the part and the item delete dialog, one per run
- **THEN** the line reads "3 students lose access to this lesson, and the answers in it are deleted.", "3 students lose access to this part, and the answers in it are deleted." and "3 students lose access to this item, and the answers to it are deleted." respectively, in the place of "Counting students…", with the number and the noun joined by U+00A0
- **AND** the title, the body text, the position line and the buttons are those of R7-S6, R12-S1 and web-content-items/R3-S14, the delete button is enabled, and focus stays on the safe button when the answer arrives
- **AND** in each dialog, at 1280 and at 360 CSS px, the buttons are where they were while "Counting students…" was shown

#### Scenario: web-content-structure/R13-S3 One student and several students in English
- **GIVEN** UI language `en` and the count answered 200 with 1, in a second run with 2
- **WHEN** the teacher opens the lesson, the part and the item delete dialog
- **THEN** with 1 the lines read "1 student loses access to this lesson, and the answers in it are deleted.", "1 student loses access to this part, and the answers in it are deleted." and "1 student loses access to this item, and the answers to it are deleted."
- **AND** with 2 they read "2 students lose access to this lesson, and the answers in it are deleted.", "2 students lose access to this part, and the answers in it are deleted." and "2 students lose access to this item, and the answers to it are deleted."

#### Scenario: web-content-structure/R13-S4 The Russian plural forms
- **GIVEN** UI language `ru` and the count answered 200 with 1, 2, 3, 4, 5, 11, 12, 14, 21 and 22, one per run
- **WHEN** the teacher opens the lesson, the part and the item delete dialog
- **THEN** for 1 and 21 the lesson line reads «1 ученик потеряет доступ к уроку, а ответы в нём будут удалены.» (with 21 for 21); for 2, 3, 4 and 22 «2 ученика потеряют доступ к уроку, а ответы в нём будут удалены.» (with the count's number); for 5, 11, 12 and 14 «5 учеников потеряют доступ к уроку, а ответы в нём будут удалены.» (with the count's number)
- **AND** the part line takes the same forms ending «… доступ к части, а ответы в ней будут удалены.» and the item line «… доступ к элементу, а ответы на него будут удалены.», for example «22 ученика потеряют доступ к элементу, а ответы на него будут удалены.»
- **AND** the number and the noun are joined by U+00A0, the loading line reads «Подсчёт учеников…», the failure line reads «Не удалось подсчитать учеников, которые это видят.», and no text in the dialog is English

#### Scenario: web-content-structure/R13-S5 No affected student, no line
- **GIVEN** the count request answered 200 `{"affectedStudents": 0}`
- **WHEN** the teacher opens the lesson, the part and the item delete dialog, one per run
- **THEN** once the answer arrives no count line is shown: the dialog's paragraphs are exactly those of R7-S6, R12-S1 and web-content-items/R3-S14, with no empty paragraph; the height of the count sentence stays blank above the buttons, so at 1280 and at 360 CSS px, in English and Russian, the buttons are where they were while "Counting students…" was shown
- **AND** the delete button is enabled and focus stays on the safe button

#### Scenario: web-content-structure/R13-S6 A failed count says so and does not block the delete
- **GIVEN** the count request answered 500, in a second run 403, in a third run a network failure, and in a fourth run 200 with a body whose `affectedStudents` is not a non-negative integer (`{}`, `{"affectedStudents": -1}`, `{"affectedStudents": "3"}`, `{"affectedStudents": 1.5}`)
- **WHEN** the teacher opens the lesson, the part and the item delete dialog
- **THEN** the line reads "Could not count the students who see this." in the place of "Counting students…", with the same look, no icon, no banner, no danger colour and no `role="alert"`, and no second count request is sent while the dialog stays open
- **AND** the delete button is enabled, focus stays on the safe button, and confirming sends one `DELETE` and runs the delete as R7-S8, R12-S3 and web-content-items/R3-S17 say
- **AND** at 1280 and at 360 CSS px the buttons are where they were while "Counting students…" was shown

#### Scenario: web-content-structure/R13-S7 The line is announced once in a polite status region
- **GIVEN** the count request held
- **WHEN** the teacher opens the lesson, the part and the item delete dialog, and the count then answers 200 with 3, in a second run 500, and in a third run 0
- **THEN** from the first frame the dialog holds exactly one element with `role="status"`, it holds the text "Counting students…", it is the same element until the dialog closes, it has no `aria-live="assertive"`, and the dialog has no element with `role="alert"` before a delete fails
- **AND** after the answer the region's text is set once, to the count sentence in the first run and to the failure line in the second, and is not cleared or set again while the dialog stays open; in the third run the region stays with no text and no paragraph
- **AND** the dialog has no `aria-describedby`, its accessible name is its title, and focus does not move when the answer arrives

#### Scenario: web-content-structure/R13-S8 The line fits a phone in both languages
- **GIVEN** UI language `ru`, in a second run `en`, at 360 CSS px, a long Cyrillic lesson, part and item title, and the count answered 200 with 3, in a further run 500
- **WHEN** the teacher opens the lesson delete dialog on the course page, the part delete dialog on the lesson page and the item delete dialog from the phone editor view
- **THEN** the count line and the failure line wrap and are never truncated, the page has no horizontal scroll, the dialog fits the screen and scrolls inside itself when it is taller than the viewport, and the buttons are stacked with the safe choice above the danger button, as R8-S2, R12-S9 and web-content-items/R3-S14 say

#### Scenario: web-content-structure/R13-S9 Keyboard and focus do not change
- **GIVEN** the count request held, in a second run answered 200 with 3
- **WHEN** the teacher opens each delete dialog with Enter on its "Delete" button, presses Tab through the dialog, and presses Escape
- **THEN** focus is on the safe button when the dialog opens and stays there when the answer arrives, the line takes no focus, the Tab order inside the dialog is the one of R8-S3, R12-S9 and web-content-items/R3-S14, and Tab does not leave the dialog
- **AND** Escape closes the idle dialog while the count still loads, no `DELETE` is sent, and focus returns to the "Delete" button that opened it, as R7-S7, R12-S2 and web-content-items/R3-S16 say
