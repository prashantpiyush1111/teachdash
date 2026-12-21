# Proposal: response-mode-guard

## Clarifications

Issue #786. The run is unattended; every gate and question is delegated to the main agent. Each decision below was decided by the main agent on the engineer's delegation (taken by the orchestrator under the unattended delegation), taking the option easiest to undo.

- **D1 Guard option A: loopback base URL.** `response` mode starts only when the `APP_BASE_URL` host, parsed as a URI (not a string prefix), is `localhost`, `127.0.0.1` or `[::1]`, compared case-insensitively. A base URL with no host or one that cannot be parsed is refused. The https refusal stays, so `https://localhost` is still refused. The start-up error names `teachdash.mail.delivery` and `APP_BASE_URL`, as R17-S3 does. Reason: it reads the setting that decides who reaches the link, needs no new profile and the fewest files; undo is a revert of the guard. Engineer must look (access).
- **D2 Blank or unknown mode.** Behaviour unchanged: both are already refused (R17-S5). Only the R17 text is reworded to "a blank or unknown `teachdash.mail.delivery` value". Routine.
- **D3 R18-S19 changes.** `PasswordResetNonLocalBaseUrlTest` cannot run any more: `response` mode cannot start on `http://school.example`. Its GIVEN base URL changes to `http://127.0.0.1:5173`; THEN and assertions are unchanged. Dropping the scenario would remove assertions, so it is not taken. The R18-S19 title was first kept (the delta must match the scenario by name); D12 renames it. R18 says "on any base URL response mode starts with (R17)" in place of "on any `APP_BASE_URL`". Engineer must look (a changed approved test).
- **D4 Non-goal.** No LAN IP or compose service name is allowed in `response` mode: nothing uses one (the dev stack, CI e2e and tests use `localhost` or `127.0.0.1`). Routine.
- **D5 Endpoint wording (replaced by D8).** R17 named no other requirement, so it is true whether or not PR #794 (#523, adds two more link endpoints, R22 and R23) lands first. #794 does not modify R17 or R18. Routine.
- **D7 Scheme.** `response` mode requires the `http` scheme (case-insensitive) besides the loopback host, so `ftp://localhost` and `//localhost` are refused too; the https refusal is a consequence (R17-S3 keeps its message rule). Reason: easiest to state and test, strictly safer. Decided by the main agent on the engineer's delegation (spec-critic F3). Engineer must look (access).
- **D8 Endpoints named.** R17 says "the endpoints that issue a set-password link" and R17-S1 lists them: `POST /api/admin/teachers`, `POST /api/admin/teachers/{id}/reactivate`, `POST /api/admin/users/{id}/reset-link`, `POST /api/teacher/students`, `POST /api/teacher/students/{id}/reset-link`; any other endpoint using the same mode check behaves the same, so the text is true with or without #794. Replaces D5's wording. Decided by the main agent on the engineer's delegation (spec-critic F6). Routine. D10 names R22 and R23 explicitly.
- **D9 Approved test changed in pass 2.** `MailDeliveryGuardTest` gets an accurate class Javadoc (R17-S2 to S5 and S7 to S12) and its R17-S3 test also runs `https://localhost` and `HTTPS://127.0.0.1`, the two values R17-S3 lists that it did not run (code-gate-reviewer F1). Nothing is weakened (more values, no assertion removed); a fresh `reviewer` checked the diff (reviewer-4, no findings) and the tests gate is re-requested. Decided by the main agent on the engineer's delegation. Engineer must look (a changed approved test).
- **D10 R22 and R23 in the R17 list (#796).** The engineer's decision (2026-12-21): fix follow-up #796 in the PRs, not as an issue. R17 names its link endpoints by requirement: R16, R22, R23 and student-enrolment R1 and R12. R22 and R23 come from PR #794 (#523), which merges before this PR; PR #794 adds the student-enrolment R16 half. Text only: R17-S1 and the behaviour are unchanged. Engineer's decision.
- **D11 R17-S6 title (#784).** The title said the teacher's student endpoints "return the link in every mode", but its THEN (since #521) has `mailedTo` and no link in `smtp` mode. Renamed to "The teacher's student endpoints mail the links in smtp mode"; GIVEN, WHEN and THEN unchanged. The approved test `TeacherStudentLinksSmtpModeTest` gets the same `@DisplayName` (and method name); no assertion changes, so nothing is weakened, and the tests gate is re-requested. Decided by the main agent on the engineer's delegation (engineer's standing instruction: fix follow-ups in the PR; spec-critic-3 F7). Engineer must look (a changed approved test).
- **D12 R18-S19 title.** D3 moved the R18-S19 GIVEN to the loopback base URL `http://127.0.0.1:5173`, but the title still said "a base URL that is not loopback". Renamed to "Response mode on a loopback base URL returns no link"; GIVEN, WHEN and THEN unchanged. The approved test is renamed with it (class `PasswordResetNonLocalBaseUrlTest` to `PasswordResetLoopbackBaseUrlTest`, its Javadoc, `@DisplayName` and method name); no assertion changes, so nothing is weakened, and the tests gate is re-requested. Decided by the main agent on the engineer's delegation (engineer's standing instruction: fix follow-ups in the PR; code-gate-reviewer-4 F2). Engineer must look (a changed approved test).
- **D13 Guard limit documented.** The guard reads only the configured `APP_BASE_URL`; it cannot see how the server is reached. The limit is written in the `MailDeliveryGuard` Javadoc and `docs/deployment.md`: never make a `response`-mode instance reachable from other machines; production uses the default `smtp`. No extra check: a bind-address check is wrong because the backend binds 0.0.0.0 inside its container in the dev stack; an active-profile check needs a new dev profile (the only profile is `test`) and more config, and still trusts the operator (option B, Research). Behaviour, spec and tests unchanged. Undo: revert the two text edits. Decided by the main agent on the engineer's delegation (engineer's final review, round 2). Engineer must look (access).
- **D6 Docs.** `docs/deployment.md` already describes `TEACHDASH_MAIL_DELIVERY`, so it gets one line on the loopback rule. Routine.

