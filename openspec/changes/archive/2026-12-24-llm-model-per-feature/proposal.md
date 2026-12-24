# Proposal

## Why

One `LLM_MODEL` serves the whole application (issue #938). Translation is a short text call that should be fast and
cheap; import extraction reads page images and may need a stronger, slower model. With one setting one of the two gets
the wrong model.

## Clarifications

The brief's decisions D1-D9, each decided by the main agent on the engineer's delegation.

- **D1** (decided by the main agent on the engineer's delegation): the LLM properties get the two optional models, the
  resolved model of a feature (its own value if not blank, else `LLM_MODEL`) and whether a feature is configured; every
  reader of the model uses them. An unknown or null feature uses `LLM_MODEL`. Feature names become shared constants in
  the `llm` package; the client interface stays and there is no enum. Reason: one place resolves the model for the
  request, the usage row and the cache key, and existing calls pass a null or arbitrary feature (llm/R4-S1).
- **D2** (decided by the main agent on the engineer's delegation): `LLM_MAX_TOKENS_FIELD` stays one value for the
  application. Reason: there is one base URL and one provider, and a per-feature override with a fallback can be added
  later without breaking a configuration. The issue asked to decide this in the spec: it goes to "Decisions to check".
- **D3** (decided by the main agent on the engineer's delegation): blank or whitespace means unset. Model values are not
  trimmed, as today. Reason: trimming would change existing cache keys.
- **D4** (decided by the main agent on the engineer's delegation): with `LLM_MODEL` blank and one override, only that
  feature works and the other answers 503 `LLM_UNAVAILABLE`; with both overrides both work and nothing is logged.
  Reason: a feature is configured when the base URL, the key and its resolved model are set (issue scope).
- **D5** (decided by the main agent on the engineer's delegation): the start-up WARN stays one line and names the
  features that are not configured, never a URL or a key. Reason: the operator sees which feature is off and nothing
  sensitive is logged.
- **D6** (decided by the main agent on the engineer's delegation): the cache key uses the resolved translation model,
  with no migration and no cleanup of old rows, and the `llm_usage` row holds the resolved model of its call. Reason: a
  new translation model must not serve the old model's answers, and old cache rows expire by themselves.
- **D7** (decided by the main agent on the engineer's delegation): llm R3 is modified and llm R7 is added;
  translation R2 is modified only if its text would be wrong otherwise; content-import does not change. Reason: the
  behaviour that changes is the `llm` capability's. translation R2 stays unmodified: its "model" and "configured model
  id" remain correct for the resolved translation model.
- **D8** (decided by the main agent on the engineer's delegation): fake provider only, with no real key and no paid
  call, in tests and in any manual check. Reason: a paid call is not covered by the delegation.
- **D9** (decided by the main agent on the engineer's delegation): `application.properties`,
  `infra/docker-compose.yml`, `.env.example` and `docs/deployment.md` name both variables, and a check proves that they
  reach the container configuration. Reason: a variable missing from either mapping is silently ignored.

Added after spec critique round 1:

- **D10** (decided by the main agent on the engineer's delegation): all four low findings are accepted. A blank key or
  base URL gets its own case with both feature models set (llm/R3-S7); an untrimmed model value is proven (llm/R7-S3);
  D2 is stated in llm R7 and proven (llm/R7-S1); the test configuration pins both feature models empty, so a
  developer's shell cannot change a test result.

## Research

One angle, agreed by the main agent on the engineer's delegation: who reads the model name and what depends on it.
Conclusion: the readers are the request body, the `llm_usage` row, the translation cache key, the configured check and
the start-up warning; translation and import are the only two users of the model; no open PR touches the `llm` spec.
Not checked: how OpenRouter handles the two token-limit fields.

## What Changes

- Two optional settings, `LLM_MODEL_TRANSLATION` and `LLM_MODEL_IMPORT`. A blank or unset value falls back to
  `LLM_MODEL`, so an existing configuration works unchanged.
- The resolved model goes into the request body, the `llm_usage` row and the translation cache key.
- A feature is configured when the base URL, the key and its resolved model are set; otherwise only that feature
  answers 503 `LLM_UNAVAILABLE`, and one start-up WARN names the features that are not configured.
- Configuration and deployment documentation name the two variables.
- #438 chooses a model that, with this change, sets `LLM_MODEL_IMPORT` only; the translation model is chosen
  separately.

## Out of Scope

- Two providers at once, a model per teacher or per tier, separate token limits per feature.
- A token-limit field name per feature (D2).
- A change to the translation or content-import specs, a migration, a cleanup of old usage or cache rows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `llm`: R3 (configured per feature, the start-up warning) is modified; R7 (each feature uses its resolved model) is
  added.

## Impact

- Backend: the `llm` package, the translation service (cache key, feature name), the import extraction service
  (feature name). No API, database or frontend change, no new dependency.
- Configuration: `application.properties`, `infra/docker-compose.yml`, `.env.example`, `docs/deployment.md`.
- Changing the translation model makes cached translations of the old model miss, so there are more provider calls
  for a while.
