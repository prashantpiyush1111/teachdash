# Proposal: item-wordlist

## Clarifications

Issue #435. The run is unattended; every gate and question is delegated to the main agent (the orchestrator acts for the main agent). The issue's Scope and Decisions are the engineer's written decisions and the main source of this change: the type `wordlist` is content-only and allowed in any course, an item has one `translationLanguage`, the pair of an entry is (course target language, the item's `translationLanguage`), the add is one transaction, and teacher scoping is tested at every level (items R1, R4; student-content R4). The migration number of the issue is stale; there is no migration (D6).

Research (two angles, done; agreed by the orchestrator, unattended; log `.agents/reports/item-wordlist/clarify.md`):

- **R-A, item type plumbing.** A new type is one `@Component` `ItemType<P>`, a payload record and an allowlist student view record; the registry finds it by itself; there are no media refs, so `LessonCopier` and the share copy need no change. `items.type` has only a non-blank check (V17), so no migration. `languages` holds any native language code; its `content` flag is only for course languages. Errors under `payload.words[0].word` come from `List<@Valid ...>`.
- **R-B, the vocabulary add path.** `VocabularyService.create` is single-entry and derives the pair from the course and the student, so it cannot take the item's pair; open PR #821 rewrites its tail and changes two repository signatures. The lock order of create (teacher row, student row, assignment, open lesson, item) and the cap under the student row lock are reused. A unique violation aborts a Postgres transaction, so a batch needs a pre-check or `on conflict do nothing`. Answer submit checks access (404) before the body (400).

Decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo. Engineer must look: D1, D2, D3, D4, D5.

- **D1 Code placement** (engineer must look). New files only, in the `vocabulary` package by layer (constitution section 3): a wordlist-add service in `vocabulary.domain` and its own repository class in `vocabulary.persistence` with the insert and a batched view read, the controller and records in `vocabulary.api`; no edit of `VocabularyService.java` or `VocabularyRepository.java`, because #821 rewrites them. The controller sits in the student item route. Reason: zero conflict lines with #821. To undo, fold the new classes into `VocabularyService` after #821.
- **D2 Check order on the add endpoint** (engineer must look). 401 no session, 403 teacher or admin, 401 deactivated student, then 404 (course not assigned, teacher deactivated, lesson not open now, item not in the lesson, item not of the type `wordlist`), then 400 body, then 409 `TRANSLATION_NOT_APPLICABLE`, then 409 `VOCABULARY_LIMIT_REACHED`. Like answer submit: access before the body, and the body is read as raw text and parsed only after the access checks (D15). To undo, move body validation first.
- **D3 Body errors** (engineer must look). `null` for `words` or `all` equals absent. Neither `words` nor `all`: 400 `REQUIRED` on `words`. Both present (`words` of any value, also `[]`, and `all`): 400 `INVALID_FORMAT` on `all`. `all` other than the boolean `true` (`false`, `"true"`, a number): `INVALID_FORMAT` on `all`. `words` not an array: `INVALID_FORMAT` on `words`; an element that is `null` or not a string: `INVALID_FORMAT` on `words[i]`. `words` empty: `REQUIRED`; above 50: `TOO_LONG`, both on `words`, reported alone without element errors (D18). A word not equal (exact, case-sensitive) to a stored `word`: `INVALID_FORMAT` on `words[i]`. Unknown top-level fields are ignored, as the vocabulary student requests do (D17).
- **D4 Duplicates** (engineer must look). A word is `DUPLICATE` (in `skipped`, not added) when the student already has an entry with the same pair (course target, item `translationLanguage`) under the rule of vocabulary R1 (case-insensitive, ё = е, no trim), or when an earlier word of the same add took that key (item rows with the same word: the first row is used; repeated words in the request: the first is used). Only non-duplicates count toward the cap: count plus entries to insert above 2000 is 409, nothing added.
- **D5 Entry pair and no MODIFIED requirement** (engineer must look). Source language is the course target language, translation language is the item's `translationLanguage` (it may differ from the student's native language). No requirement of another capability is modified: the pair rule of vocabulary R1 is about `POST /api/student/vocabulary`, which #821 edits. `TRANSLATION_NOT_APPLICABLE` is 409 when the course has no target language or the target equals the student's native language, as the issue says, and also in the case of D13.
- **D6 No migration.** `items.type` has only a non-blank check (V17); entries are the table of vocabulary-entries.
- **D7 `translationLanguage`.** `@NotBlank @NativeLanguage`: REQUIRED or INVALID_FORMAT on `payload.translationLanguage`; any code of the `languages` table.
- **D8 Payload limits.** `words` 1-50 (empty or missing is `REQUIRED`, above 50 is `TOO_LONG`, as matching and sort); `word` 1-100, `translation` 1-200, blank per items R5.
- **D9 Same language.** An item `translationLanguage` equal to the course target language is not rejected (the issue allows any course).
- **D10 Student view.** A separate allowlist record, stored order; corrupt data throws `IllegalStateException` with no stored value.
- **D11 Entry fields and response.** text = word, translation = translation, context null, `addedBy` `STUDENT`, course, lesson and item set; 200 `{added: [entry as VocabularyEntryResponse], skipped: [{word, reason}]}` in request order (item order for `all`).
- **D12 Access tests.** Another teacher's add, edit or read of the item is 404 (items R1, R4); a student of another teacher, an unassigned course, a lesson not open and a deactivated teacher are 404 on the add; content is in `en` and `ru`.

