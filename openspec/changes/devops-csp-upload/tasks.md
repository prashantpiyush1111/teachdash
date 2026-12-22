# Tasks

Tooling change (`skip_specs: true`): no failing tests section and no test review stop. Each task says how its part is proven; the results go to the PR block "Proofs". Expected results are in design "Proofs". Take the "before" upload of task 2.1 first, before the edits of section 1 and before any rebuild with them.

## 1. Caddyfile and policy test

- [x] 1.1 In `(static)`, extend the CSP line and add the `Permissions-Policy` comment, as design "CSP line" and "`Permissions-Policy` comment" say. Proven by: the diff equals the design text; tasks 2.2 and 2.3.
- [x] 1.2 Add `/api/student/media` to the `@upload` path, as design "`@upload` matcher" says. Proven by: the diff equals the design text; tasks 2.4 and 2.5.
- [ ] 1.3 Add `frame-src`, `media-src` and `img-src` to `POLICY_DIRECTIVES` in `frontend/e2e/contentRender.spec.ts`; change nothing else in the test (proposal D8). Proven by: `[web-client/R8-S2]` passing on the 3 projects and the report of a fresh `reviewer` on the test diff.

## 2. Proofs on the local stack

- [x] 2.1 Before the rebuild, on the stack built with `main`'s Caddyfile (`docker compose up --build --wait`), send a valid 5 MB file to `POST /api/student/media` through the web port. Proven by: the recorded status (bare 413) and body.
- [x] 2.2 Rebuild with the edits (`docker compose up --build --wait`) and run `caddy validate` in the `frontend` container. Proven by: the command and its output.
- [x] 2.3 Compare the full CSP header on `/`, an `/assets/*` file and a static 404; check that an `/api/*` response has no CSP from the static snippet and that no response has `Permissions-Policy`. Proven by: the recorded headers.
- [x] 2.4 Send the same 5 MB file again, then an 11 MB file, to `POST /api/student/media`. Proven by: 201 with `sizeBytes` equal to the file's size; 413 JSON `FILE_TOO_LARGE` with `limitBytes` 10485760.
- [x] 2.5 Send a valid JSON login body with one string longer than 1 MB to `POST /api/auth/login` and a valid file over 1 MB to `POST /api/teacher/media`. Proven by: a bare 413 for the first, 201 for the second.
- [x] 2.6 Run `curl -sSIL` once per frame host. Proven by: the recorded results, with the Wordwall challenge stated as it is.

## 3. Full suite

- [ ] 3.1 The `test-runner` runs the full Playwright suite on the 3 projects (`desktop-chromium`, `phone-chrome`, `phone-safari`) on the final code. Proven by: its summary with the counts.

## 4. Proofs block

- [ ] 4.1 Write the PR block "Proofs" (`scripts/flow/pr-block proofs <file>`) with the results of sections 2 and 3, and that the `curl` results are from this machine only. Proven by: the block in the PR.

## Workflow follow-up

- [ ] Code review gate
- [ ] Archive the change in the same PR
- [ ] Mark the PR ready for the final code owner review
