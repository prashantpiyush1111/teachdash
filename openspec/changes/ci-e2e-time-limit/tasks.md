# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section, no Red step, no tests gate. No test is skipped, retried or changed.

## 1. Edits

- [ ] 1.1 Shard job `e2e` in `.github/workflows/ci.yml` (design, Decisions). Proof: `actionlint` if available locally, else a YAML parse; the diff shows both time limits, `include`, the browser cache key, `ci-ok` and `main-red` unchanged, the artifact name with the shard, and no new action, permission, service, dependency or runner size.
- [ ] 1.2 Add the sentence about the two shards to the CI paragraph of `CONTRIBUTING.md`. Proof: the diff; `git diff --stat main...HEAD` shows no file under `frontend/`, `backend/` or `scripts/`.

## 2. Proofs

- [ ] 2.1 On the head, for each of the 3 projects, run `--list` in full and with `--shard=1/2` and `--shard=2/2`. Proof: the two shard totals add up to the full total.
- [ ] 2.2 Run `gh workflow run ci.yml --ref ci-e2e-time-limit`. Proof: the run URL with 6 e2e jobs and `ci-ok` green; per project the "Running N tests" of both shards add up to the `--list` total. Any failed test is explained, not rerun until green.
- [ ] 2.3 Compare the "Run Playwright" durations of that run with the last `main` run. Proof: a table of the durations per job; every shard takes at most 15 min.
- [ ] 2.4 Publish `scripts/flow/pr-block proofs <file>` with the proofs above; artifact names are read from the diff (seen in a run only if a job fails). Proof: the PR description shows the block.
- [ ] 2.5 Publish `scripts/flow/pr-block decisions <file>` with the run decisions of the proposal. Proof: the PR description shows the block.

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review. `pr-draft` writes `Closes #817`, but the issue stays open after the merge: the main agent watches it, and decides about the open `main red` issues with the old titles.
