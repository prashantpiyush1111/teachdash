## MODIFIED Requirements

### Requirement: R2 A reorder payload follows the limits and structure rules
A `reorder` payload SHALL follow items R2. `mode` missing, `null`, blank `REQUIRED`, unknown `INVALID_FORMAT`. `entries` (1-25) and `units` (2-25): missing, `null`, empty `REQUIRED`; too many `TOO_LONG`; one unit `TOO_SHORT`. `entries` over 200 units or 10,000 code units `TOO_LONG`. `null` entry or blank unit `REQUIRED`; unit over 100 (words), 500 (sentences), 4 (letters) UTF-16 code units `TOO_LONG`; under 2 distinct `INVALID_FORMAT`. `hint` (optional): blank `REQUIRED`, over 100 `TOO_LONG`.

#### Scenario: item-reorder/R2-S1 A payload at every limit is accepted in both languages
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with: (a) mode `words`, one entry of 2 units "a" and "b"; (b) mode `words`, 25 entries `{"units": ["a", "b"]}`; (c) mode `letters`, one entry of 25 units "a" to "y" with a `hint` of 100 Cyrillic letters "Я"; (d) mode `words`, one entry of units "a" and 100 Cyrillic letters "Я"; (e) mode `sentences`, one entry of units "a" and 500 English letters "x"; (f) mode `letters`, one entry of units "ch", "a", and "😀😀" (4 UTF-16 code units), and one of "e\u0301" and "a"; (g) mode `letters` and 8 entries of 25 units "a" to "y" (200 units in all); (h) mode `words`, one entry `{"units": ["a", "b"], "hint": null}`; (i) mode `letters` and the units "a" and "\uD83D\uDE42" (a short emoji, 2 UTF-16 code units)
- **THEN** all nine responses are 201 with the payload exactly as sent (for (h) without a `hint` property), and the stored payloads equal the sent ones (for (h) no `hint` key)

#### Scenario: item-reorder/R2-S2 A unit, a hint or a list over its limit is too long
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with: (a) mode `words` and 26 entries `{"units": ["a", "b"]}`; (b) mode `letters` and one entry of 26 units "a" to "z"; (c) mode `words` and the units "a" and 101 English letters "x"; (d) mode `sentences` and the units "a" and 501 Cyrillic letters "Я"; (e) mode `letters` and the units "a" and "abcde" (5 letters); (f) mode `letters` and the units "a" and "😀😀😀" (6 UTF-16 code units); (g) mode `words`, units "a" and "b" and a `hint` of 101 English letters "h"; (h) mode `letters`, 7 entries of 25 units "a" to "y" and 2 entries of 13 units "a" to "m" (201 units in all, each entry valid); (i) mode `letters` and the units "a" and "\uD83D\uDC69\u200D\uD83C\uDFEB" (a ZWJ emoji sequence, U+1F469 U+200D U+1F3EB, 5 UTF-16 code units, one grapheme)
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries", code: "TOO_LONG"}]` for (a) and (h), `[{field: "payload.entries[0].units", code: "TOO_LONG"}]` for (b), `[{field: "payload.entries[0].units[1]", code: "TOO_LONG"}]` for (c) to (f) and (i), and `[{field: "payload.entries[0].hint", code: "TOO_LONG"}]` for (g) (no body contains a `rejectedValue` or the sent text), and the part has no item

#### Scenario: item-reorder/R2-S3 Missing, null or empty entries and units are required, and a single unit is too short
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with the payloads `{"mode": "words"}`, `{"mode": "words", "entries": null}`, `{"mode": "words", "entries": []}`, `{"mode": "words", "entries": [{}]}`, `{"mode": "words", "entries": [{"units": null}]}`, `{"mode": "words", "entries": [{"units": []}]}` and `{"mode": "words", "entries": [{"units": ["only"]}]}`
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries", code: "REQUIRED"}]` for the first three, `[{field: "payload.entries[0].units", code: "REQUIRED"}]` for the next three and `[{field: "payload.entries[0].units", code: "TOO_SHORT"}]` for the last, and the part has no item

#### Scenario: item-reorder/R2-S4 A null entry is required at its index
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with the mode `words` and the entries `[{"units": ["a", "b"]}, null]` and `[null, null, {"units": ["a", "b"]}]`
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries[1]", code: "REQUIRED"}]` and `[{field: "payload.entries[0]", code: "REQUIRED"}, {field: "payload.entries[1]", code: "REQUIRED"}]`, and the part has no item

#### Scenario: item-reorder/R2-S5 A missing, null, blank or unknown mode is rejected
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with the entries `[{"units": ["a", "b"]}]` and the mode: missing, `null`, `""`, `"  "`, `"Words"`, `"word"`, `"paragraphs"` and `"letters "`
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.mode", code: "REQUIRED"}]` for the first four and `[{field: "payload.mode", code: "INVALID_FORMAT"}]` for the last four, and the part has no item

