# plans Specification

## Purpose
The catalogue of tiers a teacher can be on, with the limits of each, kept in the database and read by the admin and teachers.

## Requirements

### Requirement: R1 The platform stores the tiers and keeps them valid
The database SHALL hold three tiers: `free` (rank 1, default, 5 students, 1073741824 media bytes, 200000 daily LLM tokens), `standard` (rank 2, 30, 5368709120, 500000) and `pro` (rank 3, 200, 21474836480, 2000000). It MUST refuse a change that leaves a repeated code or rank, a rank or limit not above 0, a missing code, rank, limit or default flag, or a default flag that is not true exactly for rank 1.

#### Scenario: plans/R1-S1 The free tier keeps today's limits
- **GIVEN** the application's main configuration without environment variables, not the test profile's
- **WHEN** the stored `free` tier is read
- **THEN** its media quota equals `teachdash.media.quota-bytes` read from that configuration
- **AND** its daily LLM tokens equal the default teacher daily limit read from that configuration

#### Scenario: plans/R1-S2 A tier that breaks the default rule is refused
- **GIVEN** the three seeded tiers
- **WHEN** a fourth tier with an unused rank is inserted marked default, or `standard` is updated to default, or `free` is updated to not default, or `free` is updated to a missing default flag
- **THEN** the database refuses each one, for the rule it breaks

#### Scenario: plans/R1-S3 A repeated or missing code or rank and a rank not above 0 are refused
- **GIVEN** the three seeded tiers
- **WHEN** a tier is added with the rank of `standard`, or with the code `free`, or with rank 0, or with rank -1, or without a rank, or without a code, everything else in it valid
- **THEN** the database refuses each one, for the rule it breaks

#### Scenario: plans/R1-S4 A limit that is not positive or is missing is refused
- **GIVEN** the three seeded tiers
- **WHEN** a fourth tier is added with one of its three limits 0, -1 or missing, for each limit in turn, the rest valid
- **THEN** the database refuses each one, for the rule it breaks
- **AND** a fourth tier with all three limits 1 is accepted

### Requirement: R2 The admin and teachers read the tier catalogue
`GET /api/plans` SHALL answer an admin or a teacher with 200 and every tier ordered by rank ascending, each exactly `{code, rank, isDefault, maxStudents, mediaQuotaBytes, llmDailyTokens}` with JSON numbers, not to be stored by caches. A student MUST get 403 `FORBIDDEN` and a request without a session 401 `UNAUTHENTICATED`. The catalogue MUST NOT be changeable over HTTP.

#### Scenario: plans/R2-S1 An admin reads the three tiers in rank order
- **GIVEN** an admin, and the `free` row is the one written last
- **WHEN** the admin calls `GET /api/plans`
- **THEN** the answer is 200 with a `Cache-Control` that contains `no-store` and exactly this body, so exactly one tier is the default and it is first
  `[{"code":"free","rank":1,"isDefault":true,"maxStudents":5,"mediaQuotaBytes":1073741824,"llmDailyTokens":200000},{"code":"standard","rank":2,"isDefault":false,"maxStudents":30,"mediaQuotaBytes":5368709120,"llmDailyTokens":500000},{"code":"pro","rank":3,"isDefault":false,"maxStudents":200,"mediaQuotaBytes":21474836480,"llmDailyTokens":2000000}]`

#### Scenario: plans/R2-S2 A teacher reads the same catalogue
- **GIVEN** a teacher
- **WHEN** the teacher calls `GET /api/plans`
- **THEN** the answer is 200 with the same body as in R2-S1

#### Scenario: plans/R2-S3 A student and a client without a session read nothing
- **GIVEN** a student and a client with no session
- **WHEN** the student calls `GET /api/plans`, `HEAD /api/plans` and `GET /api/plans/free`, and the other client calls `GET /api/plans`
- **THEN** the student's answers are 403, with code `FORBIDDEN` where the answer has a body
- **AND** the client without a session gets 401 `UNAUTHENTICATED`
- **AND** no body names a tier

#### Scenario: plans/R2-S4 The catalogue cannot be changed over HTTP
- **GIVEN** an admin, a teacher and a student, each sending a valid CSRF header
- **WHEN** each of them calls `POST`, `PUT`, `PATCH` and `DELETE` on `/api/plans` and on `/api/plans/free`
- **THEN** the admin and the teacher get 405 `METHOD_NOT_ALLOWED` on `/api/plans` and 404 `NOT_FOUND` on `/api/plans/free`
- **AND** the student gets 403 `FORBIDDEN` on both paths
- **AND** the stored tiers are unchanged
