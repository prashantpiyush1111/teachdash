# implementer-1 (pass 1, task 1.1)
Test: LiveAnswerUpdatedApiTest R12-S5 now has a third free-text item "Say thanks.", locked via lockByHomework; the student stream must get 3 answer-updated (first, second, third) and no more; the teacher stream 3 answer-saved.
Mutation (reverted, `git diff backend/src/main` empty): AnswerResetService.resetLesson line 68 `answered.forEach(` -> `answered.stream().limit(1).forEach(` (limit(2) did not fail: the first item is already deleted by the item reset, so only two remain).
Command (from backend/): ./gradlew test --tests '*LiveAnswerUpdatedApiTest'
Output: "[live-lesson/R12-S5] ... FAILED / java.lang.AssertionError at LiveAnswerUpdatedApiTest.java:198" (awaitEvents(annaStream, 3), in THEN); 8 tests completed, 1 failed.
Green run after revert: 8 tests, 0 failures. scripts/check-scenario-coverage.sh: OK all 3503 scenarios have a test.
Note: gradle runs from backend/ (root `./gradlew test` fails to find the task).