#### Scenario: item-reorder/R2-S6 A blank or null unit and a blank hint are required at their index
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with the mode `words` and: (a) the units `["a", "", "b"]`; (b) the units `["a", "  ", "b"]`; (c) the units `["a", null, "b"]`; (d) the units `["a", "\n\t"]` and `[" ", "b", ""]` in two entries; (e) the units `["a", "b"]` and the `hint` `""`; (f) the units `["a", "b"]` and the `hint` `"  "`
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries[0].units[1]", code: "REQUIRED"}]` for (a), (b) and (c), `[{field: "payload.entries[0].units[1]", code: "REQUIRED"}, {field: "payload.entries[1].units[0]", code: "REQUIRED"}, {field: "payload.entries[1].units[2]", code: "REQUIRED"}]` for (d), and `[{field: "payload.entries[0].hint", code: "REQUIRED"}]` for (e) and (f), and the part has no item

#### Scenario: item-reorder/R2-S7 An entry needs at least 2 distinct units, other duplicates are allowed
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with the mode `letters` and: (a) the entries `[{"units": ["a", "b"]}, {"units": ["a", "a"]}]`; (b) the entry `{"units": ["x", "x", "x"]}`; then adds the payloads (c) mode `letters` with the entry `{"units": ["a", "b", "a"]}`; (d) mode `words` with the four entries `{"units": ["Go", "go"]}`, `{"units": ["go", " go"]}`, `{"units": ["go", "go "]}` and `{"units": ["e\u0301", "\u00e9"]}` (U+0065 U+0301 and U+00E9), each pair differing in one way only: case, leading whitespace, trailing whitespace, or composed vs decomposed "é"
- **THEN** (a) and (b) are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries[1].units", code: "INVALID_FORMAT"}]` and `[{field: "payload.entries[0].units", code: "INVALID_FORMAT"}]`, and the part has no item after them; (c) and (d) are 201 with the payloads exactly as sent (the comparison is exact: no trim, no case folding, composed and decomposed "é" differ)

#### Scenario: item-reorder/R2-S8 A value of the wrong JSON type or an unknown property is rejected
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with the payloads: `{"mode": 5, "entries": [{"units": ["a", "b"]}]}`, `{"mode": ["words"], "entries": [{"units": ["a", "b"]}]}`, `{"mode": "words", "entries": "text"}`, `{"mode": "words", "entries": {}}`, `{"mode": "words", "entries": ["text"]}`, `{"mode": "words", "entries": [{"units": "Привет"}]}`, `{"mode": "words", "entries": [{"units": [5, "b"]}]}`, `{"mode": "words", "entries": [{"units": ["a", "b"], "hint": 7}]}`, and a valid payload plus (a) `"caption": "Intro"` in the payload, (b) `"id": "e-7731"` in the first entry
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.mode", code: "INVALID_TYPE"}]` for the first two, `[{field: "payload.entries", code: "INVALID_TYPE"}]` for the next two, `[{field: "payload.entries[0]", code: "INVALID_TYPE"}]`, `[{field: "payload.entries[0].units", code: "INVALID_TYPE"}]`, `[{field: "payload.entries[0].units[0]", code: "INVALID_TYPE"}]`, `[{field: "payload.entries[0].hint", code: "INVALID_TYPE"}]`, and `[{field: "payload", code: "UNKNOWN_FIELD"}]` for (a) and (b) (the name is not echoed), no body contains "Привет", and the part has no item

#### Scenario: item-reorder/R2-S9 The list sizes are checked first, the other rules after, and all other errors come together
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with: (a) mode "Words" and 26 entries `{"units": ["a", "b"]}` where the first entry's units are `["", "b"]`; (b) mode "Words" and one entry of the units `["a"]`; (c) mode `letters` and the entries `[{"units": ["a", "b"], "hint": " "}, {"units": ["", ""]}, null, {"units": ["d", "d"]}]`
- **THEN** (a) is 400 with `errors` exactly `[{field: "payload.entries", code: "TOO_LONG"}]`, (b) is 400 with `errors` exactly `[{field: "payload.entries[0].units", code: "TOO_SHORT"}]`, and (c) is 400 with `errors` exactly `[{field: "payload.entries[0].hint", code: "REQUIRED"}, {field: "payload.entries[1].units[0]", code: "REQUIRED"}, {field: "payload.entries[1].units[1]", code: "REQUIRED"}, {field: "payload.entries[2]", code: "REQUIRED"}, {field: "payload.entries[3].units", code: "INVALID_FORMAT"}]` (sorted by field, indexes as numbers; the entry with unit errors has no entry-level INVALID_FORMAT: distinct units are not checked after a unit error), and the part has no item

#### Scenario: item-reorder/R2-S10 With an invalid mode the unit length is not checked, the other rules still are
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with: (a) mode "Letters" and the entry `{"units": ["a", "abcdefgh"]}`; (b) mode "" and the entry `{"units": ["a", "abcdefgh"]}`; (c) mode "Letters" and the entry `{"units": ["a", "", "b"]}`; (d) mode `letters` and the entry `{"units": ["a", "abcdefgh"]}`
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.mode", code: "INVALID_FORMAT"}]` for (a), `[{field: "payload.mode", code: "REQUIRED"}]` for (b), `[{field: "payload.entries[0].units[1]", code: "REQUIRED"}, {field: "payload.mode", code: "INVALID_FORMAT"}]` for (c), and `[{field: "payload.entries[0].units[1]", code: "TOO_LONG"}]` for (d), and the part has no item

