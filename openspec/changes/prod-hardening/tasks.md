# Tasks

## 1. Failing tests

- [x] 1.1 Add `SessionCookieSecureTest` (R24-S1, R24-S3 and R24-S2; the THEN of R24-S1 checks every `SESSION` and `XSRF-TOKEN` `Set-Cookie` header of its responses, including the `XSRF-TOKEN` rotated by login; with `@TestPropertySource` on `ApiTest` subclasses as `SharePreviewRateLimitTest`, cookie checks as `AccessControlTest` R4-S6/S7 with `getDetailedCookie(...).isSecured()`); scenario ID in `@DisplayName`, `// given`, `// when`, `// then`; verify R24-S1 fails at its THEN step and the other two pass or fail only at their THEN
- [x] 1.2 Add the R25-S1 test modelled on `FailedResponseWriteTest` (a constraint on `spring_session_attributes` so the batch insert fails with a `Key (...)=(...)` detail holding "ZXQ-bound-value") with `media/support/LogCapture` `text()`, checking the ERROR log event of `LastResortErrorFilter` for the failure; the test adds its constraint and drops it in a `finally` block (or the cleanup `FailedResponseWriteTest` uses) so the shared database is unchanged for later tests; run it before the property exists and verify it fails at its THEN step because the log holds "ZXQ-bound-value" (the proof of what the driver puts into the error)
- [x] 1.3 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup) where the behaviour is missing and every other test passes

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 In `common/SecurityConfig` read `ServerProperties` `servlet.session.cookie.secure` in the `CookieCsrfTokenRepository` customizer: apply it when set, leave the request-based default when unset (design); verify R24-S1, R24-S2 and R24-S3 pass
- [ ] 3.2 Add `spring.datasource.hikari.data-source-properties.logServerErrorDetail=false` to `application.properties`; verify R25-S1 passes. Only if it still fails: make `LastResortErrorFilter` log the exception class and the SQLSTATE only, and verify R25-S1 passes
- [ ] 3.3 Compose and docs: set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` to `${VAR:-}` in `infra/docker-compose.yml`; edit `.env.example` (the `ADMIN_*` are needed only for the first start, when no admin exists) and add one sentence to `docs/deployment.md` to the same effect, with the risk that a fresh deploy without them starts with a WARN and no admin; verify `env -i PATH="$PATH" HOME="$HOME" POSTGRES_DB=a POSTGRES_USER=b POSTGRES_PASSWORD=c APP_BASE_URL=http://x docker compose -f infra/docker-compose.yml config` exits 0 (it fails before the edit) and record the output in the PR; the behaviour the optional variables rely on is proven by the existing `BootstrapTest` R1-S2 and R1-S3 (admin exists: nothing changes); the case of empty variables on a fresh database has no test (known gap, design.md), and no test is added
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
