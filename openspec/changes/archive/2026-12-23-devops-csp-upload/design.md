# Design

## Context

`infra/Caddyfile` sets the CSP in the `(static)` snippet, imported by the `/assets/*` handle, the final `handle` and `handle_errors` for paths outside `/api/*`. `/api` responses do not get it. `@upload` matches only `POST /api/teacher/media`; `/api/*` gets `max_size 1MB`.

`POST /api/student/media` already exists (`MediaController`). Its limit is 10485760 bytes (`teachdash.media.answer-max-bytes`), and the multipart limit of 31522816 bytes is below the proxy's 32MB.

## Goals / Non-Goals

**Goals:** the edits of proposal "What Changes", proven on the local stack.

**Non-Goals:** as in the proposal, "Out of scope".

## Decisions

### CSP line

```
		Content-Security-Policy "default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; frame-src https://www.youtube-nocookie.com https://wordwall.net https://learningapps.org; media-src 'self' blob:; img-src 'self' blob:"
```

| Source | Needed for |
| --- | --- |
| `frame-src https://www.youtube-nocookie.com` | `/embed/<videoId>` |
| `frame-src https://wordwall.net` | `/embed/<embedId>` |
| `frame-src https://learningapps.org` | `/watch?app=<embedId>` |
| `media-src blob:` | playback of a student's recording before it is sent |
| `img-src blob:` | photo thumbnails before upload |

`media-src` and `img-src` replace the `default-src` fallback for their resource type, so `'self'` is repeated in both; without it the app's own media and images would be blocked. `frame-src` also replaces the fallback and lists no `'self'`: the app frames no page of its own, and I1 gives the list as it is. No `unsafe-inline`, no wildcard. `data:` stays blocked, as today.

The e2e fixtures that mount test pages copy the CSP of `GET /`, so they run under the new policy too. `[web-client/R8-S2]` in `frontend/e2e/contentRender.spec.ts` also holds the closed list `POLICY_DIRECTIVES` of the directives the policy may have; it gains exactly `frame-src`, `media-src` and `img-src`, and the rest of the test stays (D8).

### `Permissions-Policy` comment

Inside the `header` block of `(static)`, after the CSP line:

```
		# No Permissions-Policy on purpose: without it, microphone and camera are allowed for the
		# page's own origin (student recordings and photos) and not for cross-origin frames.
```

### `@upload` matcher

The comment above it stays as it is, since it holds for both routes:

```
	# Upload routes take large bodies (see also @importUpload). 32MB (decimal) is above the backend's
	# multipart limit, so the backend answers a too-large file in JSON.
	@upload {
		method POST
		path /api/teacher/media /api/student/media
	}
```

Alternative: a separate block for the student route, rejected (D3). The `handle @upload` block does not change.

### No migration, no dependency, no deployment step

No Flyway migration and no new dependency. The Caddyfile ships inside the frontend image, so the usual pipeline (`docs/deployment.md`) deploys it; `docs/deployment.md` does not change (D7). Rollback: revert the PR.

### UI design

UI design: none, nothing under `frontend/src` changes.

### Proofs

All on the local stack of this clone (`docker compose up --build --wait`, "the web port" of its `.env`). Accounts and files are made only in its local dev database, with the credentials of `infra/dev.env`. Uploads need a student who has a teacher, the session and the CSRF header. The 5 MB file must be a valid JPEG, PNG or WebM, since the backend checks the bytes.

| Proof | Expected |
| --- | --- |
| Before: 5 MB to `POST /api/student/media` on the stack built from `main`'s Caddyfile | bare 413 from the proxy, no JSON error code |
| `caddy validate --config /etc/caddy/Caddyfile` in the rebuilt `frontend` container | valid configuration |
| Headers of `/`, of an `/assets/*` file named in `index.html`, of a static 404 (`/assets/missing.js`) | each has the whole CSP line above |
| Headers of an `/api/*` response | no CSP of the `(static)` snippet |
| All the responses above | no `Permissions-Policy` |
| After: the same 5 MB upload | 201, `sizeBytes` equal to the file's size |
| 11 MB to `POST /api/student/media` | 413 JSON, `code` `FILE_TOO_LARGE`, `limitBytes` 10485760 |
| Valid JSON login body with one string longer than 1 MB to `POST /api/auth/login`, with the CSRF header | bare 413 from the proxy, no JSON error code |
| Teacher upload of a valid file over 1 MB to `POST /api/teacher/media` | 201 |
| `curl -sSIL` of `https://www.youtube-nocookie.com/embed/<id>`, `https://learningapps.org/watch?app=1`, `https://wordwall.net/` | recorded as returned; seen at drafting time: 200, 200 (no redirect to another host), 403 Cloudflare bot challenge |

The login body is valid JSON because a body that fails to parse early is answered by the backend with 400 before the proxy limit is reached.

The `curl` results are from this machine only (D2). The client is not disguised to get past the challenge.

The full Playwright suite on the 3 projects runs on the final code, and again in full after the test fix (D6, D8).

## Risks / Trade-offs

- [With two paths, Caddy might order `@upload` differently against `handle /api/*`] → the 201 of the 5 MB student upload and of the teacher upload over 1 MB show that both paths reach the 32MB block.
- [The student route now accepts up to 32MB at the proxy while its limit is 10 MB] → the backend rejects by `Content-Length` before it reads the body (`media-files`), and by size after.
- [A frame host is unreachable for some students] → every frame has a visible link to open the material in a new tab (issue #546); D2.
