# Design

## Context

Motivation and measurements: proposal.md. Each `e2e` job builds its own stack and runs one project with 2 workers. Neither `fullyParallel` nor `describe.configure` is used, so Playwright shards by file, and no single file takes over 2 min.

## Decisions

The whole diff of job `e2e` in `.github/workflows/ci.yml`:

- A matrix axis `shard: [1, 2]` next to `project`, with a short comment that Playwright splits by file.
- Env `SHARD: ${{ matrix.shard }}`.
- The run step: `npm run test:e2e -- --project="$PROJECT" --shard="$SHARD/2"`.
- The artifact name: `playwright-output-${{ matrix.project }}-${{ matrix.shard }}`.
- Unchanged: both time limits, `include`, the browser cache key, `ci-ok`, `main-red`.

In `CONTRIBUTING.md`, one sentence in the CI paragraph, after the one on the e2e suite of `main`: each project runs there in two shards.

Expected split (`--list` at c3a2e64c, each project): 1270 tests in 71 files = 671 in 32 files (shard 1) + 599 in 39 files (shard 2); for phone-safari the two lists were compared: they do not overlap and their union is the full list. By test time the split is about 41 % / 59 %, so the projected step time is 6.6 / 9.4 min for the last phone-safari run (16.0) and about 8.5 / 13 min for the timed out run 51291997004, counting the tests it did not reach.

Rejected:

- A higher limit: it moves the problem and makes a red run take longer to be known.
- Shards for phone-safari only: it needs a hand-made entry per shard and leaves desktop-chromium a 3 min margin.
- More workers: there are 2 on the 4-vCPU runner that also runs the stack; more load brings back timing flakes, and Linux WebKit is the flaky one.
- `fullyParallel`: it changes test isolation inside a file.
- A job `name: e2e (${{ matrix.project }})` to keep the old `main red` titles: two jobs with one name cannot be told apart in the run list or matched to their artifact, and `backend` already has numbered shards and `main red: backend 2 ...` titles. Undo of this choice: one `name:` line.

## Risks / Trade-offs

- [6 e2e jobs double the exposure to infrastructure failures] -> none in the 54 jobs of the last 18 finished runs, but setup steps failed before that window (#814, #838, #839, #842); accepted (proposal Clarifications 3).
- [The shards are uneven, and the split moves as files are added] -> the slower one is projected at 13 min at worst; the run on the branch checks at most 13 min, and a slower shard means three shards (tasks 2.3).
- [The new job names give new `main red` titles] -> accepted: a test that fails on all 3 projects still gives 3 titles (its shard is the same on each), but an infrastructure failure can give up to 6, and a new spec file can move a test to the other shard and so to another title. Old issues: proposal Clarifications 5.
- [A failed job is needed to see the new artifact names in a run] -> they are checked in the diff.

## Migration plan

The merge takes effect on the next `main` run; nothing is deployed. No Flyway migration. Rollback: revert the commit.
