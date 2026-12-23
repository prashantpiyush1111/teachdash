package com.teachdash.schedule.api;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.answers.support.HeldLock;
import com.teachdash.schedule.support.ScheduleApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** schedule R1: a teacher creates a class with one own student. */
class ClassCreateApiTest extends ScheduleApiTest {

	private static final List<String> NULLABLE_WHEN_NOT_SENT = List.of("meetingUrl", "whiteboardUrl", "comment",
			"status", "originalStartsAt", "seriesId");

	private static final String LOCK_TEACHER = "select 1 from users where id = ? for update";

	/** The lock a deactivation's plain update takes; it is weaker than a removal's for update. */
	private static final String LOCK_TEACHER_AS_UPDATE = "select 1 from users where id = ? for no key update";

	private static final String REMOVE_STUDENT = "delete from teacher_students where teacher_id = ? and student_id = ?";

	@Autowired
	private DataSource dataSource;

	private static Map<String, Object> created(Response response) {
		response.then().statusCode(201).header("Cache-Control", equalTo("no-store"));
		Map<String, Object> created = response.jsonPath().getMap("$");
		assertEquals(TEACHER_KEYS, created.keySet());
		return created;
	}

	/** Sends a create, commits the held transaction once the create waits behind it, and returns the answer. */
	private Response createBehind(HeldLock lock, TestClient client, Map<String, Object> body) throws Exception {
		ExecutorService pool = Executors.newSingleThreadExecutor();
		try {
			Future<Response> request = pool.submit(() -> create(client, body));
			lock.awaitNewWaiter(jdbc, new HashSet<>(), "the create", request);
			lock.commit();
			return request.get(30, TimeUnit.SECONDS);
		}
		finally {
			pool.shutdownNow();
		}
	}

	@Test
	@DisplayName("[schedule/R1-S1] A class is created and answered with every property, in en and ru")
	void aClassIsCreatedAndAnsweredWithEveryProperty() {
		// given a logged-in teacher A with the students "Anna Smith" and "Анна Иванова"
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna Smith", "anna@example.com");
		UUID russianAnna = student(teacher, "Анна Иванова", "anna.ru@example.com");
		TestClient client = loggedInAs("a@example.com");
		String meetingUrl = "https://meet.example.com/a";
		String whiteboardUrl = "HTTP://board.example.com/б?x=1";
		String comment = "Bring the homework";
		String russianComment = "Повторить падежи\nи «времена» 🙂";
		Map<String, Object> body = with(with(body(anna), "meetingUrl", meetingUrl), "whiteboardUrl", whiteboardUrl);

		// when teacher A creates a class for each of them
		Response english = create(client, with(body, "comment", comment));
		Response russian = create(client, with(with(body, "studentId", russianAnna.toString()), "comment",
				russianComment));

		// then both responses are 201 no-store with exactly the properties of a class, as sent
		List<Response> responses = List.of(english, russian);
		List<UUID> students = List.of(anna, russianAnna);
		List<String> names = List.of("Anna Smith", "Анна Иванова");
		List<String> comments = List.of(comment, russianComment);
		for (int i = 0; i < 2; i++) {
			Map<String, Object> created = created(responses.get(i));
			assertEquals(students.get(i).toString(), created.get("studentId"));
			assertEquals(names.get(i), created.get("studentName"));
			assertEquals("2026-03-01T10:00:00.000Z", created.get("startsAt"));
			assertEquals(60, created.get("durationMinutes"));
			assertEquals(meetingUrl, created.get("meetingUrl"));
			assertEquals(whiteboardUrl, created.get("whiteboardUrl"));
			assertEquals(comments.get(i), created.get("comment"));
			assertNull(created.get("status"));
			assertEquals(false, created.get("rescheduled"));
			assertNull(created.get("originalStartsAt"));
			assertNull(created.get("seriesId"));
			// and the row holds teacher A and these values
			String id = (String) created.get("id");
			assertEquals(new ClassRow(UUID.fromString(id), teacher, students.get(i), "2026-03-01T10:00:00.000000", 60,
					meetingUrl, whiteboardUrl, comments.get(i), null, false, null), readClass(id));
		}
		assertEquals(2, countRows("classes"));
	}

