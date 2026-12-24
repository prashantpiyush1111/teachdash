# Design

## Context

See proposal.md, "Why". `ImportCropService.crop()` is `cut()` (which opens the page and runs `PageCropper`) and then
`MediaService.storeBytes`. Extraction calls `cut()` directly, inside `ExtractionPermits`, which already limits a teacher
to 2 running extractions.

## Goals / Non-Goals

**Goals:** one teacher holds at most 2 request threads in `crop()`; extraction is not touched in behaviour.

**Non-Goals:** fairness or a time bound at the cropper itself; a limit across instances.

## Decisions

### The counter

A new plain class `TeacherPlaces` in `imports/domain` (public, because `domain/extract` uses it; not a Spring bean). It
takes the maximum per teacher and the `Retry-After` seconds at construction. `acquire(teacherId)` returns a closeable
`Place` or throws `ApiException.rateLimited(seconds)` without waiting; `close()` gives the place back. It keeps today's
`ConcurrentHashMap` logic of `ExtractionPermits`, so a teacher with nothing running has no entry. A refused call takes
nothing and gives nothing back.

`ImportCropService` and `ExtractionPermits` each create their own instance with 2 and 30 as constants, so the two counts
are separate (D5, D7, D8). `ExtractionPermits` keeps its interface and order: the teacher's place, then one of all
without waiting; if there is none, the teacher's place is closed and the answer is 503.

A copy of the counting in the crop service was the alternative; rejected, because the counting is the part that is easy
to get wrong.

### Where the place is taken and given back

`crop()` becomes: `imports.requirePage(teacherId, importId, n)`, then try-with-resources on the place around `cut()`,
`media.storeBytes` and the existing log line. So the order is the one of D3, every outcome (value or exception) frees the
place, and the place is held until the image is stored (D2). `cut()` and `PageCropper` are unchanged, and a 429 writes no
log line (D9).

The bound is not in `cut()`: extraction calls it while it holds its own place, so it would count twice and R8 would
change. It is not in the controller either: the service already owns the order of the checks.

Extraction is unchanged because nothing on its path changes except where `ExtractionPermits` keeps its count. Proof:
the existing tests of content-import R8 and R18 pass without an edit, and R19-S4 shows that the two counts do not
affect each other.

### The page is looked up twice

`requirePage` runs before the limit, so a foreign or missing import is a 404 and never a 429; `openPage` inside `cut()`
looks the page up again. An import deleted between the two is a 404 as today, and the place is freed. An import deleted
after the page is opened still gives the image (R17-S8, unchanged). The cost is one more read per crop; extraction
already does the same. Passing the looked-up page into `cut()` was rejected: it changes the method extraction uses.

### How the scenarios are tested

- One held key at a time is enough in `BlockingImportStorageConfig`: A's two held crops are of the same import. It needs
  one addition, a way for a test to see that a page of a given key was opened while the gate is on another key. A crop of
  teacher B (R19-S1) and an extraction (R19-S4) wait at the cropper behind the two held crops, so they read nothing;
  the open of their page is the proof that the limit let them through. The test waits for the open or for the answer,
  whichever comes first, before it releases the gate. `reset()` also clears the new state.
- A call that should be answered while others are held is sent from another thread and waited for with a bound, so that
  in pass 1 (where it queues at the cropper or at the row lock) the test fails at its THEN step and does not hang.
- R19-S2 is deterministic: the test locks A's `users` row with `com.teachdash.answers.support.HeldLock` (already used
  by tests of other features) and waits until each crop is seen waiting behind that lock
  (`MediaService.insertWithinQuota`), so both are past the decoder before the third is posted. The test pool has 8
  connections; the lock, the two crops, the third request and the waiter query need at most 5.
- R19-S3 uses the test media limits (no raised limits) with `BlockingImportStorageConfig` and the existing
  `media/support/LeakyStorageConfig`, whose failing put gives the 500.
- R19-S4 extends `ImportExtractApiTest` (held provider) with `BlockingImportStorageConfig`, and crops a rectangle small
  enough for the test media limits.

### Pass 1 stubs

None: the tests use only the HTTP API and test support.

## Risks / Trade-offs

- [Many teachers together can still queue at the cropper, without a timeout] -> accepted (D6); each holds at most 2
  threads with crops.
- [One teacher can still fill both cropper places with 2 crops and, with 2 extractions, have 4 cuts in flight] -> the
  delay of others is bounded and not removed.
- [The counter is per application instance] -> accepted (D6), as for extractions; there is one instance.
- [A teacher's own third crop from a second tab is refused] -> the answer carries `Retry-After`.
- A client that disconnects does not interrupt the servlet thread, so the call ends and frees its place (inferred, not
  tested).

## Migration Plan

No Flyway migration, no new dependency, no new property. Rollback is a revert.

## Follow-up

#594 (open frontend issue) does not name the 429 in its error list; it gets a comment about it.