Decided after spec-critic round 1 (`.agents/reports/item-wordlist/spec-critic-1.md`), by the main agent on the engineer's delegation (unattended run). Engineer must look: D13, D14, D15.

- **D13 Language rule** (engineer must look; F5, Q1). `TRANSLATION_NOT_APPLICABLE` keeps the issue's rule (no course target language, or target equal to the student's native language) and also applies when the item's `translationLanguage` equals the course target language: a same-language entry is meaningless, and rejecting is easier to loosen later than cleaning stored entries. D9 stays: such an item can still be created. Scenarios for all three cases (R3-S5) and for creating the item (R1-S3).
- **D14 Vocabulary spec not modified** (engineer must look; F6, Q2). No MODIFIED vocabulary delta, because open PR #821 edits that spec. R3 states that these entries take the item's pair, unlike vocabulary R1's create; design D-4 records that the vocabulary Purpose sentence (translation into the student's native language) describes the create path of vocabulary R1.
- **D15 Body after access** (engineer must look; F3). The body is read as raw text and parsed only after the access checks, as answers R2-S10: a broken, trailing-token or empty body to a hidden item is 404; to an accessible item it is 400 `MALFORMED_REQUEST` with no `errors`. Scenario R3-S13.
- **D16 Null and unknown in payload rows** (F1). `words` elements are `@NotNull`: a null row is 400 `REQUIRED` on `payload.words[i]`. An unknown property inside a word row is 400 `UNKNOWN_FIELD` on `payload`, as the strict payload mapper gives for the payload. Scenario R1-S9.
- **D17 Add body shape** (F2, F4). Unknown top-level fields are ignored (there is no strict top-level parsing in the repo); the other body rules are in D3. Scenarios R3-S4 and R3-S12.
- **D18 Count error alone** (F8). A `words` count error (empty `REQUIRED`, above 50 `TOO_LONG`) is reported alone, without element errors. Scenario R3-S4.
- **D19 Test wording** (F9, F10, F11). R3-S8 is worded as what it proves: a 409 over the cap adds nothing; the single transaction is in design D-2. R3-S10 deactivates the teacher through the admin path and adds another teacher's item id with the student's own course and lesson ids. `added` and `skipped` follow request order (`words`) or item order (`all`).
- **D20 Placement and the main specs** (F7, F12). student-content R3-S4 is not modified: design D-4 says the wordlist student view is covered by item-wordlist R2. Design D-2 names the layers and the reused repository methods, and the two #821 signatures that are not called.
- **D21 R3-S8 test snapshot** (engineer must look; changed approved test, decided by the main agent's orchestrator on the engineer's delegation). The approved `WordlistAddAllOrNothingTest` R3-S8 read the stored texts after its second post had added n1, so it failed against correct code (reviewer-4 confirmed). The snapshot is now taken right after the first post, next to `afterAll`; every assertion and the THEN are unchanged. Undo: revert the test commit. In the same commit R2-S4 gets two more cases, a null row and a null translation (reviewer-3 F2), which D-1 already names.

## Why

A teacher puts the words of a lesson, with translations, into one item; the student reads them and, with one click, keeps the ones they want in their own dictionary (#433) without typing, in the language pair the teacher chose.

## What changes

- New item type `wordlist` with the payload `{translationLanguage, words: [{word, translation}]}` and its validator, added, edited, listed, moved, deleted and copied through the existing item endpoints (R1).
- The student lesson read shows the item as stored, in stored order, nothing hidden (R2).
- New endpoint `POST /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/vocabulary` adds selected or all words to the student's dictionary in one transaction; duplicates are skipped, the cap and a course without a usable language pair are 409 (R3).

## Out of scope

- Translations per native language, machine translation, audio (the issue).
- Any frontend, including hiding the type in courses without a target language (#500).
- Changing `VocabularyService` or the `vocabulary` spec (#821 edits them); teacher access to entries (#434).
- A migration.

## Capabilities

- New: `item-wordlist` (R1 payload and validator, R2 student view, R3 add to the dictionary). Backend only, one layer, 3 requirements.
- Modified: none.

## Impact

- Backend: new package `com.teachdash.items.domain.wordlist` (type, payload, student view); new classes in `com.teachdash.vocabulary` (add service, repository, request and response records) and the controller route; no new dependency, no migration, no new property (the cap is `teachdash.vocabulary.max-per-student`).
- API: one new endpoint; the existing item and student lesson endpoints gain a type.
- Logs, traces and metrics carry ids, counts and outcomes only, never the words or translations (constitution section 5).
