package com.teachdash.groups.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import io.restassured.response.Response;

import com.teachdash.support.ApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** groups R1: create. */
class CreateGroupTest extends ApiTest {

	private static final String GROUPS = "/api/teacher/groups";

	private static final int RACE_ROUNDS = 5;

	private static Map<String, String> error(String field, String code) {
		return Map.of("field", field, "code", code);
	}

	private static Map<String, Object> named(Object name) {
		Map<String, Object> body = new HashMap<>();
		body.put("name", name);
		return body;
	}

	private static List<String> sortedNames(List<GroupRow> rows) {
		return rows.stream().map(GroupRow::name).sorted().toList();
	}

	private static String outcomes(int round, List<Response> responses) {
		return "round " + round + ", statuses " + responses.stream().map(Response::statusCode).toList();
	}

	private static void assertTitleTaken(Response response) {
		response.then().statusCode(409)
				.body("code", equalTo("TITLE_TAKEN"))
				.body("errors", equalTo(List.of(error("name", "TITLE_TAKEN"))));
	}

	@Test
	@DisplayName("[groups/R1-S1] Create a group in English")
	void createAGroupInEnglish() {
		// given a logged-in teacher A, a teacher B, and the clock fixed at a time T
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		Instant time = Instant.now(clock);

		// when teacher A creates a group with the extra body field teacherId set to teacher B's id
		Map<String, Object> body = named("Beginners A1");
		body.put("teacherId", teacherB.toString());
		var response = teacher.post(GROUPS, body);

		// then the response is 201 with exactly the group's properties
		response.then().statusCode(201)
				.body("name", equalTo("Beginners A1"))
				.body("memberCount", equalTo(0));
		assertEquals(Set.of("id", "name", "createdAt", "memberCount"), response.jsonPath().getMap("$").keySet());
		assertEquals(time, Instant.parse(response.path("createdAt")));
		// and exactly one group is stored, owned by teacher A; teacher B has none
		UUID id = UUID.fromString(response.path("id"));
		assertEquals(List.of(new GroupRow(id, teacherA, "Beginners A1", time)), readGroups());
		assertEquals(List.of(), readGroups(teacherB));
	}

	@Test
	@DisplayName("[groups/R1-S2] A Cyrillic name is trimmed")
	void aCyrillicNameIsTrimmed() {
		// given a logged-in teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A creates a group with a name ending in a zero-width space
		var response = teacher.post(GROUPS, named("  Начинающие\u200B  "));

		// then the response is 201 with the trimmed name, which is also stored
		response.then().statusCode(201)
				.body("name", equalTo("Начинающие"));
		assertEquals(List.of("Начинающие"), sortedNames(readGroups(teacherA)));
	}

