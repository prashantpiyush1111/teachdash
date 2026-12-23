## MODIFIED Requirements

### Requirement: R5 Translated API errors

When a request fails, the API client SHALL give the caller a translated message for the problem `code` (a code without a translation, or a non-problem response, gives a generic one), the `{field, code}` entries of `errors` in order, and `limitBytes`, an optional number read from the problem body. One exported parser, taking the status, the Content-Type and the body text, SHALL serve `apiRequest` and the upload function alike.

#### Scenario: web-client/R5-S1 Known problem code gives its translated message
- **GIVEN** the backend answers with a problem response with code `WRONG_PASSWORD`
- **WHEN** the API client handles the response
- **THEN** the caller gets the translated message for `WRONG_PASSWORD`

#### Scenario: web-client/R5-S2 Unknown code or non-problem response gives the generic message
- **GIVEN** the response has a code without a translation, or is not a problem response
- **WHEN** the API client handles the response
- **THEN** the caller gets the generic translated error message

#### Scenario: web-client/R5-S3 Real backend error is recognised as a problem response
- **GIVEN** the local stack is running
- **WHEN** a client sends a login with an empty body and the headers the API client uses
- **THEN** the response has content type `application/problem+json` and code `VALIDATION_FAILED`

#### Scenario: web-client/R5-S4 Failed login message does not repeat the link hint
- **GIVEN** the backend answers with a problem response with code `INVALID_CREDENTIALS`
- **WHEN** the API client handles the response
- **THEN** the caller gets a message saying the email and password do not match
- **AND** the message says nothing about a link or setting a password

#### Scenario: web-client/R5-S5 Field errors reach the caller
- **GIVEN** the backend answers with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "email", code: "INVALID_FORMAT"}, {field: "name", code: "TOO_LONG"}]`
- **WHEN** the API client handles the response
- **THEN** the caller gets the translated message for `VALIDATION_FAILED` and the field errors `email` `INVALID_FORMAT` and `name` `TOO_LONG`, in that order

#### Scenario: web-client/R5-S6 Broken field errors are left out
- **GIVEN** the backend answers with code `VALIDATION_FAILED` and, one response at a time, no `errors`, `errors` that is the string "x", `errors` `[]`, and `errors` `[{field: 1, code: "REQUIRED"}, {field: "name"}, {field: "email", code: "REQUIRED"}]`
- **WHEN** the API client handles each response
- **THEN** the caller gets the translated message for `VALIDATION_FAILED` each time, no field errors for the first three, and only `email` `REQUIRED` for the last

#### Scenario: web-client/R5-S7 limitBytes reaches the caller
- **GIVEN** the backend answers with a problem response with status 413, code `FILE_TOO_LARGE` and `limitBytes` 10485760, and one response at a time `limitBytes` that is the string "x", `-5`, `1.5`, and absent; and a 413 that is not a problem response
- **WHEN** the API client handles each response
- **THEN** the caller gets the translated message for `FILE_TOO_LARGE` and `limitBytes` 10485760 for the first
- **AND** no `limitBytes` for the string, the negative number, the fraction and the absent one, and for the response that is not a problem response

#### Scenario: web-client/R5-S8 The request and the upload build the same ApiError
- **GIVEN** the exported problem parser, `apiRequest` and the upload function `uploadMedia` (a Vitest test with a fake `fetch` and a fake `XMLHttpRequest`)
- **WHEN** each handles the same answers: a problem response with code, `errors` and `limitBytes`, a problem response that is not valid JSON, and a response that is not a problem response
- **THEN** the parser called with the status, the Content-Type and the body text, and the `ApiError` of `apiRequest` and of `uploadMedia`, hold the same status, code, translated message, field errors, `limitBytes` and `isProblem`
- **AND** for a 401 and for a 403 with code `FORBIDDEN` the upload calls the unauthorized and the forbidden handler under the same rules as `apiRequest` (web-media/R2-S4)