	@Test
	@DisplayName("[schedule/R1-S2] A minimal past class, blank strings, duration ends, ignored properties and an overlap")
	void aMinimalPastClassBlankStringsDurationEndsIgnoredPropertiesAndAnOverlap() {
		// given a logged-in teacher A with the students "Anna" and "Boris", and a class of "Anna" in 2020
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		UUID boris = student(teacher, "Boris", "boris@example.com");
		insertClass(teacher, anna, "2020-01-01T10:00:00Z");
		TestClient client = loggedInAs("a@example.com");
		Map<String, Object> minimal = with(with(body(anna), "startsAt", "2020-01-01T10:00:00Z"), "durationMinutes", 5);
		Map<String, Object> blank = with(with(body(boris), "startsAt", "2020-01-01T10:00:00Z"), "durationMinutes", 480);
		blank = with(with(with(blank, "meetingUrl", ""), "whiteboardUrl", "   "), "comment", "  \u00a0\n ");
		blank = with(with(with(blank, "status", "HELD"), "rescheduled", true), "originalStartsAt",
				"2019-01-01T00:00:00Z");
		blank = with(blank, "seriesId", UUID.randomUUID().toString());

		// when teacher A creates the minimal class and then the one with blank and unknown values
		Response first = create(client, minimal);
		Response second = create(client, blank);

		// then both responses are 201 with nulls and rescheduled false, and the rows hold nulls
		for (Response response : List.of(first, second)) {
			Map<String, Object> created = created(response);
			for (String name : NULLABLE_WHEN_NOT_SENT) {
				assertNull(created.get(name), name);
			}
			assertEquals(false, created.get("rescheduled"));
			ClassRow row = readClass((String) created.get("id"));
			assertNull(row.meetingUrl());
			assertNull(row.whiteboardUrl());
			assertNull(row.comment());
			assertNull(row.status());
			assertFalse(row.rescheduled());
			assertNull(row.originalStartsAt());
		}
		first.then().body("durationMinutes", equalTo(5));
		second.then().body("durationMinutes", equalTo(480));
		// and all three classes exist
		assertEquals(3, countRows("classes"));
		assertEquals(2, countClassesOfStudent(anna));
		assertEquals(1, countClassesOfStudent(boris));
	}

	@Test
	@DisplayName("[schedule/R1-S3] Accepted instants are stored exactly, cut to milliseconds")
	void acceptedInstantsAreStoredExactlyCutToMilliseconds() {
		// given a logged-in teacher A with a student
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A creates the four classes and lists a range around each
		List<Response> creates = new ArrayList<>();
		for (String startsAt : List.of("0001-01-01T00:00:00Z", "9998-12-31T23:59:59.999999999Z",
				"2026-03-01T10:00:00.1Z", "2026-03-01T10:00:00.123999999Z")) {
			creates.add(create(client, with(body(anna), "startsAt", startsAt)));
		}
		Response yearOne = list(client, TEACHER_CLASSES, "0001-01-01T00:00:00Z", "0001-01-02T00:00:00Z");
		Response yearLast = list(client, TEACHER_CLASSES, "9998-12-31T00:00:00Z", "9999-01-01T00:00:00Z");
		Response march = list(client, TEACHER_CLASSES, "2026-03-01T10:00:00Z", "2026-03-01T10:00:01Z");

		// then every create is 201 with the instant cut to milliseconds
		List<String> answered = List.of("0001-01-01T00:00:00.000Z", "9998-12-31T23:59:59.999Z",
				"2026-03-01T10:00:00.100Z", "2026-03-01T10:00:00.123Z");
		List<String> stored = List.of("0001-01-01T00:00:00.000000", "9998-12-31T23:59:59.999000",
				"2026-03-01T10:00:00.100000", "2026-03-01T10:00:00.123000");
		for (int i = 0; i < creates.size(); i++) {
			creates.get(i).then().statusCode(201).body("startsAt", equalTo(answered.get(i)));
		}
		// and each list returns the same string
		assertEquals(List.of(answered.get(0)), values(items(yearOne), "startsAt"));
		assertEquals(List.of(answered.get(1)), values(items(yearLast), "startsAt"));
		assertEquals(List.of(answered.get(2), answered.get(3)), values(items(march), "startsAt"));
		// and the stored values hold no microseconds
		for (int i = 0; i < creates.size(); i++) {
			assertEquals(stored.get(i), readClass(creates.get(i).jsonPath().getString("id")).startsAt());
		}
	}

