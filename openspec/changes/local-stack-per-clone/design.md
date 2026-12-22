# Design

## Context

See `proposal.md` for the decisions (G1-G4, D1-D11).

- Literals today: `name: teachdash` at `compose.yaml:1` and `infra/docker-compose.yml:1`; host ports `127.0.0.1:5432`, `8080`, `1025`, `8025`, `8081` in `infra/docker-compose.dev.yml`; `baseURL: 'http://localhost:8081'` at `frontend/playwright.config.ts:13`; the proxy `'^/api/': 'http://localhost:8080'` at `frontend/vite.config.ts:15`; port 8081 in `.agents/roles/test-runner.md:13`, `.agents/roles/frontend-implementer.md:62`, `.agents/zshots.md:5`; ports in `README.md:21,32-39,49` and `docs/deployment.md:44`.
- `compose.yaml` includes `infra/docker-compose.yml` and `infra/docker-compose.dev.yml` and sets `env_file: infra/dev.env` (`compose.yaml:7`).
- CI runs `docker compose -f compose.yaml -f infra/docker-compose.ci.yml up --build --wait` (`.github/workflows/ci.yml:241`) and the e2e step with no env (`ci.yml:271`), so the defaults reach CI unchanged.
- Volumes `pgdata`, `media`, `imports` and the default network are project-scoped; built images are `<project>-<service>`; there is no `container_name` and no fixed network. A project name alone therefore separates containers, volumes, network and images.
- `APP_BASE_URL` is `${APP_BASE_URL:?...}` at `infra/docker-compose.yml:27` and is read by `@Value` in `PasswordLinkService`, `MailDeliveryGuard`, `TeacherJoinLinkService` and `ShareLinkService`.
- `frontend/e2e/accounts.ts` has a private `parseEnvFile` (line 17) used by `adminCredentials()` for the root `.env` then `infra/dev.env`. The e2e mail and join-link tests use `linkPath()` (line 115), so only the path of a link matters.
- Constitution sections read: §2 Testing, §3 Architecture, §5 Observability, §7 Simplicity, §8 Multiple teachers, §9 Subjects and languages, §10 Access from Russia and the EU. None applies to the behaviour: the change touches no product code, no data, no language, no network exposure beyond what exists. §10 and `docs/deployment.md:40`: the loopback binding is kept.

## Goals / Non-Goals

**Goals:**

- Two clones on one machine run their own stack and the full Playwright suite at the same time, without editing a tracked file.
- With nothing set, the project name, ports and URLs are as today.

**Non-Goals:** the Out of Scope list of `proposal.md`.

## Decisions

### Setting location and precedence (D1, D2, D3)

The setting is a set of environment variables read by Compose: `COMPOSE_PROJECT_NAME` and `TEACHDASH_DB_PORT`, `TEACHDASH_BACKEND_PORT`, `TEACHDASH_SMTP_PORT`, `TEACHDASH_MAIL_UI_PORT`, `TEACHDASH_WEB_PORT`. Precedence, measured on Compose v2.40.3: shell, then the root `.env`, then `infra/dev.env` (for interpolation inside the included files); for the project name `-p` beats both, then `COMPOSE_PROJECT_NAME`, then `name:`. The ports use `${VAR:-default}` in the `ports:` entries of `infra/docker-compose.dev.yml` only, with the `127.0.0.1` prefix and the container port kept. Alternatives not taken: a new per-clone file (the root `.env` already exists and is ignored); a compose override file (more files for the same effect).

### APP_BASE_URL by pairing, not by compose (D4)

A compose `environment: APP_BASE_URL: ${APP_BASE_URL:-http://localhost:${TEACHDASH_WEB_PORT:-8081}}` would make the URL follow the web port, but an `environment:` entry beats the `env_file` value even when the variable is unset. It would replace today's `infra/dev.env` value (which this change must not read or edit blind) and break the documented Vite override in a root `.env` (`README.md:35`). So a clone that changes the web port sets `APP_BASE_URL=http://localhost:<web port>` next to it; the README shows both lines together. The e2e tests keep only link paths, and `MailDeliveryGuard` accepts `http://localhost:<port>`. Trade-off: a clone that sets the web port and forgets `APP_BASE_URL` gets mail links to the default port; the tests still pass, a person opening a link would hit the other stack. Listed in "Engineer must look". Undo: add the compose line later.

### Playwright and Vite read the same keys (D5, D6)

`playwright.config.ts` takes the port from `process.env.TEACHDASH_WEB_PORT`, else from the root `.env` (parsed with the existing `parseEnvFile`, exported or moved into a small helper outside `frontend/src`), else 8081, and builds `http://localhost:<port>`. It never reads `infra/dev.env`. Nothing else in `frontend/e2e/` needs a change except the two hint texts in `global-setup.ts`, which also name `TEACHDASH_WEB_PORT`. `vite.config.ts` does the same for `TEACHDASH_BACKEND_PORT` and the proxy target. An invalid value (not a number) fails with a clear message rather than falling back silently.

### Role files and docs (D7, D8)

Three role and capture docs get a minimal wording change (G1). The README section and the corrected `docs/deployment.md:50` sentence follow D8. The sentence is corrected only if the code-phase proof confirms that a root `.env` beats the include's `env_file`.

### Proof output (D9, D10)

No proof prints a full `docker compose config`, any env file or any value from one; only the project name and the published ports are printed (D9). A stack this run did not start is never stopped; a busy default port is reported (D10).

### Proof plan (D11)

Open, to be decided at the spec gate. Every option also includes: the default case (nothing set: project name `teachdash`, the same published ports as `main` via the D9 `jq` command, the suite passes on 8081) and one mail or join-link e2e test passing on the non-default port.

- P1 (recommended, pending the main agent's decision): in the code phase a second checkout made with `git worktree add --detach <session scratchpad>/<name> <branch head>` outside the working folder. `infra/dev.env` is tracked in git, so no env file is copied. The worktree gets only a new root `.env` with `COMPOSE_PROJECT_NAME`, the five ports and `APP_BASE_URL` (non-secret values written fresh, not copied), runs `npm ci` and its own stack. Both stacks run together, `docker compose ps` in each shows only its own containers, and the full 3-project suite runs in both at the same time. Afterwards its stack is brought down with `-v` and the worktree is removed (`git worktree remove`). Proves everything in the issue's Proof list, including two working trees and two root `.env` files. Does not prove a clone made by a separate `git clone` (shared object store only) or another user's machine. Fallback when writing outside the working folder is denied: P2, said so in Proofs.
- P2: from this one tree, a second stack with another `COMPOSE_PROJECT_NAME` and other ports set in the shell, beside the default stack; two Playwright runs at the same time with different `TEACHDASH_WEB_PORT`, each with its own `--output` and HTML report folder (they would collide in one tree). Proves isolation of containers, ports, volumes and URLs and the shell path. Does not prove two working trees or the root `.env` path.
- P3: the engineer makes a second checkout and runs both after the merge. Proves the real use; nothing goes into the PR Proofs.

## Risks / Trade-offs

- Two full suites at once load the machine and may add timing flakes. A worker-count setting is added only if the proof run shows the need (G4).
- Forgotten `APP_BASE_URL` pairing: see D4 above.
- A port already used by another process on the machine: Compose fails to start with a clear error; the README says to pick free ports.
- Role file edits need `scripts/setup-agents` and a restart (G1).
- `docs/deployment.md:50` may be stale only on this Compose version; hence the proof-gated correction.

## Open Questions

- The proof plan P1, P2 or P3 (D11), to be decided at the spec gate.
