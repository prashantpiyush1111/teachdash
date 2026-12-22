# Design

## Context

`backend` (three shards), `e2e` (three projects) and `format` each set up Gradle with `gradle/actions/setup-gradle@8da46b539cd8fe6ab27ca75128919a18d757604c` and `cache-provider: basic`. At that SHA the basic provider (`sources/src/cache-service-basic.ts`) caches `~/.gradle/caches` and `~/.gradle/wrapper` under `setup-java-<OS>-<arch>-gradle-<hash>`, passes no restore keys and skips the save on an exact hit. `format` saves first, with only what `spotlessCheck` needed (proposal, "Why").

## Goals / Non-Goals

**Goals:** a cache entry that holds everything the three jobs resolve; a retry that waits longer and only on download errors.

**Non-Goals:** as in the proposal, "Out of scope".

## Decisions

### `setup-gradle` with the external provider

All three jobs set `cache-provider: external`. Checked at the pinned SHA: `setup-gradle/action.yml` lists `external` as a value, and `sources/src/cache-service-loader.ts` returns a no-op cache service for it, so the action neither restores nor saves the Gradle User Home. It logs "External Caching: Gradle User Home is managed by an external caching provider. This action will not restore or save Gradle User Home." Wrapper validation and the job summary stay. The action exports `GRADLE_USER_HOME` as `~/.gradle` (`sources/src/setup-gradle.ts`), which matches the cached paths.

`cache-disabled: true` would also turn caching off, but `external` states what happens.

### One restore step, identical in the three jobs

Placed right after `setup-gradle`:

```yaml
      - name: Restore the Gradle cache
        id: gradle-cache
        uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0
        with:
          path: |
            ~/.gradle/caches
            ~/.gradle/wrapper
          key: gradle-v1-${{ runner.os }}-${{ hashFiles('backend/**/*.gradle.kts', 'backend/**/gradle-wrapper.properties', 'backend/gradle/*.versions.toml') }}
          restore-keys: |
            gradle-v1-${{ runner.os }}-
```

- The hash covers today `backend/build.gradle.kts`, `backend/settings.gradle.kts` and `backend/gradle/wrapper/gradle-wrapper.properties`. The version catalog pattern matches no file yet; it is there so that a later catalog cannot change versions under an unchanged key.
- The paths must be the same text in restore and save: `actions/cache` derives the entry version from them.
- `cache-hit` (checked in `src/restoreImpl.ts` at the pinned SHA) is `true` on an exact key, `false` on a restore-keys hit (also stated in `restore/action.yml`) and not set on a miss. So `!= 'true'` covers both non-exact cases.
- The paths are the ones the basic provider cached. Spotless 8.12.0 keeps its P2 cache under `<Gradle User Home>/caches/p2-data` (`GradleProvisioner.defaultP2CacheDirectory`), and for Eclipse 4.41 it has an embedded lockfile resolved from Maven repositories (`EquoBasedStepBuilder`, `v4.41.lockfile`), so these paths cover `spotlessCheck` too.

### `format` is the only writer

One step, one call of the retry script (O1), with `CACHE_HIT: ${{ steps.gradle-cache.outputs.cache-hit }}`:

```bash
if [ "$CACHE_HIT" = true ]; then
  "$GITHUB_WORKSPACE/scripts/ci-retry-download" ./gradlew spotlessCheck
else
  "$GITHUB_WORKSPACE/scripts/ci-retry-download" bash -c './gradlew testClasses resolveTestDependencies bootJar spotlessCheck && ./gradlew test --dry-run'
fi
```

What the writer resolves, by consumer:

| Job command | Covered in the writer by |
| --- | --- |
| `backend`: `testClasses resolveTestDependencies` | the same tasks |
| `backend`: `test --dry-run` (resolves `mockitoAgent` while the test task is configured) | the same command |
| `e2e`: `bootJar -x test` (`runtimeClasspath`, which may pick other versions than the test classpath) | `bootJar` |
| `format`: `spotlessCheck` | `spotlessCheck` |

Plugins and the wrapper distribution land in the same directories. `--dry-run` applies to a whole invocation, so it stays a second command.

On `main` and a non-exact hit, after that step succeeded:

```yaml
      - name: Stop the Gradle daemon
        if: github.ref == 'refs/heads/main' && steps.gradle-cache.outputs.cache-hit != 'true'
        working-directory: backend
        run: ./gradlew --stop
      - name: Save the Gradle cache
        if: github.ref == 'refs/heads/main' && steps.gradle-cache.outputs.cache-hit != 'true'
        uses: actions/cache/save@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0
        with:
          path: |
            ~/.gradle/caches
            ~/.gradle/wrapper
          key: ${{ steps.gradle-cache.outputs.cache-primary-key }}
```

- Without a status function an `if` keeps the implied `success()`, so a failed resolve or format check saves nothing and a partial entry cannot stick.
- The key comes from the restore step, so files the build created do not change it.
- The daemon is stopped first: `actions/cache` `examples.md` ("Java - Gradle") says that no daemon should be running, since held locks can break the packing.
- No other job saves. `ci-main` concurrency runs one `main` run at a time.

Consequences, accepted:

- On a pull request with changed Gradle files `format` also does the full resolve (O3) although it will not save, so a compile error fails `format` too; `backend` fails on it anyway.
- On a `main` run that changes Gradle files, `backend` and `e2e` restore before `format` saves; they download the difference once.
- A new entry starts from the previous one (restore-keys), so old versions accumulate until Gradle's own cleanup removes them. The repository uses 3.04 of 10 GB. Raising the `v1` prefix starts clean.

