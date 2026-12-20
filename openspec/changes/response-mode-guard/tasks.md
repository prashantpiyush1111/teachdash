# Tasks

## 1. Failing tests

- [x] 1.1 In `MailDeliveryGuardTest`, write tests for accounts R17-S7 to R17-S12 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then` (`ApplicationContextRunner`, as the existing tests); verify R17-S7, R17-S8, R17-S10 and R17-S12 fail at their THEN step against the current guard (each value of S10 and S12 must fail), and R17-S9 and R17-S11 pass; R17-S3 passes already (its https values, including `https://localhost`, are refused today) and guards the scheme check
- [x] 1.2 In `PasswordResetNonLocalBaseUrlTest`, change the GIVEN base URL of R18-S19 to `http://127.0.0.1:5173` (title and assertions unchanged; proposal D3); verify it still passes against the current guard
- [x] 1.3 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; report any new test that passes anyway or fails in setup

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 In `MailDeliveryGuard`, refuse `response` mode unless the parsed `APP_BASE_URL` host is `localhost`, `127.0.0.1` or `[::1]` (case-insensitive), requiring the `http` scheme (case-insensitive) and keeping the message naming `teachdash.mail.delivery` and `APP_BASE_URL` (design D1); update the class Javadoc and the `application.properties` comment (about line 81) that say "https APP_BASE_URL"; verify R17-S1 to R17-S12 and R18-S19 pass
- [ ] 3.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged except R18-S19

## 4. Docs

- [ ] 4.1 Add one line to `docs/deployment.md` (next to the `TEACHDASH_MAIL_DELIVERY` text) saying `response` mode starts only when the `APP_BASE_URL` host is `localhost`, `127.0.0.1` or `[::1]` with the `http` scheme