	@Test
	@DisplayName("[schedule/R1-S4] Any other instant form is refused")
	void anyOtherInstantFormIsRefused() {
		// given a logged-in teacher A with a student and an otherwise valid body
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");
		Map<String, Object> body = body(anna);
		List<String> malformed = List.of("2026-03-01T10:00:00+03:00", "2026-03-01T10:00:00+00:00",
				"2026-03-01T10:00:00", "2026-03-01T10:00Z", "2026-03-01t10:00:00z", "2026-03-01 10:00:00Z",
				" 2026-03-01T10:00:00Z", "2026-03-01", "2026-02-30T10:00:00Z", "2026-03-01T24:00:00Z",
				"2026-03-01T10:00:60Z", "2026-03-01T10:00:00.Z", "2026-03-01T10:00:00.1234567890Z",
				"0000-01-01T00:00:00Z", "-0001-01-01T00:00:00Z", "9999-01-01T00:00:00Z", "10000-01-01T00:00:00Z",
				"+10000-01-01T00:00:00Z");

		// when teacher A sends the body with each startsAt in turn
		Response missing = create(client, without(body, "startsAt"));
		Response nullValue = create(client, with(body, "startsAt", null));
		Response empty = create(client, with(body, "startsAt", ""));
		Response number = create(client, with(body, "startsAt", 1772359200));
		List<Response> refused = malformed.stream()
				.map(value -> create(client, with(body, "startsAt", value)))
				.toList();

		// then every response is 400 with one entry at startsAt
		assertValidationFailed(missing, error("startsAt", "REQUIRED"));
		assertValidationFailed(nullValue, error("startsAt", "REQUIRED"));
		assertValidationFailed(empty, error("startsAt", "REQUIRED"));
		assertValidationFailed(number, error("startsAt", "INVALID_TYPE"));
		for (int i = 0; i < malformed.size(); i++) {
			assertValidationFailed(refused.get(i), error("startsAt", "INVALID_FORMAT"));
			// and no response contains the sent string
			assertFalse(refused.get(i).asString().contains(malformed.get(i)), refused.get(i).asString());
		}
		// and no class is stored
		assertEquals(0, countRows("classes"));
	}

