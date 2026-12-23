# Design

## Context

See proposal.md. The nearest existing pattern is `com.teachdash.languages`: a seeded table, a repository over `JdbcClient`, a component in `domain`, a record DTO and a controller. `ApiExceptionHandler` already gives a framework 405 the code `METHOD_NOT_ALLOWED`, and Spring Security already sends `Cache-Control` with `no-store` by default.

## Goals / Non-Goals

**Goals:** a valid catalogue by database constraints, one read endpoint.

**Non-Goals:** limits lookup per teacher (#459), enforcement, any write path.

## Decisions

### D1 Migration `V43__plans.sql`

```sql
create table plans (
    code              text    not null constraint plans_pkey primary key,
    rank              integer not null constraint plans_rank_uq unique
                              constraint plans_rank_positive check (rank > 0),
    is_default        boolean not null,
    max_students      integer not null constraint plans_max_students_positive check (max_students > 0),
    media_quota_bytes bigint  not null constraint plans_media_quota_positive check (media_quota_bytes > 0),
    llm_daily_tokens  bigint  not null constraint plans_llm_tokens_positive check (llm_daily_tokens > 0),
    constraint plans_default_is_lowest check (is_default = (rank = 1))
);

insert into plans (code, rank, is_default, max_students, media_quota_bytes, llm_daily_tokens) values
    ('free',     1, true,    5,  1073741824,  200000),
    ('standard', 2, false,  30,  5368709120,  500000),
    ('pro',      3, false, 200, 21474836480, 2000000);
```

| Invariant | Held by database | Held by test |
|---|---|---|
| one row per code | `plans_pkey` | R1-S3 |
| ranks unique and above 0 | `plans_rank_uq`, `plans_rank_positive` | R1-S3 |
| at most one default, and it is the lowest rank | `plans_default_is_lowest` with `plans_rank_uq` | R1-S2 |
| a default exists | nothing | R2-S1 (exact list) |
| limits present and above 0 | `not null`, the three `*_positive` checks | R1-S4 |
| code and rank present | `not null` (`code` also by `plans_pkey`) | R1-S3 |
| default flag present | `not null` | R1-S2 |
| exact seed | nothing | R2-S1 |
| `free` keeps today's limits | nothing | R1-S1 |

### D2 Package `com.teachdash.plans`

`api/PlanController`, `api/dto/PlanResponse`, `domain/Plan`, `domain/PlanService`, `persistence/PlanRepository`. It follows `languages`, but `PlanService` reads the table at every call, with no cache: a tier changes only by migration, three rows cost nothing to read, and a test can reorder the rows. The query is `order by rank`. #459 adds `limitsOf` to the service. `bigint` columns map to `long`, so they serialise as JSON numbers.

### D3 Access

In `SecurityConfig`, next to the other role rules and before `anyRequest().authenticated()`:

```java
.requestMatchers("/api/plans", "/api/plans/**").hasAnyRole("ADMIN", "TEACHER")
```

It is there because the path is outside `/api/admin`, `/api/teacher` and `/api/student`, and without a rule any authenticated user, a student too, could read it. It covers all methods and sub paths, so a student gets 403 for them, not 404 or 405. No `@PreAuthorize`: method security is not used.

### D4 Tests

- R1-S1 uses the pattern of `LlmLimitPropertiesTest`: `ApplicationContextRunner` with `ConfigDataApplicationContextInitializer`, the system environment source removed, `LlmUsageConfig`. It reads `teachdash.media.quota-bytes` from the environment and the teacher limit from the bound `LlmLimitProperties` (the property is empty by default, so the number is the default of the record). No test profile: it sets the media quota to 5000.
- `ApiTest.cleanDatabase` also keeps `plans`, as it keeps `languages`; otherwise the first test empties the seed.
- Every probe of R1-S2 to R1-S4, the accepted control too, runs in its own transaction that is always rolled back. A refusal is checked by constraint name, and for a missing value (a limit, the code, the rank or the default flag) by SQL state 23502 and the column. A repeated rank is probed with rank 2 and a new code: rank 1 without the default flag would trip `plans_default_is_lowest` first.
- R2-S1 makes `free` the last written row with `update plans set rank = rank where code = 'free'`, a no-op that moves it physically, so an unordered query fails.
- `TestClient` has no `HEAD`; R2-S3 adds `head` to it.

## Risks / Trade-offs

- [`plans` is not truncated, so a test that changes it leaks into others] -> probes are rolled back; the only committed write is the no-op update.
- [Nothing in the database keeps a default row from being deleted] -> no write path exists; a migration that changes tiers is covered by R2-S1.

## Migration Plan

`V42` belongs to `class-create` (PR #913), which merges first; this change takes `V43`. Before `pr-ready`, `V42__classes.sql` must be on `origin/main`. If it is not, the orchestrator does not mark the PR ready and returns to the main agent, which merges #913 first or decides on a renumbering. The reason: Flyway refuses an older version applied after a newer one, so if `V43` were deployed first, the deploy that brings `V42` would not start. `scripts/check-migration-order.sh` does not catch this merge order. Before the code gate, fetch `main` and check that `V43` is still newer than everything on it. Rollback: the table is additive and nothing references it yet.

Note for #459: its foreign key from a teacher to `plans` is fine with `ApiTest`, which keeps `plans` and truncates the referencing tables.

## Rejected

- A partial unique index on `is_default`: does not tie the default to the lowest rank.
- A trigger for "a default exists": too much for three rows.
- An in-memory catalogue as in `languages`: no need, and it hides the row order from the test.
- Names in the table: the frontend has i18n keys by `code`.
