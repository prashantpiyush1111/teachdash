# Proposal: vocabulary-practice

## Clarifications

Issue #576. The run is unattended; every gate and question is delegated to the main agent. The issue's Scope and Decisions are the engineer's written decisions and hold.

Research angles: one, the code the change relies on (main at 0696f33d); none other was needed. Conclusions:

- #433, #434 and #591 are merged. V37 is taken, so the migration is `V38__vocabulary_practice.sql` (the issue's V26 is stale); the number is checked again before the merge.
- The student list, teacher list, create, edit, import and wordlist add all answer with one shared entry record; both lists read through one query. Edit locks only the entry row, delete is a plain delete, add and import lock the teacher and student rows and never an existing entry; deleting a user cascades to the entries.
- `AnswerNormaliser.forLanguages` applies the union of both languages' rules with the locale of the source language, else the translation language; a language with no settings adds no rule; a step never empties a non-empty string.
- `/api/student/**` needs the student role in the security chain, so 401 and 403 come first. A malformed path id is 404, a missing or `null` body 400 `MALFORMED_REQUEST`, NUL or a lone surrogate `INVALID_FORMAT`; `@NotBlankText` also refuses a no-break space.
- There is no error catalogue file: codes live in the specs and as literals, so the issue's "add it to the error catalogue" means the spec.
- The frontend calls none of the vocabulary endpoints, so it does not see this change and no full e2e run is needed.

Decisions the issue does not settle, all decided by the main agent on the engineer's delegation (unattended run):