Research (done): R17 refused only an https base URL by a string prefix; blank and unknown modes were already refused; R18 returns an empty 202 on any base URL; the only profile is `test` (`response`, `127.0.0.1`); the dev stack and CI e2e use `http://localhost:8081`, `ApiTest` uses `http://localhost:5173`; production uses `smtp`. Option A breaks only `PasswordResetNonLocalBaseUrlTest` (R18-S19). Option B (a dev profile) needs more files and still trusts the operator.

## Why

Admin and teacher endpoints return a set-password link in the response in `response` mode. The guard refuses only an https base URL, so a deployment on `http://school.example` with `response` mode set by mistake would hand out account-takeover links to anyone who can read those responses. The guard should read the setting that says where the links point.

## What changes

- R17: `response` mode starts only on a loopback `APP_BASE_URL` host (D1); the requirement text names the blank or unknown mode (D2) and names the link endpoints (D8, replacing D5). R17-S7 to R17-S12 are new.
- R18 (D3): the text says "on any base URL response mode starts with"; R18-S19 starts from `http://127.0.0.1:5173`.
- One production change: `MailDeliveryGuard`.

## Out of scope

- Allowing a LAN IP or a service name in `response` mode (D4).
- A dev profile, new properties, infra or config changes (dev stack and CI already use localhost).
- Changing which endpoints return a link, or the mail templates.

## Capabilities

- `accounts`: MODIFIED R17, R18. No ADDED requirements. Backend only.

## Impact

- Backend: `MailDeliveryGuard` (and its Javadoc); the comment in `application.properties` (about line 81); tests `MailDeliveryGuardTest`, `PasswordResetNonLocalBaseUrlTest`. `docs/deployment.md`: one line. No migration, no new dependency.
