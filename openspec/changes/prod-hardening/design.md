# Design

## Context

- Cookies: `SESSION` is Spring Session JDBC through Boot 4.1.2's `DefaultCookieSerializer`; Boot maps `server.servlet.session.cookie.secure` only when it is non-null. Unset: Secure follows `request.isSecure()`; an explicit `false`: never Secure, even on https. The property is set nowhere today, and `server.forward-headers-strategy=native` (`application.properties:5`) makes both cookies Secure behind a proxy that sends `X-Forwarded-Proto: https`. `XSRF-TOKEN` comes from `CookieCsrfTokenRepository` (bean in `common/SecurityConfig`), whose customizer sets only `sameSite("Lax")`; with its secure value null it uses `request.isSecure()`.
- Error detail: pgjdbc 42.7.14 has `logServerErrorDetail` (default true). Off: the `PSQLException` message drops Detail, Hint and Where (the `Key (col)=(value)` text) and the `BatchUpdateException` "Batch entry N <sql>" gets the query `<unknown>`; the server message text is kept. `LastResortErrorFilter` logs the full exception and cause chain, and `ApiExceptionHandler` logs too.
- Compose: `AdminBootstrap` returns before validation when an admin exists; with no admin, empty values count as missing (WARN, no admin, startup continues). No consumer relies on the `:?` guard: dev and CI use `compose.yaml` with `infra/dev.env` (which sets `ADMIN_*`), and e2e reads `infra/dev.env`. `.env.example` lines 5-6 say production sets all variables.

## Decisions

- R24 does not write `false` anywhere: the property stays unset by default so today's proxy-based Secure keeps working; only the production override of #9 sets `true`. The customizer in `SecurityConfig` reads `ServerProperties` (`servlet.session.cookie.secure`) and mirrors Boot: when non-null it calls `cookie.secure(value)`, when null it leaves the request-based default. `infra/docker-compose.yml` never sets the property (e2e runs over plain http). Alternative rejected: forcing `false` by default (drops today's Secure behind the proxy). Undo: change the customizer.
- R25: add `spring.datasource.hikari.data-source-properties.logServerErrorDetail=false` to `application.properties`; it applies everywhere and the datasource URL in compose is unchanged. The test is written first and run without the property to see "ZXQ-bound-value" in the log (the Red proof); the property must reach the test from `application.properties`, not from test setup (`ApiTest.database()` does not override data-source-properties). Fallback, only if the property alone does not make the test pass: `LastResortErrorFilter` logs only the exception class and the SQLSTATE of the cause chain. The requirement covers the application log only. Undo: delete the property line.
- The `ADMIN_*` rule: the variables are optional once an admin exists. Compose passes `${ADMIN_EMAIL:-}`, `${ADMIN_PASSWORD:-}` and `${ADMIN_NAME:-}` instead of `:?`. accounts R1 is not modified and the archived `2026-11-01-accounts/design.md` (line ~209, `${ADMIN_PASSWORD:?}`) stays unchanged; this paragraph is the new rule. On a fresh database an empty value still counts as missing (WARN, no admin); R1's "a blank value counts as invalid" for set-but-blank values is not touched.
- No Flyway migration, no new dependency.

## Risks / Trade-offs

- A fresh production deploy without `ADMIN_*` starts with a WARN and no admin, so the first deploy must set them. Mitigation: `.env.example` and `docs/deployment.md` say so.
- With the cookie property true, plain-http access (any local run with the production override) gets cookies the browser will not send back. Mitigation: only the #9 override sets it.
- `logServerErrorDetail=false` also hides the detail from developers in the application log; the Postgres server log still has it.