- **D1 Where `practice` is.** On the items of the two lists only. Create, edit, import (R10, R11) and wordlist add answers keep their 12 properties: a list-only response record and a left join in the list query, the shared record unchanged. Reason: the issue asks for the list; undo is adding the field to the shared record.
- **D2 Changed requirements.** R2-S1, R4-S1 and R5-S1 fix the exact list shape, so R2, R4 and R5 are MODIFIED, copied whole from main: R2-S1 and R4-S1 gain `practice` (null there); R4-S1 and R5-S1 say "of an R1 response" instead of naming a student's list item, which now has `practice` (create has none). No scenario is added to them, so the IDs stay (precedent: live-lesson R12-S5, lesson-access R3-S5). Two existing test methods change with it, and become stricter.
- **D3 A batch with no pair.** With no pair in the request the pair with most entries is taken (learned ones count), ties by the newest entry, then `sourceLanguage`, then `translationLanguage`. A student with no entries gets null languages, `pairs: []`, `tasks: []` in both modes, never 409. `pairs` is in the same order. Reason: the issue's two readings of "a batch with no pair" are both fixed, and the answer is the same on every call.
- **D4 Languages of the request.** Both or none: with one missing or blank, 400 `INVALID_FORMAT` on the missing one; both blank is none. A value that is not two lower-case letters a-z is 400 `INVALID_FORMAT` on it. A well-formed pair with no entries of the student is 200 with the languages as asked, `tasks: []` and the student's `pairs`, in both modes, also for a student with no entries. Reason: no list of pairs has to be kept, and an empty pair is not an error.
- **D5 Order of the batch checks.** 401/403, 400, then tasks. With nothing to serve (no entries in the pair, or all learned) the answer is 200 with `tasks: []`, also for `CHOOSE` with fewer than 4 different translations. 409 `NOT_ENOUGH_ENTRIES` only when an entry of the pair is not learned and the pair has fewer than 4 different normalised translations (learned entries count). Reason: there is no task that would need distractors.
- **D6 `mode` and `size`.** `mode` missing or blank is `REQUIRED`, any value but exactly `CHOOSE` or `TYPE` is `INVALID_FORMAT` (query and body); a non-string `mode` in the body is `INVALID_TYPE`. `size` out of 1-20 is `INVALID_FORMAT`; not a number is `INVALID_TYPE`, as `size` of the list (list-paging R1).
- **D7 Order of the result checks.** 401/403, malformed id 404, body and field 400 (the same for an own, another's and an unknown id, so it tells nothing), 404, 409, then the comparison. This is the order of the create endpoints; PATCH checks the entry first only because it needs the stored entry. A 400, 404 or 409 changes no state.
- **D8 `answer`.** Measured as sent, 1-500 characters (Java string length, as R1); 500 is also the longest translation, so every stored text fits. NUL is `INVALID_FORMAT`. Unknown body properties are ignored.
- **D9 Order of tasks.** Group (1) by `createdAt` descending, groups (2) and (3) by the last practice ascending; ties by `id` ascending in database order.
- **D10 Entries with a lost source.** Entries whose course, lesson or item was deleted, closed or unassigned are practised like all others: the trainer uses the dictionary (R3: entries outlive the source), and the pair is stored on the entry.
- **D11 Streak and lifecycle.** The streak stops at 3: a right answer to a learned entry leaves streak 3 and learned. Practising does not change `updatedAt`. Deleting an entry deletes its state; the same word added again is new (`practice` null).
- **D12 Locks.** The result locks the entry row by id and student (404 when none) and only then writes the state in a separate statement computed in SQL. It takes no user or course lock. Edit and delete take the same single row, import and add take no lock on existing entries, user deletion cascades, so there is no cycle and no deadlock. The state is not read in the locking statement, where a joined row can be stale after the wait.
- **D13 Distractors.** Computed in Java on the pair's rows (at most 2000 per student): group by normalised translation, drop the group of the right one, take 3 random groups and one translation of each as stored, shuffle the 4. One SQL statement reads the student's entries with their state in serving order, so `pairs` and `tasks` agree; ids are not re-sorted in Java, whose UUID order differs.
- **D14 Testing random behaviour.** Every answer is checked for its invariants (4 options, the right one exactly once, distinct after normalisation, only of the pair), and variation over 50 requests (the right option at more than one position, more than one distractor set); a false failure has a chance below 1e-20.
- **D15 Two entries with one translation** ("big" and "large" / "большой"): a `TYPE` prompt accepts only the text of the asked entry. The issue rules out synonyms; `expected` shows the wanted word.
- **D16 Logging.** No log line is added. Request, task and response records that hold words redact `toString`.
- **D17 Test data beyond a scenario.** The tests of R6-S2 (an answer that needs the rule of the pair's other language, in both modes), R6-S7 (another student with a fourth translation) and R6-S8 (several rounds) hold more data than the GIVEN of the approved scenario, to catch an implementation that breaks R6. The approved spec text stays: R6 already says "for the entry's pair" and "in the pair", and no behaviour is added.
- **D18 Test changes after the code (tests gate again).** The assertions behind the 501 stubs ran for the first time with the code. (a) The helper of R6-S5 passed the raw body as `byte[]`, which RestAssured serialises to a JSON string, so every raw body was `MALFORMED_REQUEST`; it now passes the text as it is. No assertion changes. (b) Three gaps found by the slice reviews are closed with more data or assertions: R6-S7 has entries that share only one language of the pair (F6), R7-S4 has a tie that only `translationLanguage` decides (F7) and checks the tasks of the chosen pair (F8). The code gate review found one more: R7-S3 and R7-S5 send blank values (a single space), so that blank counts as missing (D4, D6). No THEN is changed or loosened, and the code did not change for them.

## Why

A student saves words but cannot train them. A small trainer on the own dictionary (choose out of four, type the word) makes the saved words useful and shows the student and the teacher which are learned.

## What Changes

- `GET /api/student/vocabulary/practice`: the next batch of one language pair (R7).
- `POST /api/student/vocabulary/{id}/practice`: the server checks one answer and updates the entry's learning state (R6).
- The items of the student's and the teacher's dictionary list get `practice` (R8).
- New table `vocabulary_practice` (migration V38): one row per practised entry, no answer text, no history.
- New error code 409 `NOT_ENOUGH_ENTRIES`.

## Out of scope

Spaced repetition, a timer or score, typo tolerance or synonyms, sessions stored on the server, practice by a teacher for a student, reset of the state, `practice` on create, edit, import and wordlist add answers, any frontend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `vocabulary`: three ADDED requirements, R6 (result and answer check), R7 (next batch), R8 (learning state on the lists). R2, R4 and R5 are MODIFIED only in the wording of one scenario each (D2).

## Impact

- Backend: the `vocabulary` package (a practice controller, service and repository, records, a list-item record and the list query); reuses `AnswerNormaliser` of `items`.
- API: two new endpoints and one new property on two lists.
- Database: migration V38. No new dependency, property or change of `infra/`.
- Logs, traces and metrics get no words, translations or answers.
