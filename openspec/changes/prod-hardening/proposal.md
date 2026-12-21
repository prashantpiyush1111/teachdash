# Proposal: prod-hardening

## Clarifications

Issue #555. The run is unattended. Decisions 1-6 come from the issue and the run notes; decisions 7-9 were decided by the main agent on the engineer's delegation.

1. Production configuration only; no new endpoint.
2. The real client IP behind Caddy is checked live in #9, not here.
3. This change replaces the "Before production" block of #22 and the whole of #25.
4. PRs #798 and #799 are merged; the `application.properties` change builds on current main.
5. The `ADMIN_*` compose rule: the variables are optional once an admin exists; accounts R1 stays as it is. The archived `openspec/changes/archive/2026-11-01-accounts/design.md` (line ~209) stays unchanged; this change's `design.md` states the new rule.
6. `server.servlet.session.cookie.secure` is never set in `infra/docker-compose.yml` (e2e runs it over plain http); only the production override of #9 sets it to true.
7. R24 cookies: "default stays false" means the property is left unset by default, not written as `false`. Cookies then follow the request (Secure when `X-Forwarded-Proto: https` arrives, through the existing `server.forward-headers-strategy=native`), as today; an explicit `false` would drop today's proxy-based Secure. With the property `true` both `SESSION` and `XSRF-TOKEN` carry `Secure` on a plain request without `X-Forwarded-Proto`. The `CookieCsrfTokenRepository` customizer in `common/SecurityConfig` reads the same value through `ServerProperties` and mirrors Boot: applied when set, request-based default when unset. Undo: change the customizer. Decided by the main agent on the engineer's delegation. Engineer must look: the wording differs from the issue's "default stays false".
8. R25: the application log of a failed session batch insert (the `spring_session_attributes` batch insert failing on a constraint whose Postgres `Detail` would hold a bound value) contains no bound value. `spring.datasource.hikari.data-source-properties.logServerErrorDetail=false` goes into `application.properties` (applies everywhere; the datasource URL in compose is unchanged). The test first proves the driver puts the value in the error, and the property reaches the test from `application.properties`, not from test setup. Fallback only if the property alone does not make the test pass: `LastResortErrorFilter` logs only the exception class and the SQLSTATE. The requirement covers the application log only, not the Postgres server log. Undo: delete the property line. Decided by the main agent on the engineer's delegation.
9. Compose: `infra/docker-compose.yml` passes `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` as `${VAR:-}`. `.env.example` and `docs/deployment.md` say the variables are needed only for the first start, when no admin exists, and name the risk: a fresh deploy without them starts with a WARN and no admin. The existing behaviour that an empty string counts as missing on a fresh database is not changed (R1 stays). Decided by the main agent on the engineer's delegation.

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