#### Scenario: item-reorder/R2-S11 A NUL and a lone surrogate in a value are rejected as `payload`
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with the payloads `{"mode": "words", "entries": [{"units": ["a\u0000b", "c"]}]}`, `{"mode": "words", "entries": [{"units": ["a", "b\ud800z"]}]}` and `{"mode": "words", "entries": [{"units": ["a", "b"], "hint": "h\ud800"}]}` (JSON escapes: a NUL and a lone high surrogate are characters of the string)
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload", code: "INVALID_FORMAT"}]` (no nested path, not 500), no body contains the rejected value, and the part has no item

#### Scenario: item-reorder/R2-S12 Payloads exactly at the total length cap are accepted in both modes and in Cyrillic
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with: (a) mode `sentences` and 20 entries of 2 units, the first unit 250 Cyrillic letters "Я" and the second 250 Cyrillic letters "Ю" (10,000 UTF-16 code units in all); (b) mode `words` and 25 entries of 4 units of 100 English letters each: "a" x 100, "b" x 100, "c" x 100 and "d" x 100 (100 units, 10,000 code units); (c) mode `sentences` and one entry of 20 units of 500 English letters, the first "a" x 500 and the others "b" x 500
- **THEN** all three responses are 201 with the payloads exactly as sent, and the stored payloads equal the sent ones

#### Scenario: item-reorder/R2-S13 One code unit over the cap is too long on create and on edit, and changes nothing
- **GIVEN** a logged-in teacher A with a part holding an item of the type `reorder` with a valid payload and `version` 1
- **WHEN** teacher A adds an item with mode `sentences` and the payload of R2-S12 (a) except that the first unit of the first entry has 251 letters "Я" (10,001 UTF-16 code units in all, each unit within its limit), and then edits the existing item with `version` 1 and that payload
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries", code: "TOO_LONG"}]` (no body contains the sent text), the part has only the existing item, and it keeps its payload and `version` 1

#### Scenario: item-reorder/R2-S14 Too many units and too long a total give one error, and other errors come with it
- **GIVEN** a logged-in teacher A with a part
- **WHEN** teacher A adds items of the type `reorder` with: (a) mode `sentences` and 9 entries of 25 units of 500 English letters, the first unit of each entry "a" x 500 and the others "b" x 500 (225 units over 200, and 112,500 code units over the cap, each entry valid); (b) mode `sentences` and the 20 entries of R2-S12 (a) plus a 21st entry of the same two units, with the first unit of the first entry `""` (10,250 code units, the blank counted as 0); (c) mode `sentences` and the 20 entries of R2-S12 (a) with the first unit of the first entry 501 letters "Я" (10,251 code units in all, that unit over its own limit of 500)
- **THEN** all responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries", code: "TOO_LONG"}]` for (a) (one error, not two) and `[{field: "payload.entries", code: "TOO_LONG"}, {field: "payload.entries[0].units[0]", code: "REQUIRED"}]` for (b) and `[{field: "payload.entries", code: "TOO_LONG"}, {field: "payload.entries[0].units[0]", code: "TOO_LONG"}]` for (c) (sorted by field, as R2-S9; a unit with its own error counts with its length as sent), and the part has no item

#### Scenario: item-reorder/R2-S15 A complete answer to an item at the cap fits the body limit
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, with a lesson open for her holding the reorder item "Long" with the payload of R2-S12 (a) (at the cap)
- **WHEN** Anna submits, with the PUT of `/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer`, the complete correct answer (the 20 lists of "Я" x 250 and "Ю" x 250) written with every character escaped as `\uXXXX` (a body of about 60,200 bytes, below 65,536), and reads the answers of the lesson
- **THEN** the submit is 200 with the result `correct` (not 413), and the read has one entry with the result `correct`, `marks` of 20 times "correct" and `acceptedAnswers` equal to the stored units in their order

#### Scenario: item-reorder/R2-S16 A stored item over the cap stays readable and answerable, and an edit that resends its payload is refused
- **GIVEN** a logged-in teacher A with a part and the student "Anna Smith" assigned to the course, with a lesson open for her; an item of the type `reorder` with `version` 1 written directly to the database (not through the API) with the mode `sentences` and 8 entries of 25 units of 500 English letters, the first unit of each entry "a" x 500 and the others "b" x 500 (200 units, 100,000 code units)
- **WHEN** teacher A lists the items of the part and Anna reads the lesson, then Anna submits a partial answer with the PUT of `/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer`: the first entry with its units in the stored order and `null` for the other 7 (a complete answer of 100,000 code units would not fit the 64 KiB body limit, D4), then teacher A edits the item with `version` 1, a new title and the stored payload unchanged
- **THEN** both reads are 200 and show the item (the teacher's list with the stored payload, Anna's lesson with the student view of 8 entries of 25 units); the submit is 200 with the result `wrong` (item-reorder R4: a null entry is wrong); the edit is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "payload.entries", code: "TOO_LONG"}]`, and the item keeps its title, payload and `version` 1
