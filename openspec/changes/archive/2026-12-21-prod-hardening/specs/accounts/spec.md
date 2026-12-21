## ADDED Requirements

### Requirement: R24 Session and CSRF cookies are Secure when configured
When `server.servlet.session.cookie.secure` is `true`, the `SESSION` and `XSRF-TOKEN` cookies SHALL carry `Secure` on every response that sets them (including the `XSRF-TOKEN` rotated by login), whatever the scheme of the request and whether it has `X-Forwarded-Proto`. When the property is unset, the flag SHALL follow the request as before (Secure when the request is https, also through `X-Forwarded-Proto: https`). The shipped configuration and `infra/docker-compose.yml` leave it unset.

#### Scenario: accounts/R24-S1 The property true makes both cookies Secure on a plain request
- **GIVEN** `server.servlet.session.cookie.secure` is `true` and a teacher account
- **WHEN** a plain http request without `X-Forwarded-Proto` obtains the `XSRF-TOKEN` cookie and the teacher logs in
- **THEN** every `XSRF-TOKEN` and `SESSION` `Set-Cookie` header of those responses has `Secure`, including the `XSRF-TOKEN` rotated by login

#### Scenario: accounts/R24-S2 With the property unset a plain request gets no Secure flag
- **GIVEN** the property is unset (the default) and a teacher account
- **WHEN** a plain http request without `X-Forwarded-Proto` obtains the `XSRF-TOKEN` cookie and the teacher logs in
- **THEN** neither the `XSRF-TOKEN` nor the `SESSION` `Set-Cookie` header has `Secure`

#### Scenario: accounts/R24-S3 With the property unset a proxied https request keeps Secure
- **GIVEN** the property is unset and a teacher account
- **WHEN** a request with `X-Forwarded-Proto: https` obtains the `XSRF-TOKEN` cookie and the teacher logs in
- **THEN** the `XSRF-TOKEN` and `SESSION` `Set-Cookie` headers both have `Secure`

### Requirement: R25 A failed session insert logs no bound value
When a batch insert of session attributes fails on a database constraint, the application log SHALL NOT contain the Postgres error detail or the statement text with its bound values, and the log SHALL still hold the ERROR event of `LastResortErrorFilter` for the failure. The Postgres server log is out of scope.

#### Scenario: accounts/R25-S1 A failed session attributes batch insert leaves the value out of the log
- **GIVEN** a constraint on `spring_session_attributes` that rejects a row, a session attribute holding the distinctive value "ZXQ-bound-value", and the application log captured
- **WHEN** a request stores that attribute in a new session and the batch insert fails on the constraint
- **THEN** the request ends in an error response, the captured application log holds the ERROR event of `LastResortErrorFilter` for the failure, and its text (message and stack trace) does not contain "ZXQ-bound-value"
