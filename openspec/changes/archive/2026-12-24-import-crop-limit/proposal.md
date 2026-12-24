# Proposal

## Why

`POST /api/teacher/imports/{importId}/pages/{n}/crop` has no per-teacher bound (issue #912). The cropper runs 2 crops
at once for the whole application and makes further calls wait without a timeout, so one teacher who posts many crops
holds request threads and delays the crops and extractions of every other teacher.

## Clarifications

The decisions of the clarify step, as given.

- **D1** (decided by the main agent on the engineer's delegation): at most 2 crops in flight per teacher, as
  content-import R8; the third answers 429 `RATE_LIMITED` with `Retry-After` 30. Rejected: a bounded wait at the
  cropper (not fair between teachers, adds an error to two endpoints); both together (more than the issue names).
- **D2** (decided by the main agent on the engineer's delegation): the bound sits in `ImportCropService.crop()`, not in
  `cut()` or `PageCropper`, so extraction (R8, R18) stays unchanged, and that is proven. The place is held for the whole
  `crop()`, including storing the bytes.
- **D3** (decided by the main agent on the engineer's delegation): order: security, body 400, path 404, rect sum 400,
  own import and page 404 (`requirePage`), limit 429, page open 404 (missing bytes), then as today: header 422, 32 px
  400, pixels 422, media 413/409. A foreign or missing import never shows a 429.
- **D4** (decided by the main agent on the engineer's delegation): the place is given back after every outcome
  (try-with-resources), proven per failing outcome.
- **D5** (decided by the main agent on the engineer's delegation): the per-teacher counter is shared with
  `ExtractionPermits` only if its behaviour stays as it is; crops and extractions count separately.
- **D6** (decided by the main agent on the engineer's delegation): known limits, stated and not solved: many teachers
  together can still queue at the cropper; the counter is per application instance.
- **D7** (decided by the orchestrator in the unattended run): a small plain class in `imports/domain` holds the
  per-teacher count (maximum and `Retry-After` given at construction, a closeable place); `ExtractionPermits` and the
  crop limit each own a separate instance. `ExtractionPermits` keeps its order (teacher, then all; both or none) and its
  existing tests stay unchanged. Reason: the counting is the part that is easy to get wrong, and one copy is enough.
- **D8** (decided by the orchestrator in the unattended run): the limit of 2 and the 30 seconds are constants, as in
  `ExtractionPermits`; no new property.
- **D9** (decided by the orchestrator in the unattended run): a 429 of a crop writes no new log line; R17's log rule is
  unchanged.
- **D10** (decided by the orchestrator in the unattended run): the limit gets its own ADDED requirement content-import
  R19, and its scenarios are R19-S1 to R19-S4; R17 stays MODIFIED for the order only and keeps its answer shape.
  Reason: the rules of the limit do not fit R17 under 500 characters (spec critic, round 1). This deviates from the
  first plan (R17 MODIFIED only).

## Research

No research beyond the research of the issue, whose paths were checked on main a70560d51. Conclusion: the gap is real
(no per-teacher bound and no timeout on the crop path); a per-teacher bound of 2 in the crop service has the shape of
R8's limit and leaves extraction untouched; no frontend code calls the crop endpoint yet; no open PR touches
content-import. Not checked: how long a crop takes and the proxy timeouts.

## What Changes

- A teacher has at most 2 crops running; a further one is 429 `RATE_LIMITED` with `Retry-After` 30, after the 404 of
  the teacher's import and page and before the page is opened. Nothing is stored for it.
- A crop counts as running until its image is stored, and every outcome frees its place.
- Crops and extractions are counted separately; extraction behaves as before.

## Out of Scope

- A bound on the crops of all teachers together, a timeout or bounded wait at the cropper, a shared counter across
  application instances (D6).
- Removing the delay of other teachers: one teacher can still fill both cropper places with 2 crops and, with 2
  extractions, have 4 cuts in flight, so the delay of others is bounded and not removed.
- A new setting for the limit or the wait time (D8).
- Frontend: the error text for the new 429 belongs to #594, which gets a comment.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-import`: new R19 (at most 2 running crops of one teacher); R17 (saving a rectangle of a page as a library
  image) names the limit in the order of the checks. R8 and R18 do not change.

## Impact

- API: the crop endpoint can answer 429 `RATE_LIMITED` with `Retry-After`. No frontend code calls it yet.
- Backend: `imports/domain` (crop service, the new counter class), `imports/domain/extract/ExtractionPermits` (uses the
  counter, same behaviour).
- No migration, no new dependency, no new property, no deployment or secret change.