	@Test
	@DisplayName("[groups/R1-S3] A name has 1-200 characters and a letter or digit")
	void aNameHas1To200CharactersAndALetterOrDigit() {
		// given a logged-in teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A creates groups with empty, blank, missing, null, too long, letterless and longest names
		var empty = teacher.post(GROUPS, named(""));
		var blank = teacher.post(GROUPS, named("   "));
		var missing = teacher.post(GROUPS, Map.of());
		var nullName = teacher.post(GROUPS, named(null));
		var tooLong = teacher.post(GROUPS, named("Я".repeat(201)));
		var noLetters = teacher.post(GROUPS, named("!!!"));
		var longest = teacher.post(GROUPS, named("Я".repeat(200)));

		// then the first six are 400 naming the name
		for (Response response : List.of(empty, blank, missing, nullName)) {
			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("name", "REQUIRED"))));
		}
		tooLong.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error("name", "TOO_LONG"))));
		noLetters.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error("name", "INVALID_FORMAT"))));
		// and the seventh is 201, and teacher A has exactly that one group
		longest.then().statusCode(201);
		assertEquals(List.of("Я".repeat(200)), sortedNames(readGroups(teacherA)));
	}

	@Test
	@DisplayName("[groups/R1-S4] A name of a wrong type or with invalid characters is rejected")
	void aNameOfAWrongTypeOrWithInvalidCharactersIsRejected() {
		// given a logged-in teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A creates groups with a number, a boolean, a list, an object, a NUL and a lone surrogate
		List<Response> wrongType = new ArrayList<>();
		for (String json : List.of(
				"{\"name\": 123}",
				"{\"name\": true}",
				"{\"name\": [\"x\"]}",
				"{\"name\": {\"a\": \"x\"}}")) {
			wrongType.add(teacher.post(GROUPS, "application/json", json));
		}
		List<Response> wrongCharacters = new ArrayList<>();
		for (String json : List.of("{\"name\": \"Груп\\u0000па\"}", "{\"name\": \"Group\\ud800\"}")) {
			wrongCharacters.add(teacher.post(GROUPS, "application/json", json));
		}

		// then each response is 400 naming the name
		for (Response response : wrongType) {
			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("name", "INVALID_TYPE"))));
		}
		for (Response response : wrongCharacters) {
			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("name", "INVALID_FORMAT"))));
		}
		// and teacher A has no group
		assertEquals(List.of(), readGroups(teacherA));
	}

	@Test
	@DisplayName("[groups/R1-S5] A malformed request creates nothing")
	void aMalformedRequestCreatesNothing() {
		// given a logged-in teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A posts a broken body, no body, a list and a text/plain body
		var broken = teacher.post(GROUPS, "application/json", "{\"name\":");
		var noBody = teacher.post(GROUPS);
		var list = teacher.post(GROUPS, "application/json", "[{\"name\": \"Group A\"}]");
		var text = teacher.post(GROUPS, "text/plain", "{\"name\": \"Group A\"}");

		// then the first three are 400 MALFORMED_REQUEST and the fourth is 415, none with errors
		for (Response response : List.of(broken, noBody, list)) {
			response.then().statusCode(400)
					.body("code", equalTo("MALFORMED_REQUEST"))
					.body("$", not(hasKey("errors")));
		}
		text.then().statusCode(415)
				.body("code", equalTo("UNSUPPORTED_MEDIA_TYPE"))
				.body("$", not(hasKey("errors")));
		// and teacher A has no group
		assertEquals(List.of(), readGroups(teacherA));
	}

	@Test
	@DisplayName("[groups/R1-S6] A name is unique per teacher, ignoring case")
	void aNameIsUniquePerTeacherIgnoringCase() {
		// given teacher A with the groups "Group A" and "Йога" (composed), and teacher B, both logged in
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		String composed = "\u0419ога";
		String decomposed = "\u0418\u0306ога";
		insertGroup(teacherA, "Group A");
		insertGroup(teacherA, composed);
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");

		// when teacher A creates taken names in another case, a name with two spaces and a decomposed name,
		// and teacher B creates the same two names as teacher A has
		var upper = clientA.post(GROUPS, named("GROUP A"));
		var mixed = clientA.post(GROUPS, named("\u0439ОГА"));
		var twoSpaces = clientA.post(GROUPS, named("Group  A"));
		var other = clientA.post(GROUPS, named(decomposed));
		var latinOfB = clientB.post(GROUPS, named("Group A"));
		var cyrillicOfB = clientB.post(GROUPS, named(composed));

		// then teacher A's first two are 409 TITLE_TAKEN naming the name
		assertTitleTaken(upper);
		assertTitleTaken(mixed);
		// and the other four are 201
		for (Response response : List.of(twoSpaces, other, latinOfB, cyrillicOfB)) {
			response.then().statusCode(201);
		}
		// and both teachers have exactly those groups
		assertEquals(List.of("Group  A", "Group A", decomposed, composed).stream().sorted().toList(),
				sortedNames(readGroups(teacherA)));
		assertEquals(List.of("Group A", composed).stream().sorted().toList(), sortedNames(readGroups(teacherB)));
	}

	@Test
	@DisplayName("[groups/R1-S7] At most 50 groups per teacher")
	void atMostFiftyGroupsPerTeacher() {
		// given teacher A with 50 groups and teacher B with 49 groups, both logged in
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		for (int i = 1; i <= 50; i++) {
			insertGroup(teacherA, "Group " + i);
		}
		for (int i = 1; i <= 49; i++) {
			insertGroup(teacherB, "Group " + i);
		}
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");

		// when teacher A creates a new name, a taken name and a blank name, and teacher B creates one more
		var newName = clientA.post(GROUPS, named("Group 51"));
		var takenName = clientA.post(GROUPS, named("Group 1"));
		var blankName = clientA.post(GROUPS, named("   "));
		var other = clientB.post(GROUPS, named("Group 1 of B"));

		// then teacher A's first two are 409 GROUP_LIMIT_REACHED with no errors
		for (Response response : List.of(newName, takenName)) {
			response.then().statusCode(409)
					.body("code", equalTo("GROUP_LIMIT_REACHED"))
					.body("$", not(hasKey("errors")));
		}
		// and the third is a validation error for the name
		blankName.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error("name", "REQUIRED"))));
		// and teacher B's is 201, and both teachers have 50 groups
		other.then().statusCode(201);
		assertEquals(50, readGroups(teacherA).size());
		assertEquals(50, readGroups(teacherB).size());
	}

	@Test
	@Timeout(value = 2, unit = TimeUnit.MINUTES)
	@DisplayName("[groups/R1-S8] Parallel creates respect the limit")
	void parallelCreatesRespectTheLimit() throws Exception {
		// repeated with a fresh teacher each round, so a missing lock is likely to show
		for (int round = 0; round < RACE_ROUNDS; round++) {
			// given a logged-in teacher A with 49 groups
			UUID teacherA = createTeacher("a" + round + "@example.com", "teacher-pass-1");
			TestClient teacher = loggedInAs("a" + round + "@example.com");
			for (int i = 1; i <= 49; i++) {
				insertGroup(teacherA, "Group " + i);
			}

			// when teacher A sends 5 create requests at the same time
			List<Callable<Response>> calls = new ArrayList<>();
			for (int i = 1; i <= 5; i++) {
				TestClient client = teacher.snapshot();
				String name = "New " + i;
				calls.add(() -> client.post(GROUPS, named(name)));
			}
			List<Response> responses = Parallel.run(calls);

			// then exactly one is 201, the other four are 409 GROUP_LIMIT_REACHED, and there are 50 groups
			String outcome = outcomes(round, responses);
			assertEquals(1, responses.stream().filter(r -> r.statusCode() == 201).count(), outcome);
			assertEquals(4, responses.stream()
					.filter(r -> r.statusCode() == 409 && "GROUP_LIMIT_REACHED".equals(r.path("code")))
					.count(), outcome);
			assertEquals(50, readGroups(teacherA).size(), outcome);
		}
	}

	@Test
	@Timeout(value = 2, unit = TimeUnit.MINUTES)
	@DisplayName("[groups/R1-S9] Parallel creates of one name give one group")
	void parallelCreatesOfOneNameGiveOneGroup() throws Exception {
		// repeated with a fresh teacher each round, so a race is likely to show
		for (int round = 0; round < RACE_ROUNDS; round++) {
			// given a logged-in teacher A with no group
			UUID teacherA = createTeacher("a" + round + "@example.com", "teacher-pass-1");
			TestClient teacher = loggedInAs("a" + round + "@example.com");

			// when teacher A sends 6 create requests at the same time
			List<Callable<Response>> calls = new ArrayList<>();
			for (String name : List.of("Same", "same", "SAME", "Группа", "группа", "ГРУППА")) {
				TestClient client = teacher.snapshot();
				calls.add(() -> client.post(GROUPS, named(name)));
			}
			List<Response> responses = Parallel.run(calls);

			// then one of each three is 201, the other four are 409 TITLE_TAKEN, and two groups are stored
			String outcome = outcomes(round, responses);
			assertEquals(1, responses.subList(0, 3).stream().filter(r -> r.statusCode() == 201).count(), outcome);
			assertEquals(1, responses.subList(3, 6).stream().filter(r -> r.statusCode() == 201).count(), outcome);
			List<Response> refused = responses.stream().filter(r -> r.statusCode() != 201).toList();
			assertEquals(List.of(409, 409, 409, 409), refused.stream().map(Response::statusCode).toList(), outcome);
			for (Response response : refused) {
				assertEquals("TITLE_TAKEN", response.path("code"), outcome);
				assertEquals(List.of(error("name", "TITLE_TAKEN")), response.path("errors"), outcome);
			}
			assertEquals(2, readGroups(teacherA).size(), outcome);
		}
	}

	@Test
	@DisplayName("[groups/R1-S15] Only active teachers create, list and read groups")
	void onlyActiveTeachersCreateListAndReadGroups() {
		// given a group of teacher A, an admin, a student, teacher A deactivated in the database,
		// a client without a session, a client without session and CSRF token, and teacher B
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID group = insertGroup(teacherA, "Evening");
		TestClient admin = loggedInAdmin();
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherA).update();
		TestClient anonymous = newClient();
		TestClient neither = newClient().withoutCsrfHeader();
		TestClient clientB = loggedInAs("b@example.com");

		// when each of them creates, lists and reads, two clients create without a CSRF token,
		// and teacher B creates "Control" with it
		List<Response> forbidden = new ArrayList<>();
		for (TestClient client : List.of(admin, student)) {
			forbidden.add(client.post(GROUPS, named("New")));
			forbidden.add(client.get(GROUPS));
			forbidden.add(client.get(GROUPS + "/" + group));
			forbidden.add(client.get(GROUPS + "/not-a-uuid"));
		}
		List<Response> unauthenticated = new ArrayList<>();
		for (TestClient client : List.of(deactivated, anonymous)) {
			unauthenticated.add(client.post(GROUPS, named("New")));
			unauthenticated.add(client.get(GROUPS));
			unauthenticated.add(client.get(GROUPS + "/" + group));
			unauthenticated.add(client.get(GROUPS + "/not-a-uuid"));
		}
		var noTokenOfB = clientB.snapshot().withoutCsrfHeader().post(GROUPS, named("New"));
		var noTokenOfNeither = neither.post(GROUPS, named("New"));
		var control = clientB.post(GROUPS, named("Control"));

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : forbidden) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's are 401
		for (Response response : unauthenticated) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and the creates without a token are refused
		for (Response response : List.of(noTokenOfB, noTokenOfNeither)) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and "Control" is created, and only teacher A's group and "Control" are stored
		control.then().statusCode(201);
		assertEquals(Set.of(teacherA + "|Evening", teacherB + "|Control"), Set.copyOf(readGroups().stream()
				.map(row -> row.teacherId() + "|" + row.name())
				.toList()));
		assertEquals(2, readGroups().size());
	}

	@Test
	@DisplayName("D2: creation and membership times are kept in whole milliseconds")
	void creationAndMembershipTimesAreKeptInWholeMilliseconds() {
		// given a logged-in teacher A with a student, and the clock at a time with a part below a millisecond
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		testClock().advance(Duration.ofNanos(1_234_567));
		Instant time = Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);

		// when teacher A creates a group and adds the student to it
		var created = teacher.post(GROUPS, named("Morning"));
		UUID id = UUID.fromString(created.path("id"));
		var added = teacher.put(GROUPS + "/" + id + "/students/" + anna);

		// then the returned creation time is the truncated time, and the same is stored
		created.then().statusCode(201);
		assertEquals(time, Instant.parse(created.path("createdAt")));
		assertEquals(List.of(new GroupRow(id, teacherA, "Morning", time)), readGroups());
		// and the stored membership time is truncated too
		added.then().statusCode(204);
		assertEquals(List.of(new GroupMemberRow(id, anna, teacherA, time)), readGroupMembers());
	}
}
