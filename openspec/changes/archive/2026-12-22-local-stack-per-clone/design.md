# Design

## Context

See `proposal.md` for the decisions (G1-G4, D1-D18).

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

A compose `environment: APP_BASE_URL: ${APP_BASE_URL:-http://localhost:${TEACHDASH_WEB_PORT:-8081}}` would make the URL follow the web port, but an `environment:` entry beats the `env_file` value even when the variable is unset. It would replace today's `infra/dev.env` value (which this change must not read or edit blind) and break the documented Vite override in a root `.env` (`README.md:35`). So a clone that changes the web port sets `APP_BASE_URL=http://localhost:<web port>` next to it; the README shows both lines together. The e2e tests keep only link paths, and `MailDeliveryGuard` accepts `http://localhost:<port>`. Trade-off: a clone that sets the web port and forgets `APP_BASE_URL` gets mail links to the default port; the e2e tests still pass (they keep only link paths), so the pairing is proved by the separate origin check (D13), and a person opening a link would hit the other stack. Decided by the main agent on the engineer's delegation (unattended run); the README section and the "Decisions to check" task say that this departs from the issue's "follows the chosen web port" and why. The pairing is shown by the D13 origin check alone; the mail/join-link e2e run on the non-default port stays in the proof (those tests pass there) but does not prove the pairing (F9, decided by the main agent's orchestrator on the engineer's delegation (unattended run)). Listed in "Engineer must look". Undo: a compose default once the engineer confirms the present value.

### Playwright and Vite read the same keys (D5, D6)

`playwright.config.ts` takes the port from `process.env.TEACHDASH_WEB_PORT`, else from the root `.env` (parsed with the root-`.env` parser, moved from `frontend/e2e/accounts.ts` into one small helper in `frontend/` outside `frontend/src`, for example `frontend/stack-env.ts`; `vite.config.ts` and `accounts.ts` use it too and `vite.config.ts` does not import from `e2e/`; it returns nothing when the root `.env` is absent, as in the Docker frontend build; if `tsconfig.node.json` or the Dockerfile must list it, that edit is part of the task, D15), else 8081, and builds `http://localhost:<port>`. It never reads `infra/dev.env`. Nothing else in `frontend/e2e/` needs a change except the two hint texts in `global-setup.ts`, which also name `TEACHDASH_WEB_PORT`. `vite.config.ts` does the same for `TEACHDASH_BACKEND_PORT` and the proxy target. An empty value counts as unset (the default applies, as Compose `${VAR:-d}` does); a non-empty value that is not an integer 1-65535 throws with a message naming the variable, only for the key that config reads, so an unrelated bad root `.env` line breaks neither `npm test` nor the build (D14).

### Role files and docs (D7, D8)