	@Test
	@DisplayName("[schedule/R1-S5] Text limits and characters of the URLs and the comment")
	void textLimitsAndCharactersOfTheUrlsAndTheComment() {
		// given a logged-in teacher A with a student and an otherwise valid body
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");
		Map<String, Object> body = body(anna);
		String url = "https://example.com/" + "a".repeat(1980);
		String comment = "\t\n\r\n" + "ё".repeat(1996);
		assertEquals(2000, url.length());
		assertEquals(2000, comment.length());
		List<String> urlNames = List.of("meetingUrl", "whiteboardUrl");
		List<String> badUrls = List.of("ftp://example.com", "javascript:alert(1)", " https://example.com",
				"https://user@example.com");

		// when teacher A sends the longest accepted values, then each refused value in turn
		Response longest = create(client,
				with(with(with(body, "meetingUrl", url), "whiteboardUrl", url), "comment", comment));
		List<Response> refused = new ArrayList<>();
		List<Map<String, String>> expected = new ArrayList<>();
		for (String name : urlNames) {
			refused.add(create(client, with(body, name, url + "a")));
			expected.add(error(name, "TOO_LONG"));
			for (String bad : badUrls) {
				refused.add(create(client, with(body, name, bad)));
				expected.add(error(name, "INVALID_FORMAT"));
			}
		}
		refused.add(create(client, with(body, "comment", "ё".repeat(2001))));
		expected.add(error("comment", "TOO_LONG"));
		refused.add(create(client, with(body, "comment", "🙂".repeat(1001))));
		expected.add(error("comment", "TOO_LONG"));
		// the NUL and the lone surrogate are sent as JSON escapes
		String open = json(body).substring(0, json(body).length() - 1);
		refused.add(client.post(TEACHER_CLASSES, open + ",\"comment\":\"a\\u0000b\"}"));
		expected.add(error("comment", "INVALID_FORMAT"));
		refused.add(client.post(TEACHER_CLASSES, open + ",\"comment\":\"a\\ud800\"}"));
		expected.add(error("comment", "INVALID_FORMAT"));
		refused.add(create(client, with(body, "meetingUrl", 5)));
		expected.add(error("meetingUrl", "INVALID_TYPE"));
		refused.add(create(client, with(body, "comment", true)));
		expected.add(error("comment", "INVALID_TYPE"));

		// then the first is 201 with the three values as sent
		longest.then()
				.statusCode(201)
				.body("meetingUrl", equalTo(url))
				.body("whiteboardUrl", equalTo(url))
				.body("comment", equalTo(comment));
		// and the others are 400 with one entry at that field
		for (int i = 0; i < refused.size(); i++) {
			assertValidationFailed(refused.get(i), expected.get(i));
		}
		// and only the first class is stored
		assertEquals(1, countRows("classes"));
		ClassRow row = readClass(longest.jsonPath().getString("id"));
		assertEquals(url, row.meetingUrl());
		assertEquals(url, row.whiteboardUrl());
		assertEquals(comment, row.comment());
	}

	@Test
	@DisplayName("[schedule/R1-S6] Wrong student id type, duration and several bad fields")
	void wrongStudentIdTypeDurationAndSeveralBadFields() {
		// given a logged-in teacher A with a student
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");
		Map<String, Object> body = body(anna);

		// when teacher A sends the bad bodies in turn
		Response noStudent = create(client, without(body, "studentId"));
		Response nullStudent = create(client, with(body, "studentId", null));
		Response numberStudent = create(client, with(body, "studentId", 5));
		Response noDuration = create(client, without(body, "durationMinutes"));
		Response nullDuration = create(client, with(body, "durationMinutes", null));
		Response shortDuration = create(client, with(body, "durationMinutes", 4));
		Response longDuration = create(client, with(body, "durationMinutes", 481));
		Response fraction = create(client, with(body, "durationMinutes", 60.5));
		Response text = create(client, with(body, "durationMinutes", "60"));
		Response several = create(client, with(with(with(without(body, "studentId"), "startsAt", "x"),
				"durationMinutes", 0), "meetingUrl", "x"));

		// then all are 400 VALIDATION_FAILED with the named entries
		assertValidationFailed(noStudent, error("studentId", "REQUIRED"));
		assertValidationFailed(nullStudent, error("studentId", "REQUIRED"));
		assertValidationFailed(numberStudent, error("studentId", "INVALID_TYPE"));
		assertValidationFailed(noDuration, error("durationMinutes", "REQUIRED"));
		assertValidationFailed(nullDuration, error("durationMinutes", "REQUIRED"));
		assertValidationFailed(shortDuration, error("durationMinutes", "INVALID_FORMAT"));
		assertValidationFailed(longDuration, error("durationMinutes", "INVALID_FORMAT"));
		assertValidationFailed(fraction, error("durationMinutes", "INVALID_TYPE"));
		assertValidationFailed(text, error("durationMinutes", "INVALID_TYPE"));
		assertValidationFailed(several, error("durationMinutes", "INVALID_FORMAT"),
				error("meetingUrl", "INVALID_FORMAT"), error("startsAt", "INVALID_FORMAT"),
				error("studentId", "REQUIRED"));
		// and no class is stored
		assertEquals(0, countRows("classes"));
	}

