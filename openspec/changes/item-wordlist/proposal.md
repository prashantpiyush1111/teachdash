# Proposal: item-wordlist

## Clarifications

Issue #435. The run is unattended; every gate and question is delegated to the main agent (the orchestrator acts for the main agent). The issue's Scope and Decisions are the engineer's written decisions and the main source of this change: the type `wordlist` is content-only and allowed in any course, an item has one `translationLanguage`, the pair of an entry is (course target language, the item's `translationLanguage`), the add is one transaction, and teacher scoping is tested at every level (items R1, R4; student-content R4). The migration number of the issue is stale; there is no migration (D6).

Research (two angles, done; agreed by the orchestrator, unattended; log `.agents/reports/item-wordlist/clarify.md`):

- **R-A, item type plumbing.** A new type is one `@Component` `ItemType<P>`, a payload record and an allowlist student view record; the registry finds it by itself; there are no media refs, so `LessonCopier` and the share copy need no change. `items.type` has only a non-blank check (V17), so no migration. `languages` holds any native language code; its `content` flag is only for course languages. Errors under `payload.words[0].word` come from `List<@Valid ...>`.
- **R-B, the vocabulary add path.** `VocabularyService.create` is single-entry and derives the pair from the course and the student, so it cannot take the item's pair; open PR #821 rewrites its tail and changes two repository signatures. The lock order of create (teacher row, student row, assignment, open lesson, item) and the cap under the student row lock are reused. A unique violation aborts a Postgres transaction, so a batch needs a pre-check or `on conflict do nothing`. Answer submit checks access (404) before the body (400).

Decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo. Engineer must look: D1, D2, D3, D4, D5.

- **D1 Code placement** (engineer must look). New files only, in the `vocabulary` package: a wordlist-add service and its own repository class with the insert and a batched view read; no edit of `VocabularyService.java` or `VocabularyRepository.java`, because #821 rewrites them. The controller sits in the student item route. Reason: zero conflict lines with #821. To undo, fold the new classes into `VocabularyService` after #821.
- **D2 Check order on the add endpoint** (engineer must look). 401 no session, 403 teacher or admin, 401 deactivated student, then 404 (course not assigned, teacher deactivated, lesson not open now, item not in the lesson, item not of the type `wordlist`), then 400 body, then 409 `TRANSLATION_NOT_APPLICABLE`, then 409 `VOCABULARY_LIMIT_REACHED`. Like answer submit: access before the body. To undo, move body validation first.
- **D3 Body errors** (engineer must look). Neither `words` nor `all`: 400 `REQUIRED` on `words`. Both: 400 `INVALID_FORMAT` on `all`. `all` other than `true`: 400 `INVALID_FORMAT` on `all`. `words` empty: `REQUIRED`; above 50: `TOO_LONG`, both on `words`. A word not equal (exact, case-sensitive) to a stored `word`: `INVALID_FORMAT` on `words[i]`. Unknown fields are rejected as the existing strict request parsing does.
- **D4 Duplicates** (engineer must look). A word is `DUPLICATE` (in `skipped`, not added) when the student already has an entry with the same pair (course target, item `translationLanguage`) under the rule of vocabulary R1 (case-insensitive, ё = е, no trim), or when an earlier word of the same add took that key (item rows with the same word: the first row is used; repeated words in the request: the first is used). Only non-duplicates count toward the cap: count plus entries to insert above 2000 is 409, nothing added.
- **D5 Entry pair and no MODIFIED requirement** (engineer must look). Source language is the course target language, translation language is the item's `translationLanguage` (it may differ from the student's native language). No requirement of another capability is modified: the pair rule of vocabulary R1 is about `POST /api/student/vocabulary`, which #821 edits. `TRANSLATION_NOT_APPLICABLE` is 409 when the course has no target language or the target equals the student's native language, as the issue says.
- **D6 No migration.** `items.type` has only a non-blank check (V17); entries are the table of vocabulary-entries.
- **D7 `translationLanguage`.** `@NotBlank @NativeLanguage`: REQUIRED or INVALID_FORMAT on `payload.translationLanguage`; any code of the `languages` table.
- **D8 Payload limits.** `words` 1-50 (empty or missing is `REQUIRED`, above 50 is `TOO_LONG`, as matching and sort); `word` 1-100, `translation` 1-200, blank per items R5.
- **D9 Same language.** An item `translationLanguage` equal to the course target language is not rejected (the issue allows any course).
- **D10 Student view.** A separate allowlist record, stored order; corrupt data throws `IllegalStateException` with no stored value.
- **D11 Entry fields and response.** text = word, translation = translation, context null, `addedBy` `STUDENT`, course, lesson and item set; 200 `{added: [entry as VocabularyEntryResponse], skipped: [{word, reason}]}` in request order (item order for `all`).
- **D12 Access tests.** Another teacher's add, edit or read of the item is 404 (items R1, R4); a student of another teacher, an unassigned course, a lesson not open and a deactivated teacher are 404 on the add; content is in `en` and `ru`.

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
