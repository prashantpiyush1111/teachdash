# Tasks

This is a tooling change with `skip_specs: true`. The spec gate covers the proposal and the design. There is no "Failing tests" section and no test review stop. Each task ends with "Proof:", the command or check whose result goes to the PR "Proofs" block. Proof rules for every task: print only the project name and the published ports, for example `docker compose config --format json | jq -c '{name, ports: [.services[] | .ports[]? | .published]}'`; never print a full `docker compose config`; never read, print or copy any env file; never stop a stack this run did not start, and report a busy default port instead (D9, D10).

## 1. Compose ports

- [ ] 1.1 In `infra/docker-compose.dev.yml` replace the five host ports with `127.0.0.1:${TEACHDASH_DB_PORT:-5432}:5432`, `127.0.0.1:${TEACHDASH_BACKEND_PORT:-8080}:8080`, `127.0.0.1:${TEACHDASH_SMTP_PORT:-1025}:1025`, `127.0.0.1:${TEACHDASH_MAIL_UI_PORT:-8025}:8025`, `127.0.0.1:${TEACHDASH_WEB_PORT:-8081}:8081`. Leave container ports, healthchecks and the other compose files alone. Proof: with nothing set, the D9 `jq` command prints project name `teachdash` and published ports 5432, 8080, 1025, 8025, 8081, the same output as on `main`; with the five variables and `COMPOSE_PROJECT_NAME` set it prints the new name and ports.
- [ ] 1.2 Check the precedence the design relies on: `COMPOSE_PROJECT_NAME` and the port variables from a root `.env` and from the shell, shell over root `.env`. Proof: the D9 `jq` output for each case.

## 2. Playwright and e2e hints

- [ ] 2.1 `frontend/playwright.config.ts`: `baseURL` is `http://localhost:<port>`, the port from `TEACHDASH_WEB_PORT`, else the root `.env`, else 8081; reuse the `parseEnvFile` of `frontend/e2e/accounts.ts` (export it or move it into a small helper outside `frontend/src`); never read `infra/dev.env`; a non-numeric value fails with a clear message. Proof: with nothing set the resolved `baseURL` is exactly `http://localhost:8081` (a one-line check that prints only the URL); with `TEACHDASH_WEB_PORT` set in the shell and in a root `.env` it is the new port.
- [ ] 2.2 `frontend/e2e/global-setup.ts`: the two hint texts that say how to start the stack also name `TEACHDASH_WEB_PORT`. Proof: stop-free check: run the suite against a port with no stack (a free port) and show the hint text.
- [ ] 2.3 Check that nothing else in `frontend/e2e/` builds a localhost URL or calls Mailpit. Proof: `grep -rn "localhost\|127.0.0.1\|8025" frontend/e2e` output.

## 3. Vite proxy

- [ ] 3.1 `frontend/vite.config.ts`: the proxy target port comes from `TEACHDASH_BACKEND_PORT` the same way (shell, root `.env`, default 8080); the dev port 5173 stays. Proof: with nothing set the proxy target is `http://localhost:8080` (a printed value of the target only); with the variable set it is the new port; `npm run lint`, `npm run build` and `npm test` pass in `frontend/`.

## 4. Role files and zshots

- [ ] 4.1 `.agents/roles/test-runner.md:13`, `.agents/roles/frontend-implementer.md:61-64` and `.agents/zshots.md:5` say "the web port (`TEACHDASH_WEB_PORT`, default 8081)" instead of "port 8081"; nothing else in them changes. Proof: `git diff` of the three files shows only that wording; `grep -rn "8081" .agents/roles .agents/zshots.md` shows no literal left outside the default mention.

## 5. README and docs

- [ ] 5.1 README: a section "Two clones on one machine" with `COMPOSE_PROJECT_NAME`, the five ports and `APP_BASE_URL` (with the web port) and their defaults, an example root `.env` block for a second clone (non-secret values only), that the shell beats the root `.env`, that Playwright and Vite read the same keys, and that the second clone has `infra/dev.env` from git. Existing mentions of the default ports stay ("by default" where needed). Proof: read the section back; every variable name in it appears in the compose file or the config files.
- [ ] 5.2 `docs/deployment.md:50`: correct the sentence "A root `.env` does not work for this: ..." only if task 6.x shows that a root `.env` beats the include's `env_file` on the Compose version used; otherwise leave it and say so in the Proofs. Proof: the D9 `jq` output from task 1.2 and the diff of the sentence (or the note that it was left).

## 6. Proofs (plan decided at the spec gate, D11)

- [ ] 6.1 Default case: with nothing set, the D9 `jq` command on this branch and on `main` print the same project name and ports; the 3-project suite passes on 8081 against the default stack. If a default port is busy, report it; do not stop the other stack. Proof: both `jq` lines side by side and the suite summary.
- [ ] 6.2 Two stacks together, by the chosen plan (P1 recommended, pending the main agent's decision): both stacks up with `docker compose up --build --wait`, `docker compose ps` in each shows only its own containers, and the full 3-project suite passes in both at the same time (apart from known flakes), with no request of one reaching the other. Under P1: a second checkout by `git worktree add --detach` outside the working folder, a fresh root `.env` there with only non-secret values, its stack brought down with `-v` and the worktree removed afterwards; under P2 the fallback is said so. Proof: the two `docker compose ps` outputs, the two suite summaries, the base URLs and ports used.
- [ ] 6.3 One mail or join-link e2e test passes on the non-default port (with `APP_BASE_URL` paired). Proof: the test name and result.
- [ ] 6.4 Timing under two suites at once: if timing flakes grow, add a Playwright worker-count setting (G4); otherwise record that none was needed. Proof: the flake count of 6.2 and the decision.

## 7. Decisions to check and after the merge

- [ ] 7.1 The PR "Decisions to check" lists under "Engineer must look": the three role and capture docs edited (G1) and the `APP_BASE_URL` pairing instead of a compose default (D4), with how to undo. Proof: the PR block text.
- [ ] 7.2 The PR notes that `scripts/setup-agents` and a session restart are needed after the merge. Proof: the PR block text; `git diff --stat` shows no edit of `.github/**`, `infra/docker-compose.ci.yml`, `infra/dev.env`, `.env.example`, `scripts/flow/`, `scripts/setup-agents`, permission files or `.agents/design/`.
