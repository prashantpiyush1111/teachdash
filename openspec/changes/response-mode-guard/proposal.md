# Proposal: response-mode-guard

## Clarifications

Issue #786. The run is unattended; every gate and question is delegated to the main agent. Each decision below was decided by the main agent on the engineer's delegation (taken by the orchestrator under the unattended delegation), taking the option easiest to undo.

- **D1 Guard option A: loopback base URL.** `response` mode starts only when the `APP_BASE_URL` host, parsed as a URI (not a string prefix), is `localhost`, `127.0.0.1` or `[::1]`, compared case-insensitively. A base URL with no host or one that cannot be parsed is refused. The https refusal stays, so `https://localhost` is still refused. The start-up error names `teachdash.mail.delivery` and `APP_BASE_URL`, as R17-S3 does. Reason: it reads the setting that decides who reaches the link, needs no new profile and the fewest files; undo is a revert of the guard. Engineer must look (access).
- **D2 Blank or unknown mode.** Behaviour unchanged: both are already refused (R17-S5). Only the R17 text is reworded to "a blank or unknown `teachdash.mail.delivery` value". Routine.
- **D3 R18-S19 changes.** `PasswordResetNonLocalBaseUrlTest` cannot run any more: `response` mode cannot start on `http://school.example`. Its GIVEN base URL changes to `http://127.0.0.1:5173`; THEN and assertions are unchanged. Dropping the scenario would remove assertions, so it is not taken. The R18-S19 title is kept (the delta must match the scenario by name), though its GIVEN is now loopback; the title can be fixed by a later change. R18 says "on any base URL response mode starts with (R17)" in place of "on any `APP_BASE_URL`". Engineer must look (a changed approved test).
- **D4 Non-goal.** No LAN IP or compose service name is allowed in `response` mode: nothing uses one (the dev stack, CI e2e and tests use `localhost` or `127.0.0.1`). Routine.
- **D5 Endpoint wording.** R17 says "every endpoint that returns a set-password link" and names no other requirement, so it is true whether or not PR #794 (#523, adds two more link endpoints, R22 and R23) lands first. #794 does not modify R17 or R18. Routine.
- **D6 Docs.** `docs/deployment.md` already describes `TEACHDASH_MAIL_DELIVERY`, so it gets one line on the loopback rule. Routine.

Research (done): R17 refused only an https base URL by a string prefix; blank and unknown modes were already refused; R18 returns an empty 202 on any base URL; the only profile is `test` (`response`, `127.0.0.1`); the dev stack and CI e2e use `http://localhost:8081`, `ApiTest` uses `http://localhost:5173`; production uses `smtp`. Option A breaks only `PasswordResetNonLocalBaseUrlTest` (R18-S19). Option B (a dev profile) needs more files and still trusts the operator.

## Why

Admin and teacher endpoints return a set-password link in the response in `response` mode. The guard refuses only an https base URL, so a deployment on `http://school.example` with `response` mode set by mistake would hand out account-takeover links to anyone who can read those responses. The guard should read the setting that says where the links point.

## What changes

- R17: `response` mode starts only on a loopback `APP_BASE_URL` host (D1); the requirement text names the blank or unknown mode (D2) and drops its list of endpoints (D5). R17-S7 to R17-S11 are new.
- R18 (D3): the text says "on any base URL response mode starts with"; R18-S19 starts from `http://127.0.0.1:5173`.
- One production change: `MailDeliveryGuard`.

## Out of scope

- Allowing a LAN IP or a service name in `response` mode (D4).
- A dev profile, new properties, infra or config changes (dev stack and CI already use localhost).
- Changing which endpoints return a link, or the mail templates.

## Capabilities

- `accounts`: MODIFIED R17, R18. No ADDED requirements. Backend only.

## Impact

- Backend: `MailDeliveryGuard`; tests `MailDeliveryGuardTest`, `PasswordResetNonLocalBaseUrlTest`. `docs/deployment.md`: one line. No migration, no new dependency.