	@Test
	@DisplayName("[schedule/R1-S7] Every id that is not an own student is one identical 404, and an invalid body wins")
	void everyIdThatIsNotAnOwnStudentIsOneIdentical404AndAnInvalidBodyWins() {
		// given teacher A logged in with "Anna", teacher B with "Борис", "Вера" with no teacher and an admin
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID anna = createUser(UUID.fromString("abcdef00-0000-4000-8000-00000000000a"), "STUDENT", "Anna",
				"anna@example.com", null, true, "en");
		assignStudent(teacherA, anna);
		UUID boris = student(teacherB, "Борис", "boris@example.com");
		UUID vera = createUser("STUDENT", "Вера", "vera@example.com", null, true);
		UUID admin = createAdmin("admin@example.com", "admin-password-1");
		TestClient client = loggedInAs("a@example.com");
		List<String> ids = List.of(boris.toString(), vera.toString(), admin.toString(), teacherA.toString(),
				teacherB.toString(), UUID.randomUUID().toString(), "abc", "1-1-1-1-1", "",
				anna.toString().toUpperCase());

		// when teacher A creates a class with each of these ids, then an invalid one for "Борис"
		List<Response> notFound = ids.stream().map(id -> create(client, body(id))).toList();
		Response invalid = create(client, with(body(boris), "durationMinutes", 4));

		// then the first ten are 404 NOT_FOUND with no errors and equal bodies without the names
		for (Response response : notFound) {
			response.then()
					.statusCode(404)
					.body("code", equalTo("NOT_FOUND"))
					.body("$", not(hasKey("errors")))
					.body(not(containsString("Борис")))
					.body(not(containsString("Вера")));
			assertEquals(notFound.get(0).asString(), response.asString());
		}
		// and the last is 400 at durationMinutes
		assertValidationFailed(invalid, error("durationMinutes", "INVALID_FORMAT"));
		// and no class is stored
		assertEquals(0, countRows("classes"));
		// and control: the same body with the own student's id is accepted
		create(client, body(anna)).then().statusCode(201).body("studentId", equalTo(anna.toString()));
		assertEquals(1, countRows("classes"));
	}

