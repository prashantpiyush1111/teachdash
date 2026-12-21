## MODIFIED Requirements

### Requirement: R12 A teacher's change to an answer is announced to the student and to the teacher's streams after commit
A teacher's verdict set or taken back, comment set or removed, or reset (`answers` R10, R12, R16) SHALL after commit send `answer-updated` with only `{itemId}` to each student stream, one per change or deleted answer, only if the student is in an active session on that lesson; a verdict or comment also sends `answer-saved` to the teacher's streams (reset: R11). Other streams get nothing. A clear with nothing set still announces; a refused (409 `ANSWER_CHANGED`) or rolled-back one sends nothing.

#### Scenario: live-lesson/R12-S1 A verdict set reaches the student and the teacher's streams
- **GIVEN** an active session of teacher A on the lesson "Greetings" with the students "Anna" and "Boris", open streams of teacher A (two tabs), "Anna" (two tabs) and "Boris", and a voice-recording item answered by both
- **WHEN** teacher A sets the verdict `correct` on the answer of "Anna" through `answers` R10
- **THEN** both streams of "Anna" receive one `answer-updated` whose data is exactly `itemId`, both streams of teacher A receive one `answer-saved` with the ids of "Anna" and the item, the verdict is already readable by "Anna" through `answers` R8 (her own answers) when the event arrives, and the stream of "Boris" receives nothing

#### Scenario: live-lesson/R12-S2 A verdict taken back is announced, with Cyrillic data
- **GIVEN** an active session of teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова", open streams of the teacher and the student, and a voice-recording item whose answer has the verdict `wrong`
- **WHEN** the teacher takes the verdict back through `answers` R10
- **THEN** the student's stream receives one `answer-updated` with exactly `itemId`, the teacher's stream receives one `answer-saved`, and the whole text of both events contains neither "Анна Иванова" nor "wrong"

#### Scenario: live-lesson/R12-S3 A comment set is announced
- **GIVEN** an active session of teacher A on the lesson "Greetings" with the student "Anna", open streams of teacher A and "Anna", and an answered item
- **WHEN** teacher A sets the comment "Хорошо, but check the verb" on the answer through `answers` R12
- **THEN** the student's stream receives one `answer-updated` with exactly `itemId`, the teacher's stream receives one `answer-saved`, and the whole text of both events does not contain the comment

#### Scenario: live-lesson/R12-S4 A comment removed is announced
- **GIVEN** the session and streams of R12-S3 and an answer that has the comment "Good"
- **WHEN** teacher A removes the comment through `answers` R12
- **THEN** the student's stream receives one `answer-updated` and the teacher's stream receives one `answer-saved`, with the ids of the item and of "Anna"

#### Scenario: live-lesson/R12-S5 A teacher's reset is announced to the student per deleted answer
- **GIVEN** an active session of teacher A on the lesson "Greetings" with the student "Anna" who answered three items, the third locked by homework (as R11-S3 words it), open streams of teacher A and "Anna"
- **WHEN** teacher A resets the answer of the first item and then resets the lesson through `answers` R16
- **THEN** the student's stream receives one `answer-updated` for each of the three items, the locked one included, in any order, the teacher's stream gets its `answer-saved` as R11-S3 says, and the student's stream never receives `answer-saved`

#### Scenario: live-lesson/R12-S6 A non-participant and a session that is ended or expired get nothing
- **GIVEN** teacher A with the students "Anna" (in the active session) and "Вера" (not in the session), each with an answered item, an open stream of "Anna" and an open teacher stream
- **WHEN** teacher A sets a verdict and a comment on the answer of "Вера", then the session is ended and teacher A sets a verdict on the answer of "Anna", and in a new session the clock passes the maximum duration and teacher A resets the answer of "Anna"
- **THEN** all calls answer 204 and neither the student streams nor the teacher's streams receive `answer-updated` or `answer-saved` for them

#### Scenario: live-lesson/R12-S7 Another teacher's student gets nothing
- **GIVEN** teacher A with an active session and the student "Anna", teacher B with the student "Boris" in an active session of teacher B, and open streams of both teachers and of both students
- **WHEN** teacher A sets a verdict on the answer of "Boris" through `answers` R10
- **THEN** the response is 404 `NOT_FOUND`, and no stream of "Boris", teacher B, teacher A or "Anna" receives an event

#### Scenario: live-lesson/R12-S8 A refused or rolled-back change sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", open streams of teacher A and "Anna", an answered item and a gap-fill item whose answer is checked by the system
- **WHEN** teacher A sets a verdict on the auto-checked answer, sends a verdict with a `submittedAt` older than the answer's last change (409 `ANSWER_CHANGED`), and the comment of an answer runs inside a transaction that is rolled back after it returned
- **THEN** the responses are 409 `ANSWER_AUTO_CHECKED` and 409 `ANSWER_CHANGED`, the rolled-back comment is not stored, and neither stream receives `answer-updated` or `answer-saved` for any of them, only keepalive comments

#### Scenario: live-lesson/R12-S9 A verdict clear and a comment clear with nothing set are still announced
- **GIVEN** an active session of teacher A with the student "Anna", open streams of teacher A and "Anna" and an answer with no verdict and no comment
- **WHEN** teacher A takes the verdict back and removes the comment through `answers` R10 and R12
- **THEN** both calls answer 204 and the student's stream receives two `answer-updated` and the teacher's stream two `answer-saved`, one for each call
