#!/usr/bin/env bash
# Tests ci-retry-download with a fake gradlew that fails its first FAIL_N calls and then
# succeeds, and a fake sleep that records the waits instead of waiting.
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

failures=0
cases=0

cat >"$work/gradlew" <<'FAKE'
#!/usr/bin/env bash
echo x >>"$CALLS"
call=$(wc -l <"$CALLS")
if [ "$call" -le "$FAIL_N" ]; then
  # Gradle and the wrapper write their errors to stderr.
  echo "$FAIL_TEXT" >&2
  exit "$FAIL_CODE"
fi
echo "BUILD SUCCESSFUL on call $((call))"
FAKE

mkdir "$work/bin"
cat >"$work/bin/sleep" <<'FAKE'
#!/usr/bin/env bash
echo "$1" >>"$SLEEPS"
FAKE
chmod +x "$work/gradlew" "$work/bin/sleep"

get_429="Could not GET 'https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-dependencies/4.1.2/spring-boot-dependencies-4.1.2.pom'. Received status code 429 from server: Too Many Requests"
compile_error="Execution failed for task ':compileJava'. Compilation failed; see the compiler error output for details."

# expect <name> <CI_RETRY_WAITS or "unset"> <failing calls> <failure exit code> <failure text>
#        <expected exit code> <expected calls> <expected waits, space separated>
expect() {
  local name="$1" waits="$2" fail_n="$3" fail_code="$4" fail_text="$5"
  local want_rc="$6" want_calls="$7" want_waits="$8" out rc calls slept want_out
  local -a setting=("CI_RETRY_WAITS=$waits")
  if [ "$waits" = unset ]; then
    setting=(-u CI_RETRY_WAITS)
  fi
  : >"$work/calls"
  : >"$work/sleeps"
  # Only stdout is captured: the fake's stderr has to arrive through the script.
  out=$(env "${setting[@]}" PATH="$work/bin:$PATH" CALLS="$work/calls" SLEEPS="$work/sleeps" \
    FAIL_N="$fail_n" FAIL_CODE="$fail_code" FAIL_TEXT="$fail_text" \
    "$here/ci-retry-download" "$work/gradlew")
  rc=$?
  calls=$(($(wc -l <"$work/calls")))
  slept=$(tr '\n' ' ' <"$work/sleeps")
  slept=${slept% }
  # The output of the last call must be in the script's output.
  want_out="$fail_text"
  if [ "$want_rc" -eq 0 ]; then
    want_out="BUILD SUCCESSFUL on call $want_calls"
  fi
  cases=$((cases + 1))
  if [ "$rc" -eq "$want_rc" ] && [ "$calls" -eq "$want_calls" ] && [ "$slept" = "$want_waits" ] &&
    [[ "$out" == *"$want_out"* ]] && { [ "$fail_n" -eq 0 ] || [[ "$out" == *"$fail_text"* ]]; }; then
    echo "ok   $name"
  else
    failures=$((failures + 1))
    echo "FAIL $name (exit $rc, want $want_rc; calls $calls, want $want_calls; waits '$slept', want '$want_waits')"
    echo "$out"
  fi
}

expect "no failure" "0 0 0" 0 7 "$get_429" 0 1 ""
expect "one 429, then success" "0 0 0" 1 7 "$get_429" 0 2 "0"
expect "three 429, then success" "0 0 0" 3 7 "$get_429" 0 4 "0 0 0"
expect "four 429, gives up with the command's code" "0 0 0" 4 7 "$get_429" 7 4 "0 0 0"
expect "compile failure is not retried" "0 0 0" 4 3 "$compile_error" 3 1 ""

# One case per pattern; each line matches only its own pattern.
wrapper_url="https://services.gradle.org/distributions/gradle-9.8.2-bin.zip"
while IFS= read -r line; do
  expect "retries: $line" "0 0 0" 1 7 "$line" 0 2 "0"
done <<LINES
Received status code 503 from server: Service Unavailable
Could not HEAD 'https://repo.maven.apache.org/maven2/a.pom'.
> Read timed out
> Connection reset
Server returned HTTP response code: 429 for URL: $wrapper_url
Downloading from $wrapper_url failed: timeout (10000ms)
HEAD request to $wrapper_url failed: response code (503)
LINES

expect "default waits" unset 3 7 "$get_429" 0 4 "60 120 240"

echo "$((cases - failures))/$cases cases passed"
[ "$failures" -eq 0 ]
