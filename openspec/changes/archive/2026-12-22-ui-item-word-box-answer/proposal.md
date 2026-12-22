# The student sends a word-box answer and sees the result

## Clarifications

Unattended run: every decision below is "decided by the main agent on the engineer's delegation". Sources: the issue #539, `.agents/reports/ui-item-word-box-answer/clarify.md` and `.agents/reports/ui-item-word-box-answer/frontend-researcher-1.md` (the Q ids are the researcher's). The Russian copy is a draft the engineer has not read.

Brief decisions:

1. The backend is built (`item-gap-fill-word-box` R3); the issue's "NOT BUILT" line is stale.
2. The answer is one word (string) or `null` per gap. The controlled View derives the used box words from the answer words; equal box words stay apart. The word box stands above the text (web-item-word-box R3).
3. Use the shared `ui/ResultRows`, `ui/UnitMessages`, `withSlot` and the result guards of `frontend/src/items/`; copy no row or message CSS. No per-unit rows when the item changed after the answer (#825, #827).
4. Two ADDED requirements in `web-item-word-box`: R5 sending, R6 result and stored answer. Follow dropdown (#531) and matching (#532).
5. Rename the R4-S6 scenario titles of `web-item-dropdown` and `web-item-matching`, and web-item-word-box R4-S5, to say what the bodies say (IDs kept; test titles that quote the text are updated).
6. PR #847 (#533, web-item-test) runs in parallel: the test type is not touched; shared-file edits stay small.

### Engineer must look

- **W1 Slots [Q1, Q10].** The View keeps slot memory and checks it against `answer` on render: an entry whose word still equals the answer's word stays; every other word takes the first unused equal slot in gap order; none left means an empty gap. A press keeps the pressed slot; words from outside (reload, stored answer) take the first unused equal slot. Options: this; pure derivation from `answer` (the used mark jumps between equal words and breaks R3-S3 and R3-S4); a slot-index answer (a backend change). Reason: the mark stays where the student put it, with no contract change. Undo: local to the View.
- **W2 A stored word the box cannot give [Q2].** A word not in the current box, or there fewer times, shows an empty gap and is reported as `null`; earlier gaps claim first; extra stored words are dropped, missing ones are `null`. Options: this; show a stray word the box does not have. Reason: the box stays the only source of words. Undo: local to the View.
- **W3 Busy or held [Q3].** Box words, gaps and "Start again" are natively disabled (web-student-content R4-S5, R4-S14); R3 "gaps are always enabled" is limited to a View that is not disabled. Options: this; keep the gaps enabled and ignore presses. Reason: the frame's contract. Undo: drop the `disabled` attributes and the R3 wording.
- **W4 Which empty gaps are marked (departs from the issue, which says the first; as dropdown D3).** Options: every empty gap is marked with its message and focus goes to the first; only the first. Choice: every. Reason: no repairing one gap at a time. Undo: a filter in `check`.
- **W5 Copy (departs from the literal "Fill this gap", as dropdown D4) [Q5].** Options: the issue's literal; a message that names its gap. Choice: "Gap n: select a word." / «Пропуск n: выберите слово.»; not valid (INVALID_TYPE, INVALID_FORMAT, TOO_LONG at `answer[i]`, and a code with no text of its own): "Gap n: this word is not valid. Reload the lesson and select again." / «Пропуск n: это слово недопустимо. Загрузите урок заново и выберите снова.»; any other code "Gap n: <message>". Reason: the messages are collected under the text; "select" matches the View's hint. Undo: i18n keys.
- **W6 Scenario titles.** `openspec validate --strict` and `archive` match a scenario by its full title, so a MODIFIED delta cannot rename one. The title lines of web-item-dropdown R4-S6, web-item-matching R4-S6, web-item-word-box R4-S5 and R3-S13 are edited directly in `openspec/specs/` in the spec commit, IDs kept, and the MODIFIED deltas are written from the edited text; in dropdown and matching the line that explained the kept title is dropped. Options: this; REMOVED plus ADDED under a new header (moves the requirement); stale titles; renaming after archive (unreviewed). Undo: revert the title lines.

### Routine

- **W7 Spec deltas [Q9].** web-item-word-box ADDED R5, R6; MODIFIED R1 (S1), R3 (text, the "always enabled" wording, S13), R4 (text, S5). web-item-dropdown R4 and web-item-matching R4 MODIFIED (S6 only). No change of web-student-content. Options: ADDED only (leaves false text). Undo: drop the deltas.
- **W8 A marked gap [Q4].** `aria-invalid` and `aria-describedby` on the gap buttons, as the matching View. Options: this; a `data-` marker with the description only and a frame change. ARIA 1.2 deprecates `aria-invalid` on a button: a live-check item. Undo: local.
- **W9 Clearing [Q6].** A gap's mark clears when that gap changes; an empty marked gap stays marked through "Start again" and a pick. Options: this; mark it again as soon as it is emptied. Undo: local.
- **W10 Rows [Q7].** `ui/ResultRows` line layout, "Gap n", the stored word (`null` or blank: the label alone), "Right answer: <text>" under a wrong gap; no rows when the item changed (#825). Options: decided by the shared components. Undo: local.
- **W11 After a result [Q8].** Editing stays possible and a new send replaces the result, as the other types. Options: lock the View. Undo: local.
- **W12 No `answerBody`.** The default `{answer: value}`; the entry gets `AnswerResult` and `check`. Options: an own body (not needed). Undo: none needed.
- **W13 Implementation choices.** A marked gap's word takes the wider border from its own box (negative `margin-block`), so a wrapped gap keeps its height; browser tests and the shot of a filled marked gap use a stubbed 400, because no real edit gives a per-gap code for a word of the box. Undo: local.

## Research

Two angles. A1 `frontend-researcher-1` (UI, View, frame, copy, shots): the View needs slot memory checked against the answer, everything else follows dropdown and matching with no new token or component; R1, R3 and R4 of web-item-word-box must be MODIFIED as well. A2 `researcher` (specs to modify, scenario rename mechanics, backend contract, affected tests): a MODIFIED delta cannot rename a scenario (W6); the backend takes `{answer: [string|null]}`, one per gap, accepts `null`, blank and words not in the box as wrong, and gives `marks` and `acceptedAnswers` per gap from the answered snapshot.

## Why

The backend takes word-box answers (`item-gap-fill-word-box` R3), but a student sees a live View with no "Send" and no result. #539 adds both with the existing answer frame.

## What Changes

- The `gap-fill-word-box` entry gets a controlled `View` over `(string | null)[]`, a `check` (every gap filled) and an `AnswerResult` (a row per gap). A student on the lesson page sees the answer form with "Send".
- New strings in `en` and `ru` under `items.wordBox` (design.md "Copy").
- Four scenario titles are corrected (W6).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-word-box`: ADDED R5 (the student sends a word-box answer) and R6 (the result and the stored answer); MODIFIED R1 (R1-S1), R3 (text, scenarios) and R4 (text, R4-S5).
- `web-item-dropdown`: MODIFIED R4 (R4-S6 title and its explaining line).
- `web-item-matching`: MODIFIED R4 (the same).

## Impact

Frontend only: `frontend/src/items/wordBox/`, the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, test titles, screenshots. No backend, API, migration, dependency, token, registry or frame change.

## Out of scope

- The backend and the answer API.
- The `test` item type (PR #847), web-student-content, tokens, dependencies.
- Attempts (#596), live drafts (#590), a reload dropping the in-flight send of another frame (#699).