	@Test
	@DisplayName("[schedule/R1-S8] Only an active teacher creates, and the check order holds")
	void onlyAnActiveTeacherCreatesAndTheCheckOrderHolds() {
		// given a student of teacher A, an admin, the student, a deactivated teacher B and teacher A, logged in
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		TestClient admin = loggedInAdmin();
		TestClient studentClient = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("b@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherB).update();
		TestClient noSession = newClient();
		TestClient teacherWithoutToken = loggedInAs("a@example.com").withoutCsrfHeader();
		TestClient teacher = loggedInAs("a@example.com");
		Map<String, Object> invalid = with(body(anna), "durationMinutes", 4);

		// when each of them sends a create
		Response adminResponse = create(admin, invalid);
		Response studentResponse = create(studentClient, invalid);
		Response deactivatedResponse = create(deactivated, invalid);
		Response noSessionResponse = create(noSession, invalid);
		Response withoutTokenResponse = create(teacherWithoutToken, body(anna));
		Response neitherResponse = given().port(port)
				.contentType("application/json")
				.body(json(body(anna)))
				.post(TEACHER_CLASSES);

		// then the admin and the student get 403 FORBIDDEN
		adminResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		studentResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		// and teacher B and the client get 401
		deactivatedResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		noSessionResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and teacher A without a token and the client with neither get 403 CSRF_INVALID
		withoutTokenResponse.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		neitherResponse.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		// and no class is stored
		assertEquals(0, countRows("classes"));
		// and control: active teacher A creates the class
		create(teacher, body(anna)).then().statusCode(201).body("studentId", equalTo(anna.toString()));
		assertEquals(1, countRows("classes"));
	}

	@Test
	@DisplayName("[schedule/R1-S9] Creating in parallel with the student's removal leaves no class of a removed student")
	void creatingInParallelWithTheStudentsRemovalLeavesNoClassOfARemovedStudent() throws Exception {
		// given a logged-in teacher A with a student "Анна"
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Анна", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A removes the student and sends 5 creates for her at the same time
		List<Callable<Response>> calls = new ArrayList<>();
		calls.add(() -> client.delete("/api/teacher/students/" + anna));
		for (int i = 0; i < 5; i++) {
			calls.add(() -> create(client, body(anna)));
		}
		List<Response> responses = Parallel.run(calls);

		// then the removal is 204
		responses.get(0).then().statusCode(204);
		// and each create is 201 or 404 NOT_FOUND, never a 500
		for (Response response : responses.subList(1, responses.size())) {
			assertTrue(response.statusCode() == 201 || response.statusCode() == 404,
					"unexpected status " + response.statusCode());
			if (response.statusCode() == 404) {
				response.then().body("code", equalTo("NOT_FOUND"));
			}
		}
		// and no class of "Анна" is stored
		assertEquals(0, countClassesOfStudent(anna));
	}

	@Test
	@DisplayName("[schedule/R1-S9] A create that waits for the student's removal is 404 and stores no class")
	void aCreateThatWaitsForTheStudentsRemovalIs404AndStoresNoClass() throws Exception {
		// given a logged-in teacher A with a student "Анна"
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Анна", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when a removal holds teacher A's row, teacher A sends a create for her, and the removal commits
		Response response;
		try (HeldLock removal = new HeldLock(dataSource, LOCK_TEACHER, teacher)) {
			removal.execute(REMOVE_STUDENT, teacher, anna);
			response = createBehind(removal, client, body(anna));
		}

		// then the create is 404 NOT_FOUND
		response.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		// and no class is stored
		assertEquals(0, countRows("classes"));
	}

	@Test
	@DisplayName("[schedule/R1-S10] Creating in parallel with the teacher's deactivation leaves no class")
	void creatingInParallelWithTheTeachersDeactivationLeavesNoClass() throws Exception {
		// given a logged-in admin and a logged-in teacher A with a student
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		TestClient admin = loggedInAdmin();
		TestClient client = loggedInAs("a@example.com");
		// and, as a control, another active teacher with a student
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID boris = student(teacherB, "Boris", "boris@example.com");
		TestClient other = loggedInAs("b@example.com");

		// when the admin deactivates teacher A while teacher A sends 5 creates
		List<Callable<Response>> calls = new ArrayList<>();
		calls.add(() -> admin.post("/api/admin/teachers/" + teacherA + "/deactivate"));
		for (int i = 0; i < 5; i++) {
			calls.add(() -> create(client, body(anna)));
		}
		List<Response> responses = Parallel.run(calls);
		Response control = create(other, body(boris));

		// then control: the active teacher's create is 201
		control.then().statusCode(201);
		// and the deactivation succeeds
		responses.get(0).then().statusCode(204);
		// and each create is 201 or 401 UNAUTHENTICATED, never a 500
		for (Response response : responses.subList(1, responses.size())) {
			assertTrue(response.statusCode() == 201 || response.statusCode() == 401,
					"unexpected status " + response.statusCode());
			if (response.statusCode() == 401) {
				response.then().body("code", equalTo("UNAUTHENTICATED"));
			}
		}
		// and no class of teacher A is stored
		assertEquals(0, countClassesOfTeacher(teacherA));
	}

	@Test
	@DisplayName("[schedule/R1-S10] A create that waits for the teacher's deactivation is 401 and stores no class")
	void aCreateThatWaitsForTheTeachersDeactivationIs401AndStoresNoClass() throws Exception {
		// given a logged-in teacher A with a student
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when a deactivation holds teacher A's row, teacher A sends a create, and the deactivation commits
		Response response;
		try (HeldLock deactivation = new HeldLock(dataSource, LOCK_TEACHER_AS_UPDATE, teacher)) {
			deactivation.execute("update users set active = false where id = ?", teacher);
			deactivation.execute(REMOVE_STUDENT, teacher, anna);
			response = createBehind(deactivation, client, body(anna));
		}

		// then the create is 401 UNAUTHENTICATED
		response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and no class is stored
		assertEquals(0, countRows("classes"));
	}
}
