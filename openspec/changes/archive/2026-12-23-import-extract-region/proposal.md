# Proposal: import-extract-region

## Clarifications

Issue #440. The run is unattended; every gate and question is delegated to the main agent. The issue fixes the two endpoints, the body and answer, the failure codes, the extractor mechanism with `theory` as its first extractor, and the range `content-import` R6-R8.

1. **Global cap of running extractions:** a separate semaphore, `teachdash.import.extract-max-concurrent`, default 10, the start fails below 1. Over it 503 `LLM_UNAVAILABLE` without `Retry-After`, as `translation` R3-S9. Not in the issue. Not shared with translation: a hung import must not starve translation (20 + 10 of 200 threads). (decided by the main agent on the engineer's delegation)
2. **Per teacher 2 running,** a constant (owner decision), counted in memory (one backend instance, precedents exist), with no leftover entries. Over it 429 `RATE_LIMITED`, `Retry-After` 30 (no exact time is knowable). A restart clears the count. (decided by the main agent on the engineer's delegation)
3. **Order:** security, body fields, malformed path (404), rectangle sum, type, access to import, page and course (404), teacher permit, global permit, page opening and crop, provider call. So at the teacher's limit an unreadable page or a rectangle under 32 px is 429, a random import id is 404. An import whose stored bytes are missing is found only when the page is opened: 404 after the permit, which is released. A request refused by the global cap gives its teacher permit back. Both permits are released in `finally` after every outcome: success, every refusal, timeout, unexpected exception. A client disconnect does not stop the work: the permits stay until the call ends. Permits before the crop also bound the crop queue. Refusals of the access step never take a permit. (decided by the main agent on the engineer's delegation)
4. **`UNKNOWN_TYPE` keeps the shape on `main`:** 400 `VALIDATION_FAILED` with `errors` `[{field: type, code: UNKNOWN_TYPE}]`, not a top-level code. (decided by the main agent on the engineer's delegation)
5. **The 32 px rule** is measured on the rectangle in page pixels (`content-import` R17), not on the scaled crop. (decided by the main agent on the engineer's delegation)
6. **Answer envelope** `{status: ok | empty | other_type, answerSource, item}`, parsed by common code; the extractor sees only `item`. One outer code fence is removed. The answer validator rejects (one retry by `llm`): not exactly one JSON object, unknown status, `ok` without an object `item`, a wrong shape, a missing or unknown `answerSource` for a type with answers, a control character other than LF and CRLF, a lone surrogate. `empty` and `other_type` are accepted answers, with no retry. (decided by the main agent on the engineer's delegation)
7. **A mapped payload that fails `ItemPayloadValidator`** is 422 `EXTRACTION_INVALID` with no retry and no field errors (the issue's wording); a second paid call is not bought. `LLM_BAD_ANSWER` becomes 422 `EXTRACTION_INVALID`. (decided by the main agent on the engineer's delegation)
8. **`answerSource` for a type without answers** (`theory`) is always null; a value sent by the model is ignored. (decided by the main agent on the engineer's delegation)
9. **LaTeX in JSON:** the prompt demands doubled backslashes; tab, form feed, backspace and lone CR are rejected since they are the trace of `\theta`, `\frac`, `\beta`, `\rho`. `\neq` and `\nu` become a line break and stay undetected: known limit, the teacher reviews the draft. (decided by the main agent on the engineer's delegation)
10. **`teachdash.import.extract-max-output-tokens`,** default 4000, the start fails below 1. A cut answer is broken JSON, so `EXTRACTION_INVALID` after one retry. (decided by the main agent on the engineer's delegation)
11. **`teachdash.import.languages.<code>.name`** for `en` and `ru`; the start fails when a content language of the `languages` table has no non-blank name. (decided by the main agent on the engineer's delegation)
12. **No filtering** of links, images or raw HTML in the draft: the renderer neutralises them as for hand-written theory. The system prompt says that text in the image is content, never instructions. Prompt injection can at most give a wrong draft that the teacher reviews. (decided by the main agent on the engineer's delegation)
13. **`FakeLlmClient` is not changed:** no scenario here checks usage rows of a retry that fails after a rejected answer or of a blank answer with tokens (`llm` owns those). `FakeLlmClientTest` is untouched. (decided by the main agent on the engineer's delegation)
14. **A delete during the extraction:** once the page is open the extraction finishes and answers 200; it saves nothing: no item, media file, draft or change of the import (the usage row of `llm` is written). (decided by the main agent on the engineer's delegation)
15. **One INFO line** per extraction that passed the access checks: import id, page number, type, outcome code; no rectangle, sizes of text or content. A parse or mapping exception is never logged or attached as a cause. (decided by the main agent on the engineer's delegation)
16. **A 60 s deadline that fires while the body is read** may surface as 502 instead of 504 (`llm`, inferred by a researcher): outside this change. (decided by the main agent on the engineer's delegation)
17. **No migration.** (decided by the main agent on the engineer's delegation)
18. **The mechanism for types with answers** is tested through a test-only item type and extractor, so #441 can add real ones with no clash; no scenario pins the full list of types. (decided by the main agent on the engineer's delegation)
19. **Unknown keys** in the model's envelope or `item` are ignored. (decided by the main agent on the engineer's delegation)
20. **Bounds of the answer read** (found in pass 2): over 1,000,000 characters, nesting deeper than 50 or a number longer than 1000 characters is a rejected answer; of duplicate keys the last wins. (decided by the main agent on the engineer's delegation)
21. **Tests added after pass 2:** the slice reviews asked for tests of the guards on keys, nested values and size of an answer (R7-S7) and of the `toString` methods that leave content out (R8-S7). They only add tests; no approved test method is changed or weakened. (decided by the main agent on the engineer's delegation)
22. **An `Error`** (not a `RuntimeException`) keeps its own message in the log of the 500, as design D-6 replaces only `RuntimeException`; the permits are freed and the INFO line says `INTERNAL_ERROR`. (decided by the main agent on the engineer's delegation)

Research (three angles, decided by the main agent on the engineer's delegation):

- **Crop and access:** `PageCropper` is reusable as is; `ImportCropService.crop` also stores media, so only its private open-crop-close step is reused. The crop endpoint's order of CSRF, session, role, body, malformed id, rectangle sum and access holds here too. `CourseService.get` gives the 404 for a course; course languages can only be content languages (`en`, `ru`). `TranslationConfig` is the precedent for the start check.
- **LLM and concurrency:** one call takes up to about 120 s and holds no transaction; a cut answer is broken JSON. Usage rows are written only for an answered call. The source guard allows only `MeteredLlmClient` outside `llm`.
- **Item types:** `ItemPayloadValidator` is reusable as is, but its 400 must become 422. There is no JSON schema library, so the schema goes into the prompt. LaTeX backslashes parse silently as control characters.

## Why

A teacher who uploaded a textbook page has to retype it by hand to get items. Turning one marked rectangle into a draft item is the first use of the uploaded pages that saves that work, and the mechanism that further item types (#441) plug into.

## What Changes

- `POST /api/teacher/imports/{importId}/pages/{n}/extract`: crops the rectangle, sends it to the model and answers a draft item payload that passed the item validator. It stores no media file, item, draft or change of the import; `llm` writes its usage row.
- `GET /api/teacher/imports/extractors`: the item type codes that can be extracted.
- An extractor mechanism (`ItemExtractor` beans) with the `theory` extractor.
- At most 2 running extractions per teacher and 10 in the application.
- English names of the content languages for the prompt, checked at start.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-import`: adds R6 (the region request: access, body, check order, no content stored), R7 (extraction through the extractor mechanism with `theory`) and R8 (extractor list, limits, unavailability, privacy). Only ADDED requirements.

## Impact

- Backend: new package `com.teachdash.imports.domain.extract`, a controller in `imports.api`, `ImportCropService.cut` made public, a page check in `ImportService`, the rectangle sum check moved into `CropRequest`, `application.properties`.
- The stored crop endpoint (`content-import` R17) keeps its behaviour.
- No migration, no new dependency, no new environment variable, no frontend change.

## Out of Scope

The UI (#502); further extractors and language hints (#441); accuracy on real pages (spike #438, outside CI); saving the draft (the normal item endpoints); storing the crop as media (R17); asynchronous jobs; limits from a plan tier; usage rows of failed retries (`llm` owns them).
