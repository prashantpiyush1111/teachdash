# Proposal

## Clarifications

Issue #546. From the issue, final:

- I1. The CSP of the `(static)` snippet gains `frame-src https://www.youtube-nocookie.com https://wordwall.net https://learningapps.org`, `media-src 'self' blob:` and `img-src 'self' blob:`. Every other directive stays. No `unsafe-inline`, no wildcard.
- I2. The `@upload` path becomes `/api/teacher/media /api/student/media` (POST only, 32MB). Every other `/api/*` route keeps 1MB; `POST /api/teacher/imports` keeps its own 32MB block.
- I3. `Permissions-Policy` stays unset; a Caddyfile comment says so and why.
- I4. `skip_specs: true`. Proofs: `caddy validate`, response headers from the local compose stack, a 5 MB upload through `POST /api/student/media` that reaches the backend, `curl -I` per frame host in the PR block "Proofs".

Each of the following was decided by the main agent on the engineer's delegation (2026-12-22, unattended run):

- D1. **For the engineer to look at.** `skip_specs` is kept although `openspec/workflow.md` ("Tooling changes") excludes a Caddy change that alters a header or a limit a user sees. Reason: the issue decides it explicitly, and no spec text becomes false. `web-client` R8 requires a CSP with `default-src 'self'` and `frame-ancestors 'none'`, no `unsafe-inline`, and no new `style-src` or `font-src` (all still true). `media-files` already specifies `POST /api/student/media` with a JSON 413 `FILE_TOO_LARGE`, which today's 1MB proxy cap prevents, so the change brings the stack in line with it. The new sources are not stated in a spec; the frontend issues that use them (#475, #547, #479, #480) carry the scenarios. Undo: a later MODIFIED `web-client` R8 delta.
- D2. **For the engineer to look at.** Constitution section 10: Wordwall and LearningApps are exercise frames, not video hosts, so "YouTube is the only embedded video host" is not contradicted. The section's check of access from both Russia and the EU cannot be made from this machine: the recorded `curl -I` is from this machine only. The issue keeps a slow or blocked host in the list. Undo: remove a host from `frame-src`.
- D3. The student route joins the existing `@upload` matcher, not a new block. Reason (routine): it needs the same rule. Undo: revert.
- D4. Extra proofs beyond the issue: the 5 MB upload before (bare 413 on `main`) and after; an 11 MB student upload gives the backend's JSON 413 `FILE_TOO_LARGE` with `limitBytes` 10485760; a body over 1 MB to another `/api/*` route still gets the proxy's bare 413. Reason: they prove the whole of I2 cheaply. Undo: nothing to undo.
- D5. No new permanent automated test. Reason: the issue names the proofs, and a frontend scenario would need a spec; `skeleton.spec.ts` keeps covering `web-client` R8. Undo: add an e2e test later.
- D6. The full Playwright suite on the 3 projects runs once on the final code through the `test-runner`. Reason: the header is visible to the frontend. Undo: nothing to undo.
- D7. `docs/deployment.md` does not change. Reason: it describes neither the CSP nor body limits, and no variable or deployment step changes. Undo: add a paragraph later.

Spec critic round 1 (same delegation, routine) led to naming a valid JSON body for the 1 MB login proof.

Research angles: the main agent, on the same delegation, agreed none were needed (small change, the issue has the contract and the facts were checked directly on `main` 1f19a6ec).

## Why

The proxy blocks what coming frontend changes need: the CSP blocks frames of YouTube, Wordwall and LearningApps and the blob URLs of recording playback and photo thumbnails, and a student upload over 1 MB gets a bare 413 from Caddy before it reaches the backend.

## What Changes

All in `infra/Caddyfile`:

- The static pages' CSP allows frames from the three hosts, and `'self'` and `blob:` for media and images.
- `POST /api/student/media` gets the 32MB body limit of the teacher media upload, so the backend answers a too-large file in JSON.
- A comment says why `Permissions-Policy` is not set.

## Capabilities

### New Capabilities

None. This is a tooling change with `skip_specs: true` (D1).

### Modified Capabilities

None.

## Impact

- `infra/Caddyfile`, which is copied into the frontend image (`frontend/Dockerfile`).
- No backend or frontend code, API, migration, variable or new dependency.
- The frontend issues #475, #547, #479 and #480 depend on this change.

Known limits:

- `curl` does not show that a frame loads. `https://wordwall.net/` answers 403 with a Cloudflare bot challenge: the host answers, nothing more is proven (D2).
- Access from Russia and the EU is not checked (D2).

## Out of scope

- Using the new sources in the frontend (#475, #547, #479, #480).
- Setting `Permissions-Policy` (I3).
- Spec deltas and new automated tests (D1, D5).
- Body limits of other routes and the backend's own limits.