Three role and capture docs get a minimal wording change (G1). The README section and the corrected `docs/deployment.md:50` sentence follow D8. The sentence is corrected only if the code-phase proof (task 1.2) confirms that a root `.env` beats the include's `env_file`; the critic's scratch run already confirmed it (D18). The README also names the partial-set collision and the shared `localhost` cookies (D17). `.agents/design/accessibility.md:11` keeps its "port 8081" default mention (D16, issue #841).

### Proof output (D9, D10)

No proof prints a full `docker compose config`, any env file or any value from one; only the project name and the published ports are printed, plus the one key `TEACHDASH_MAIL_DELIVERY` of the backend in task 1.2 (D9, F12). A stack this run did not start is never stopped; a busy default port is reported (D10).

### Proof plan (D11)

Decided: P1, with P2 as the named fallback and P3 not chosen (D11, main agent on the engineer's delegation, unattended run). Every option also includes the default case and the pairing check.

- Default case (D12): (a) the D9 `jq` comparison, branch head against `main`, in clean detached worktrees with no root `.env` and `COMPOSE_PROJECT_NAME` and every `TEACHDASH_*_PORT` unset in the shell (this clone has a root `.env` and runs as project `teachdash-claude`, so the comparison cannot run in this tree); (b) the resolved Playwright base URL with nothing set equals `http://localhost:8081`; (c) the default full suite on the default ports only if they are free, else "not run: default ports held by <project>" and the CI e2e job on `main` after the merge (nothing set) is the default-suite run. Never stop a stack this run did not start (D10). The two-stack proof may use this clone's own compose project brought up from the branch head with `docker compose up --build --wait`, beside the worktree's stack.
- Pairing check (D13): a throwaway scratchpad check prints only whether the origin of an API-issued set-password or join link equals `http://localhost:<web port>`, paired (yes) and unpaired (no). The e2e tests keep only link paths, so they alone do not prove the pairing.

- P1 (chosen): in the code phase a second checkout made with `git worktree add --detach <session scratchpad>/<name> <branch head>` outside the working folder. `infra/dev.env` is tracked in git, so no env file is copied. The worktree gets only a new root `.env` with `COMPOSE_PROJECT_NAME`, the five ports and `APP_BASE_URL` (non-secret values written fresh, not copied), runs `npm ci` and its own stack. Both stacks run together, `docker compose ps` in each shows only its own containers, and the full 3-project suite runs in both at the same time. The root `.env` is written from the variable names of this design and is never derived from or compared with `infra/dev.env`, which no agent opens in either tree. Afterwards the worktree stack is brought down only with `docker compose -p <worktree project name> down -v`, and only after `docker compose -p <worktree project name> ps` lists only containers this run started; then the worktree is removed (`git worktree remove`). If writing the worktree's root `.env` is denied, P1 is not continued (a denied P1 step means P2), so the project name never falls back to `teachdash` for a `down -v` (F10). Proves everything in the issue's Proof list, including two working trees and two root `.env` files. Does not prove a clone made by a separate `git clone` (shared object store only) or another user's machine. If any step of P1 is denied (the worktree outside the working folder, writing the `.env`, a docker command) it is not retried in another spelling or route: P2 runs instead, and the Proofs block says which ran, what was denied, and that "two working trees" and "the root .env path" are then unproven and left to the engineer. Undo: none needed (proof only).
- P2 (named fallback; its second stack is also brought down only with `-p <its project name>`, after a `ps` check, F10): from this one tree, a second stack with another `COMPOSE_PROJECT_NAME` and other ports set in the shell, beside the default stack; two Playwright runs at the same time with different `TEACHDASH_WEB_PORT`, each with its own `--output` and HTML report folder (they would collide in one tree). Proves isolation of containers, ports, volumes and URLs and the shell path. Does not prove two working trees or the root `.env` path.
- P3 (not chosen): the engineer makes a second checkout and runs both after the merge. Proves the real use; nothing goes into the PR Proofs.

## Risks / Trade-offs

- Two full suites at once load the machine and may add timing flakes. A worker-count setting is added only if the proof run shows the need (G4).
- Forgotten `APP_BASE_URL` pairing: see D4 above.
- A second clone that does not set `COMPOSE_PROJECT_NAME` is the same project `teachdash` as the first (`name: teachdash`): its `up` recreates the first clone's containers and shares its volumes. The README says to set the name before the first `up`. A clone with its own name but only some of the ports collides on the bind (Compose fails, the other stack is untouched); the README says to set all five (D17, F8).
- Browsers share cookies across ports on `localhost`; signing in on one stack can sign out the other in the same profile. Playwright contexts are separate; the README says to use a separate profile or a private window for manual checks (D17).
- A port already used by another process on the machine: Compose fails to start with a clear error; the README says to pick free ports.
- Role file edits (already decided, "Engineer must look") need `scripts/setup-agents` and a session restart after the merge (G1).
- `docs/deployment.md:50` may be stale only on this Compose version; hence the proof-gated correction.

## Open Questions

None.
