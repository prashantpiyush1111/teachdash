# Design: vocabulary-practice

## Context

See `proposal.md` (issue #576, decisions D1-D16). The `vocabulary` package serves entries over `vocabulary_entries` (V34):

- `VocabularyRepository.findPage` reads both lists (teacher: filtered by `teacher_id`); `SELECT_VIEW` is shared with `findView`, which answers create and edit.
- `VocabularyService.edit` locks the entry row (`findForUpdate`), `delete` is a plain `DELETE`.
- `AnswerNormaliser.forLanguages` (package `items.domain.normalise`) is the gap-fill comparison.
- `ApiTest` truncates all tables before each test and has a `MutableClock`.

## Goals / Non-Goals

**Goals:** R6, R7 and R8 with one new table and no change to `vocabulary_entries`.

**Non-Goals:** a frontend, a new dependency or property, stored batches or answers, any change of create, edit, import or wordlist add.

## Decisions

### D-1 Migration V38

`V38__vocabulary_practice.sql` (V37 is the newest on `main`; checked again before the merge, renumbered if taken):

```sql
create table vocabulary_practice (
    entry_id            uuid        primary key references vocabulary_entries (id) on delete cascade,
    streak              smallint    not null check (streak between 0 and 3),
    learned             boolean     not null,
    last_answer_correct boolean     not null,
    last_practised_at   timestamptz not null
);
```

No further index: every read goes from the student's entries (`vocabulary_entries_student_idx`) to the primary key. The cascade covers delete of an entry and, through it, of the student or teacher.

### D-2 Endpoints and records

A new `StudentVocabularyPracticeController` with `VocabularyPracticeService` and a `VocabularyPracticeRepository`. `GET .../vocabulary/practice` and `POST .../vocabulary/{id}/practice` clash with no existing mapping. Records in `api/dto`: the answer request `(mode, answer)`, the batch response, its pair and task (`options` omitted for `TYPE` by `@JsonInclude(NON_NULL)`), the result `(correct, expected, streak, learned)`. Records with words override `toString` without them. All 200 answers set `no-store`; errors carry it from the default security headers.

- GET parameters are read as strings and checked in the controller, collecting every error (`ApiException.fields`), as `TeacherVocabularyController.list` does: the two-language rule (D4) crosses parameters and must report together with `mode` and `size`.
- POST: `@PathVariable UUID id` is the first parameter, so a malformed id is 404 before the body is read (D7). The body record uses `@NotBlank @Pattern("CHOOSE|TYPE")` on `mode` and `@NotBlankText @Size(max = 500)` on `answer`; `StrictStringJsonConfig` and `NulRejectingJsonConfig` already give `INVALID_TYPE` and `INVALID_FORMAT`.

### D-3 Result: lock, then upsert

One transaction:

1. `select text, translation, source_language, translation_language from vocabulary_entries where id = :id and student_id = :studentId for update`; no row is 404.
2. For `CHOOSE`, read the translations of the student's pair, normalise, and require 4 different ones, else 409.
3. Compare: `n = normaliser.forLanguages(translationLanguage, sourceLanguage)`, `correct = n.normalise(answer).equals(n.normalise(expected))`.
4. Upsert, computed in SQL, with the clock time (milliseconds) taken after the lock:

```sql
insert into vocabulary_practice as p (entry_id, streak, learned, last_answer_correct, last_practised_at)
values (:id, case when :correct then 1 else 0 end, false, :correct, :now)
on conflict (entry_id) do update set
    streak = case when :correct then least(p.streak + 1, 3) else 0 end,
    learned = :correct and p.streak >= 2,
    last_answer_correct = :correct,
    last_practised_at = :now
returning streak, learned
```

**Locks (D12):** only the entry row, no user or course row. A parallel answer, edit or delete waits on that row; a delete that wins leaves no row to lock, so the answer is 404 and writes nothing, and a delete that waits removes the state by cascade. Import and add lock no existing entry, so there is no cycle.

**Trap:** do not left join `vocabulary_practice` into the `for update` statement. After waiting for the lock, PostgreSQL rechecks the locked row only; the joined state can be the old one. The state is read and written only by the later statement.

### D-4 Batch: one ordered read

One statement reads all entries of the student with their state, in serving order:

```sql
select e.id, e.text, e.translation, e.source_language, e.translation_language, e.created_at,
    coalesce(p.learned, false) as learned
from vocabulary_entries e
left join vocabulary_practice p on p.entry_id = e.id
where e.student_id = :studentId
order by case when p.entry_id is null then 0
              when not p.learned and not p.last_answer_correct then 1
              else 2 end,
    case when p.entry_id is null then e.created_at end desc,
    p.last_practised_at,
    e.id
```

From these rows Java computes `pairs` (total, learned; order by total, newest `createdAt`, source, translation), picks the pair and takes the first `size` rows of it that are not learned. One statement, so `pairs` and `tasks` agree. Java only filters; it never sorts by id, because `UUID.compareTo` compares signed longs and differs from the database order (D9). At most 2000 rows per student, so no paging.

### D-5 Distractors (D13)

A pure class in `vocabulary/domain`: normalise every translation of the pair once, group by the result (learned entries included), and if fewer than 4 groups exist and there is a task to serve, 409. For each task drop the group of its translation, take 3 random groups, one translation of each as stored, add the entry's own translation and shuffle. `java.util.Random` is enough: nothing here is a secret.

### D-6 `practice` on the lists (D1)

`findPage` gets its own column list with `p.streak, p.learned, p.last_practised_at` and `left join vocabulary_practice p on p.entry_id = e.id`; `SELECT_VIEW` for `findView` and `countFiltered` stay. The join is one to one, so paging, the window function and the order do not change. `list` returns the entry with a nullable practice state; both list endpoints map it to a list-only response record (the 12 properties and `practice`, always present, null when never practised). `VocabularyEntryResponse` is unchanged. The teacher filter on `teacher_id` already limits what the teacher sees.

### D-7 Tests

- Two existing test methods change with the MODIFIED scenarios (D2): `ListVocabularyTest.theListHasTheExactPropertiesAndTheTotal` and `TeacherListVocabularyTest.theListShowsTheStudentsAndTheTeachersOwnEntriesWithTheExactProperties`. Their items are checked against a new set `LIST_ITEM_PROPERTIES` (`ENTRY_PROPERTIES` plus `practice`) with `practice` null. `ENTRY_PROPERTIES` stays for create, edit, import and wordlist add. R5-S1's test needs no change.
- States and `last_practised_at` ties are set by inserting `vocabulary_practice` rows; `createdAt` ties by `insertEntry`. R7-S11 alone gets its states through the answer endpoint, so that the upsert is proven to store a wrong and a right answer, first and later.
- R6-S8 uses `Parallel`; R6-S10 captures the log output as item-wordlist R3-S11 does; R7-S8 checks invariants on each answer and variation over 50 requests (D14).
- The frontend calls none of these endpoints, so no full e2e run is needed.

### D-8 Privacy (D16)

No log line is added. No exception message is built from a text, translation or answer.

## Risks / Trade-offs

- [A batch normalises up to 2000 translations] Small strings, linear work; no cache.
- [An edit can change a text or translation under a learned state] The issue keeps the state on edit.
- [A teacher's edit between batch and answer] The answer is compared with the stored entry at the time of the answer; `expected` shows it.
- [A retried request counts twice] "Each call counts once" is the issue's rule.

## Migration Plan

Flyway adds an empty table; no backfill. Rollback of the code leaves the table unused.
