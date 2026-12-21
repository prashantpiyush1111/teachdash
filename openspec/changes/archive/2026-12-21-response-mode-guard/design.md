# Design

## Context

- `MailDeliveryGuard` (`accounts/domain`) is a component whose constructor throws `IllegalStateException` at start-up. It rejects a blank raw `teachdash.mail.delivery` and `response` with a base URL that starts with `https://` after trim and lower-casing. An unknown mode fails earlier, in the enum binding.
- Every config that starts in `response` mode already uses a loopback host: `application-test.properties` (`127.0.0.1`), `ApiTest` (`http://localhost:5173`), the dev stack and CI e2e (`http://localhost:8081`). Production uses `smtp` and has no mode variable.
- Only `PasswordResetNonLocalBaseUrlTest` (R18-S19) starts `response` mode on a non-loopback URL.

## Goals / Non-Goals

Goals: `response` mode, which returns set-password links in responses, cannot start where the links point at a non-local host. Non-goals: a LAN IP or a compose service name in `response` mode (D4: no current use; a developer who needs one can use the `smtp` mode or `localhost`); a dev profile; changing endpoints.

## Decisions

The decisions D1-D6 are in the proposal's Clarifications; the technical form follows.

### D1. The check in `MailDeliveryGuard`
- In `response` mode the guard trims the base URL and parses it with `java.net.URI`. It refuses when the parse fails, when the scheme is not `http` (case-insensitive; so `https`, `ftp` and a missing scheme, as in `//localhost`, are refused, D7), or when `getHost()` is null or not, ignoring case, one of `localhost`, `127.0.0.1`, `[::1]`. The host comes from the parsed URI, so `localhost.evil.example` and `localhost@evil.example` (host `evil.example`) are refused, and `localhost:8081` (scheme `localhost`, no host) and a blank value too.
- The message names `teachdash.mail.delivery` and `APP_BASE_URL` and does not repeat the value. `smtp` mode is not checked.
- The blank-mode check and the enum binding stay as they are (D2).

### D3. A changed approved test
`PasswordResetNonLocalBaseUrlTest` (R18-S19) changes only its GIVEN base URL to `http://127.0.0.1:5173`, plus a rename of the class if the implementer wants (optional); the assertions stay. It is a changed approved test, logged as a run decision (proposal D3). The `@TestPropertySource` override of `APP_BASE_URL` stays the mechanism. Undo: restore the old URL together with the old guard.

## Risks / Trade-offs

- A real deployment that sets `TEACHDASH_MAIL_DELIVERY=response` on a non-local URL no longer starts. That is the aim; the start-up error says what to change.
- `[::1]` is the only IPv6 form; `[0:0:0:0:0:0:0:1]` is refused. Acceptable: nothing uses it.
- The guard checks the configured base URL only, not the network exposure. A `response`-mode instance with a loopback `APP_BASE_URL` that is reachable from other machines (changed port mapping, reverse proxy, tunnel) hands out set-password links. Documented as an operator rule (proposal D13).

- Known limitation: R18-S19 keeps its title ("not loopback") though its GIVEN is loopback now; a later change fixes it (issue #784).

## Migration

None.
