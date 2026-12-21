# Proposal: prod-hardening

## Clarifications

Issue #555. The run is unattended. Decisions 1-6 come from the issue and the run notes; decisions 7-9 and the fixes after the spec critic's round 1 (F1-F6, below) were decided by the main agent on the engineer's delegation.

1. Production configuration only; no new endpoint.
2. The real client IP behind Caddy is checked live in #9, not here.
3. This change replaces the "Before production" block of #22 and the whole of #25.
4. PRs #798 and #799 are merged; the `application.properties` change builds on current main.
5. The `ADMIN_*` compose rule: the variables are optional once an admin exists; accounts R1 stays as it is. The archived `openspec/changes/archive/2026-11-01-accounts/design.md` (line ~209) stays unchanged; this change's `design.md` states the new rule.
6. `server.servlet.session.cookie.secure` is never set in `infra/docker-compose.yml` (e2e runs it over plain http); only the production override of #9 sets it to true.
7. R24 cookies: "default stays false" means the property is left unset by default, not written as `false`. Cookies then follow the request (Secure when `X-Forwarded-Proto: https` arrives, through the existing `server.forward-headers-strategy=native`), as today; an explicit `false` would drop today's proxy-based Secure. With the property `true` both `SESSION` and `XSRF-TOKEN` carry `Secure` on a plain request without `X-Forwarded-Proto`. The `CookieCsrfTokenRepository` customizer in `common/SecurityConfig` reads the same value through `ServerProperties` and mirrors Boot: applied when set, request-based default when unset. Undo: change the customizer. Decided by the main agent on the engineer's delegation. Engineer must look: the wording differs from the issue's "default stays false".
8. R25: the application log of a failed session batch insert (the `spring_session_attributes` batch insert failing on a constraint whose Postgres `Detail` would hold a bound value) contains no bound value. `spring.datasource.hikari.data-source-properties.logServerErrorDetail=false` goes into `application.properties` (applies everywhere; the datasource URL in compose is unchanged). The test first proves the driver puts the value in the error, and the property reaches the test from `application.properties`, not from test setup. Fallback only if the property alone does not make the test pass: `LastResortErrorFilter` logs only the exception class and the SQLSTATE. The requirement covers the application log only, not the Postgres server log. Undo: delete the property line. Decided by the main agent on the engineer's delegation.
9. Compose: `infra/docker-compose.yml` passes `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` as `${VAR:-}`. `.env.example` and `docs/deployment.md` say the variables are needed only for the first start, when no admin exists, and name the risk: a fresh deploy without them starts with a WARN and no admin. The existing behaviour that an empty string counts as missing on a fresh database is not changed (R1 stays). Decided by the main agent on the engineer's delegation.

10. Spec critic round 1, all decided by the main agent on the engineer's delegation: (F1) design.md states that "blank" in accounts R1 means a whitespace-only value and that an empty string counts as missing (WARN, no admin), which is today's `AdminBootstrap` and unchanged; R1's text is not modified. (F2) No new test for the compose task; tasks 3.3 name the existing `BootstrapTest` cases that prove the behaviour the optional variables rely on, and design.md records the one gap. (F3) The R25 test drops its constraint in a `finally` block. (F4) R25 is narrowed to what its scenario checks (the Postgres error detail and the statement text with its bound values) and names the ERROR event checked. (F5) R24-S1 also checks the `SESSION` and `XSRF-TOKEN` headers set by login, including the rotated `XSRF-TOKEN`. (F6) design.md records that no code parses the `PSQLException` detail and that the property also applies to dev and e2e logs.

Research angles (each concluded, see `design.md` Context): A1 cookie flags (Boot and Spring Session mapping, CSRF repository), A2 the Postgres error detail (pgjdbc setting, what is logged today, how a test triggers it), A3 the `ADMIN_*` bootstrap and who relies on the `:?` guard (no consumer does).

## Why

Production sits behind Caddy, and the `Secure` flag of the cookies depends on a proxy header; a failed session insert can write a stored value into the log through the driver's error detail; and the compose file refuses to start without the first-admin variables although they are not needed once an admin exists.

## What changes

- accounts R24: `server.servlet.session.cookie.secure=true` makes `SESSION` and `XSRF-TOKEN` carry `Secure` whatever the request sends; unset keeps today's request-based behaviour. The CSRF cookie customizer reads the same value.
- accounts R25: a failed session batch insert logs no bound value; `logServerErrorDetail=false` in `application.properties`.
- Compose, `.env.example` and `docs/deployment.md`: `ADMIN_*` optional (no requirement; proven by `docker compose config`).

## Out of scope

- The production override that sets the cookie property to true (#9), and the check of the real client IP behind Caddy (#9).
- The Postgres server log; any new endpoint; a Flyway migration; a change of accounts R1.

## Capabilities

- `accounts`: ADDED R24 (production cookie flags) and R25 (a failed batch insert logs no bound value). R1 is not modified. Backend only, one layer.

## Impact

- Backend: `common/SecurityConfig` (CSRF cookie customizer), `application.properties`; fallback only: `LastResortErrorFilter`. No migration, no new dependency.
- Tooling and docs: `infra/docker-compose.yml`, `.env.example`, `docs/deployment.md`.
