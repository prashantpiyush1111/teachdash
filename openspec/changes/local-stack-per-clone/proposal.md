# Proposal

## Clarifications

Given by the main agent (issue #831):

- G1. The role files `.agents/roles/test-runner.md`, `.agents/roles/frontend-implementer.md` and `.agents/zshots.md` are edited in this change, minimally (the literal port is replaced by the setting). The `AGENTS.md` twin rule was checked: no other role file, twin or snippet holds a port or a compose literal. Exception found by the critic (D16): `.agents/design/accessibility.md:11` says "against the built app on port 8081"; it is a default mention left alone because `.agents/design/` is not edited here (follow-up issue #841). They are listed in the PR "Decisions to check" under "Engineer must look"; `scripts/setup-agents` and a session restart are needed after the merge. `scripts/flow/`, `scripts/setup-agents`, the permission files and `.agents/design/` are not edited (research: no literal port or project name in `scripts/flow/**` or `scripts/*`).
- G2. With nothing set, everything is as today, byte for byte where a value is visible to a user or a test: project name `teachdash`, ports 5432, 8080, 1025, 8025, 8081, Playwright base URL `http://localhost:8081`.
- G3. No new dependency and no new external service. CI is unchanged: no edit of `.github/**` or `infra/docker-compose.ci.yml`.
- G4. A Playwright worker-count setting is added only if the proof run shows the need (issue note).

Decided by the main agent's orchestrator on the engineer's delegation (unattended run):

- D1. The per-clone setting lives in the shell environment or in the gitignored root `.env` (ignored by `.gitignore:23-25`, already the documented override file, `README.md:24`). No new settings file; `infra/dev.env` and `.env.example` are not edited.
- D2. Project name: the standard `COMPOSE_PROJECT_NAME` (shell or root `.env`); `name: teachdash` stays in `compose.yaml:1` and `infra/docker-compose.yml:1` as the default. Measured on Compose v2.40.3 (scratch dir with the same `include:` + `env_file:` structure): `COMPOSE_PROJECT_NAME` from a root `.env` or the shell beats `name:`; `-p` beats both.
- D3. Host ports become variables in `infra/docker-compose.dev.yml` only, keeping the `127.0.0.1` prefix (`docs/deployment.md:40` warning) and the container port: `127.0.0.1:${TEACHDASH_DB_PORT:-5432}:5432`, `127.0.0.1:${TEACHDASH_BACKEND_PORT:-8080}:8080`, `127.0.0.1:${TEACHDASH_SMTP_PORT:-1025}:1025`, `127.0.0.1:${TEACHDASH_MAIL_UI_PORT:-8025}:8025`, `127.0.0.1:${TEACHDASH_WEB_PORT:-8081}:8081`. Container ports, healthchecks, `infra/docker-compose.yml`, the Caddyfile and the Dockerfiles are unchanged. Measured: a root `.env` beats the include's `env_file` for interpolation inside the included files, and the shell beats both.
- D4. `APP_BASE_URL`: no compose change. A clone that changes the web port also sets `APP_BASE_URL=http://localhost:<web port>` in its root `.env` (or the shell); the README block shows both lines together. Reason: an `environment:` entry with `${VAR:-default}` overrides the `env_file` value even when VAR is unset, so a compose default would replace today's `infra/dev.env` value, which may not be read; it would also break the documented Vite override `APP_BASE_URL=http://localhost:5173` in a root `.env` (`README.md:35`). The root `.env` value beats `infra/dev.env` (measured). The e2e mail and join-link tests keep only the path of a link (`linkPath()` in `frontend/e2e/accounts.ts`), and `MailDeliveryGuard` needs an http loopback host, which `http://localhost:<port>` is. This deviates from the issue's wording "follows the chosen web port" (by a documented pairing, not automatically): "Engineer must look". To undo: add a compose `environment:` line later.
- D5. Playwright: `frontend/playwright.config.ts` builds `baseURL` as `http://localhost:<port>`, the port from `process.env.TEACHDASH_WEB_PORT`, else the same key in the root `.env`, else 8081 (exactly `http://localhost:8081` when nothing is set). No new dependency: reuse the env-file parser that `frontend/e2e/accounts.ts` already has (if it is not exported, export it or move it into a small helper file outside `frontend/src`; the implementer picks). The port reader never reads `infra/dev.env` (ports are not there). Research: nothing else in `frontend/e2e/` builds a localhost URL or calls Mailpit; `global-setup.ts` reads the config `baseURL`; its two hint texts that say how to start the stack also name the setting.
- D6. `frontend/vite.config.ts`: the dev proxy target `http://localhost:8080` takes its port from `TEACHDASH_BACKEND_PORT` the same way (shell, root `.env`, default 8080). The Vite dev port 5173 is unchanged (Vite takes the next free port when 5173 is busy, as long as `strictPort` is not set; the README says so).
- D7. Role and capture docs: `.agents/roles/test-runner.md:13`, `.agents/roles/frontend-implementer.md:61-64` and `.agents/zshots.md:5` say "the web port (`TEACHDASH_WEB_PORT`, default 8081)" instead of "port 8081". Nothing else in them changes.
- D8. Docs: the README gets a short section "Two clones on one machine": the variables (`COMPOSE_PROJECT_NAME` and the five ports, plus `APP_BASE_URL` with the web port) with defaults, an example root `.env` block for a second clone (non-secret values only), that the shell beats the root `.env`, that Playwright reads the same keys, and that the second clone has `infra/dev.env` from git. Existing README and `docs/deployment.md` mentions of 8080/8081/5432/1025/8025 stay as the default values ("by default" where needed, no rewrite). `docs/deployment.md:50` ("A root `.env` does not work for this: ...") is stale on Compose v2.40.3 (measured: a root `.env` beats the include's `env_file`); correct that sentence after the code-phase proof confirms it; if the proof does not confirm it, leave it and say so.
- D9. Proof output rule: never print a full `docker compose config` (it prints environment values from `infra/dev.env`); print only the project name and the published ports, for example `docker compose config --format json | jq -c '{name, ports: [.services[] | .ports[]? | .published]}'`. Never print, copy or read any env file in a proof.
- D10. Stacks this run did not start are never stopped (this machine runs a compose project `teachdash-claude` that this run did not start). A proof that finds a default port busy reports it and does not stop the other stack.
- D11. Proof plan: OPEN, to be decided at the spec gate; see design.md, "Proof plan". The recommended option is P1, pending the main agent's decision.
- D12. (answers F1) The "nothing set" proof has three parts. (a) The D9 `jq` comparison of project name and published ports, branch head against `main`, in clean detached worktrees with no root `.env` and with `COMPOSE_PROJECT_NAME` and every `TEACHDASH_*_PORT` unset in the shell (expected: name `teachdash`, ports 5432, 8080, 1025, 8025, 8081, equal on both). (b) The resolved Playwright base URL with nothing set is printed and equals `http://localhost:8081` (for example `npx playwright test --list` plus a one-line read of the config; the implementer picks; no env values printed). (c) The default full suite on the default ports runs only if they are free; if a stack this run did not start holds them, the Proofs block says "not run: default ports held by <project>", and the CI e2e job on `main` after the merge (`ci.yml:241`, `271`, nothing set) is the default-suite run. A stack this run did not start is never stopped (D10). The two-stack proof may use this clone's own compose project brought up from the branch head with `docker compose up --build --wait` as the test-runner does, beside the worktree's stack.
- D13. (answers F2) APP_BASE_URL pairing proof: a throwaway check, not committed, in the session scratchpad (it may import the e2e helpers, which read the admin credentials themselves), asks the API on the non-default web port for a link that uses `APP_BASE_URL` (a set-password or join link) and prints only "origin matches http://localhost:<web port>: yes|no", never the link, a token or a credential. Run paired (expected yes) and once with `APP_BASE_URL` left unpaired in that clone's root `.env` (expected no), which shows why the README pairs them. The e2e suite itself is not changed for this.
- D14. (answers F3) In `playwright.config.ts` and `vite.config.ts` an empty value counts as unset (the default applies, as Compose `${VAR:-d}` does); a non-empty value that is not an integer 1-65535 makes the config throw with a message naming the variable, only for the key that config reads (Playwright `TEACHDASH_WEB_PORT`, Vite `TEACHDASH_BACKEND_PORT`). With nothing set and no root `.env` (Docker frontend build, CI) nothing throws.
- D15. (answers F4) One small helper file inside `frontend/` and outside `frontend/src` (the implementer names it, for example `frontend/stack-env.ts`) holds the root-`.env` parser, moved from `frontend/e2e/accounts.ts`; `playwright.config.ts`, `vite.config.ts` and `accounts.ts` use it; `vite.config.ts` does not import from `e2e/`. It returns nothing when the root `.env` is absent. If `tsconfig.node.json` or the frontend Dockerfile must list the file for `npm run build` or the Docker build, that edit is part of the task (a Dockerfile edit is tooling).
- D16. (answers F5) `.agents/design/accessibility.md:11` ("port 8081") is a default mention left alone because `.agents/design/` is not edited in this change; follow-up issue #841 (filed by the orchestrator). The grep of task 4.1 covers all of `.agents/`, README, docs and `frontend/e2e/`, and every remaining 8081 mention is listed as a default left alone or changed.
- D17. (answers F6) The README section "Two clones on one machine" also says: (1) set all five ports and the project name in the second clone; a partial set collides (for example only the web port set: the second `up` fails because 5432 is already allocated); (2) browsers share cookies across ports on `localhost`, so signing in to one clone's app in a browser can sign you out of the other; Playwright contexts are separate; for manual checks use a separate browser profile or a private window.
- D18. (answers F7) Task 5.2 refers to task 1.2 (the precedence proof). The critic's scratch run also confirmed that the root `.env` beats the include `env_file`.

## Why

One machine runs only one local stack today. A second clone that runs `docker compose up --build --wait` replaces the containers of the first, because both use the compose project `teachdash` and the same host ports. So only one clone (one agent pipeline) can run the Playwright suite at a time, which blocks two unattended pipelines in parallel.

## What Changes

- `infra/docker-compose.dev.yml`: the five host ports become `${TEACHDASH_*_PORT:-<today>}` variables (D3). The project name is chosen with `COMPOSE_PROJECT_NAME` (D2).
- `frontend/playwright.config.ts` and the hint texts of `frontend/e2e/global-setup.ts`: the base URL port comes from `TEACHDASH_WEB_PORT` (D5). `frontend/vite.config.ts`: the proxy port from `TEACHDASH_BACKEND_PORT` (D6). A shared helper in `frontend/` holds the root-`.env` parser (D15); empty counts as unset, an invalid port throws (D14).
- Three role and capture docs name the setting instead of port 8081 (D7).
- README section "Two clones on one machine"; the stale sentence in `docs/deployment.md` corrected after the proof (D8).
- With nothing set, nothing changes (G2).

## Out of Scope

- Two stacks in CI; a shared database between clones.
- Backend tests that pin a port as test data (for example `PasswordResetLoopbackBaseUrlTest`): they do not use the local stack; left alone unless one fails on a non-default port.
- Automatic `APP_BASE_URL` from the web port (D4); a Playwright worker-count setting unless the proof shows the need (G4).
- Changes to `.github/**`, `infra/docker-compose.ci.yml`, `infra/docker-compose.yml`, `infra/dev.env`, `.env.example`, `scripts/flow/`, `scripts/setup-agents`, permission files and `.agents/design/`.

## Capabilities

### New Capabilities

None. This is a tooling change with `skip_specs: true`: no spec deltas, requirements or scenarios.

### Modified Capabilities

None.

## Impact

- Files: `infra/docker-compose.dev.yml`, `frontend/playwright.config.ts`, `frontend/vite.config.ts`, `frontend/e2e/global-setup.ts`, `frontend/e2e/accounts.ts` and a small shared helper in `frontend/` outside `src` (D15; `frontend/tsconfig.node.json` or the frontend Dockerfile only if the build needs it), `.agents/roles/test-runner.md`, `.agents/roles/frontend-implementer.md`, `.agents/zshots.md`, `README.md`, `docs/deployment.md`.
- Nothing under `backend/src/main`, `frontend/src` or the migrations. No new dependency.
- After the merge: `scripts/setup-agents` and a session restart, because role files change (G1).