### Writer drift

If a later Gradle edit adds a configuration that no writer task resolves, nothing fails because of the cache: the job that needs it downloads it on every run, with the retry, until the writer command gets the task. A change to the writer command or to another job's Gradle command made only in `ci.yml` does not change the key, so an exact hit is never saved again: the same PR must raise `gradle-v1` to `gradle-v2`. A comment next to the writer command says both.

### `scripts/ci-retry-download <command...>`

A Bash script, because the step, the test and shellcheck all already use Bash.

- Without arguments: a usage line and exit 2.
- Runs the command with stderr merged into stdout, copied to the log while it is written to a temporary file (`tee`), so the output streams; the file is emptied for each try and removed on exit.
- Exit 0: exits 0 at once.
- Failure: exits with the command's own code (`PIPESTATUS`, not `tee`'s), unless the output matches a download pattern and a try is left.
- Patterns (`grep -E`): `Received status code (429|5[0-9][0-9])`, `Could not (GET|HEAD) `, `Read timed out`, `Connection reset`. A compile, test or format failure prints none of them. `Could not GET` with another status (for example 403) is retried too, as A4 lists it.
- Tries: one plus the number of waits. Waits come from `CI_RETRY_WAITS`, default `60 120 240`; the test overrides it. It prints one line before each wait and one when it gives up, and never waits after the last try.

In the steps (`working-directory: backend` stays):

- `backend`: `"$GITHUB_WORKSPACE/scripts/ci-retry-download" bash -c './gradlew testClasses resolveTestDependencies && ./gradlew test --dry-run'`
- `e2e`: `"$GITHUB_WORKSPACE/scripts/ci-retry-download" ./gradlew bootJar -x test`
- `format`: as above.

The download patterns are confirmed only for Gradle's dependency GET from Maven Central. The wording for plugin or formatter resolution and for the wrapper download is not confirmed (proposal, "Known limits").

### The test

`scripts/test-ci-retry-download.sh` writes a fake `gradlew` into a temporary directory. It counts its calls, fails the first N with the real Gradle log text (`Could not GET 'https://repo.maven.apache.org/.../spring-boot-dependencies-4.1.2.pom'. Received status code 429 from server: Too Many Requests`) and then succeeds. With `CI_RETRY_WAITS="0 0 0"`:

| Case | Expected |
| --- | --- |
| N = 0 | exit 0, 1 call |
| N = 1 | exit 0, 2 calls |
| N = 3 | exit 0, 4 calls |
| N = 4 | the command's exit code, 4 calls, 3 waits |
| compile failure with its own exit code | that code, exactly 1 call |

One more case leaves `CI_RETRY_WAITS` unset and puts a fake `sleep` first on `PATH`: the recorded waits are 60, 120 and 240. The cases also check that the fake's output reaches the script's output.

It runs as its own step in `coverage` after `scripts/test-scenario-coverage.sh`, and `scripts/ci-retry-download` and `scripts/test-ci-retry-download.sh` join the shellcheck list of "Workflow scripts". Nothing under `scripts/flow/` changes.

### Timeouts

Waits are 420 s in all. Measured green times: `backend` "Resolve dependencies" median 43 s, max 61 s; `e2e` jar 23-33 s; `format` job 23-30 s.

`format` worst case, estimated (no cold run of the full writer has been measured): set-up and restore 60 s, cold full resolve 150 s (the measured maxima of the three jobs' Gradle work, about 125 s, rounded up), waits 420 s, three failed tries of up to 60 s each 180 s, daemon stop and save 30 s. Sum 840 s, 14 minutes. With failed tries as short as the observed ones (about 4 s) it is still about 11 minutes. Both are over 9 minutes, so `format` goes from `timeout-minutes: 10` to `15` (O2).

`backend` stays at 20 (about 13 at worst) and `e2e` at 35 (about 27 at worst).

No `needs` change.

## Migration

No database migration. Old `setup-java-...` entries are never matched again and expire.

The first `main` run after the merge is cold. What cannot be proven before the merge: the save on `main`, the exact hit of the next run, and the changed `e2e` step on a runner (pull request runs do not run `e2e`). Post-merge check, recorded in the PR block "Proofs" and not a task:

- first `main` run: `format` logs "Cache not found for input keys: gradle-v1-Linux-..." and "Cache saved with key: ..."; `e2e` passes its jar step;
- `gh cache list --key gradle-v1-` shows one entry well above 194 MB (estimated 250-280 MB);
- next `main` run without Gradle changes: every job logs "Cache restored from key: gradle-v1-Linux-<hash>" with that exact hash, `format` runs only `spotlessCheck`, and the resolve and jar steps log no 429.

Rollback: revert the PR.

## Risks / Trade-offs

- [The back-off may not help: no run shows a block lifting on the same runner] → the cache is the main fix; the cost is up to 7 minutes more before a red job.
- [The writer may miss something a job resolves] → proven offline before the merge (tasks); later drift as above.
- [`format` now takes longer on a cold or changed cache] → timeout 15; on an exact hit it is as fast as today plus the restore.
- [The entry is larger than today's] → restore costs some seconds in each job; 10 GB limit not near.
- [The known limits of the proposal] → accepted.
