# Tasks

## 1. Failing tests

- [ ] 1.1 In `MailDeliveryGuardTest`, write tests for accounts R17-S7 to R17-S11 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then` (`ApplicationContextRunner`, as the existing tests); verify R17-S7, R17-S8 and R17-S10 fail at their THEN step against the current guard, and R17-S9 and R17-S11 pass
- [ ] 1.2 In `PasswordResetNonLocalBaseUrlTest`, change the GIVEN base URL of R18-S19 to `http://127.0.0.1:5173` (title and assertions unchanged; proposal D3); verify it still passes against the current guard
- [ ] 1.3 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; report any new test that passes anyway or fails in setup

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 In `MailDeliveryGuard`, refuse `response` mode unless the parsed `APP_BASE_URL` host is `localhost`, `127.0.0.1` or `[::1]` (case-insensitive), keeping the https refusal and the message naming `teachdash.mail.delivery` and `APP_BASE_URL` (design D1); verify R17-S1 to R17-S11 and R18-S19 pass
- [ ] 3.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged except R18-S19

## 4. Docs

- [ ] 4.1 Add one line to `docs/deployment.md` (next to the `TEACHDASH_MAIL_DELIVERY` text) saying `response` mode starts only when the `APP_BASE_URL` host is `localhost`, `127.0.0.1` or `[::1]` and not on https
