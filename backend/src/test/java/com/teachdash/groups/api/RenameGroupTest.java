package com.teachdash.groups.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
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

/** groups R2: rename. */
class RenameGroupTest extends ApiTest {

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

	private static String path(UUID group) {
		return GROUPS + "/" + group;
	}

	/** The rows with the name of one group replaced. */
	private static List<GroupRow> renamed(List<GroupRow> rows, UUID group, String name) {
		return rows.stream()
				.map(row -> row.id().equals(group)
						? new GroupRow(row.id(), row.teacherId(), name, row.createdAt())
						: row)
				.toList();
	}

	@Test
	@DisplayName("[groups/R2-S1] Rename to a Cyrillic name keeps the group and its members")
	void renameToACyrillicNameKeepsTheGroupAndItsMembers() {
		// given teacher A with "Beginners" created at T, with two members, and the clock one hour later
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		Instant created = Instant.now(clock);
		UUID group = insertGroup(teacherA, "Beginners", created);
		insertGroupMember(group, insertOwnStudent(teacherA, "Anna", "anna@example.com"));
		insertGroupMember(group, insertOwnStudent(teacherA, "Борис", "boris@example.com"));
		UUID other = insertGroup(teacherA, "Other", created);
		insertGroupMember(other, insertOwnStudent(teacherA, "Carl", "carl@example.com"));
		List<GroupRow> groups = readGroups();
		List<GroupMemberRow> members = readGroupMembers();
		testClock().advance(Duration.ofHours(1));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A renames it with the extra body fields createdAt, id and memberCount
		Map<String, Object> body = named("  Начинающие  ");
		body.put("createdAt", "2000-01-01T00:00:00Z");
		body.put("id", UUID.randomUUID().toString());
		body.put("memberCount", 99);
		var response = teacher.patch(path(group), body);

		// then the response is 200 with the unchanged id, time and count
		response.then().statusCode(200)
				.body("id", equalTo(group.toString()))
				.body("name", equalTo("Начинающие"))
				.body("memberCount", equalTo(2));
		assertEquals(Set.of("id", "name", "createdAt", "memberCount"), response.jsonPath().getMap("$").keySet());
		assertEquals(created, Instant.parse(response.path("createdAt")));
		// and the stored group has the new name, and the memberships are unchanged
		assertEquals(renamed(groups, group, "Начинающие"), readGroups());
		assertTrue(readGroups().contains(new GroupRow(group, teacherA, "Начинающие", created)));
		assertEquals(members, readGroupMembers());
	}

	@Test
	@DisplayName("[groups/R2-S1] A rename trims a trailing zero-width space")
	void aRenameTrimsATrailingZeroWidthSpace() {
		// given teacher A with the group "Beginners"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID group = insertGroup(teacherA, "Beginners");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A renames it to a name ending in a zero-width space
		var response = teacher.patch(path(group), named("  Начинающие\u200B  "));

		// then the response is 200 with the trimmed name, which is also stored
		response.then().statusCode(200)
				.body("name", equalTo("Начинающие"));
		assertEquals(List.of("Начинающие"), readGroups(teacherA).stream().map(GroupRow::name).toList());
	}

	@Test
	@DisplayName("[groups/R2-S2] The own name and a change of case are allowed, also at the group limit")
	void theOwnNameAndAChangeOfCaseAreAllowed() {
		// given teacher A with 50 groups, among them "Beginners" and "Начинающие"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID latin = insertGroup(teacherA, "Beginners");
		UUID cyrillic = insertGroup(teacherA, "Начинающие");
		for (int i = 1; i <= 48; i++) {
			insertGroup(teacherA, "Group " + i);
		}
		List<GroupRow> before = readGroups();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A renames to the own name and to other cases
		var same = teacher.patch(path(latin), named("Beginners"));
		var upper = teacher.patch(path(latin), named("BEGINNERS"));
		var lower = teacher.patch(path(cyrillic), named("начинающие"));

		// then all three are 200 with the new names, which are stored
		same.then().statusCode(200).body("name", equalTo("Beginners")).body("memberCount", equalTo(0));
		upper.then().statusCode(200).body("name", equalTo("BEGINNERS")).body("memberCount", equalTo(0));
		lower.then().statusCode(200).body("name", equalTo("начинающие")).body("memberCount", equalTo(0));
		assertEquals(renamed(renamed(before, latin, "BEGINNERS"), cyrillic, "начинающие"), readGroups());
		assertEquals(50, readGroups(teacherA).size());
	}

	@Test
	@DisplayName("[groups/R2-S3] An invalid rename changes nothing")
	void anInvalidRenameChangesNothing() {
		// given teacher A with the group "Группа"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID group = insertGroup(teacherA, "Группа");
		List<GroupRow> before = readGroups();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A renames it with each invalid name and body
		var empty = teacher.patch(path(group), named(""));
		var blank = teacher.patch(path(group), named("   "));
		var missing = teacher.patch(path(group), Map.of());
		var nullName = teacher.patch(path(group), named(null));
		var tooLong = teacher.patch(path(group), named("Я".repeat(201)));
		var noLetters = teacher.patch(path(group), named("!!!"));
		List<Response> wrongType = new ArrayList<>();
		for (String json : List.of(
				"{\"name\": 123}",
				"{\"name\": true}",
				"{\"name\": [\"x\"]}",
				"{\"name\": {\"a\": \"x\"}}")) {
			wrongType.add(teacher.patch(path(group), "application/json", json));
		}
		var nul = teacher.patch(path(group), "application/json", "{\"name\": \"Груп\\u0000па\"}");
		var surrogate = teacher.patch(path(group), "application/json", "{\"name\": \"Group\\ud800\"}");
		var broken = teacher.patch(path(group), "application/json", "{\"name\":");
		var noBody = teacher.patch(path(group));
		var list = teacher.patch(path(group), "application/json", "[{\"name\": \"New\"}]");
		var text = teacher.patch(path(group), "text/plain", "{\"name\": \"New\"}");

		// then the first twelve are 400 naming the name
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
		for (Response response : wrongType) {
			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("name", "INVALID_TYPE"))));
		}
		for (Response response : List.of(nul, surrogate)) {
			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("name", "INVALID_FORMAT"))));
		}
		// and the next three are 400 MALFORMED_REQUEST and the last is 415, none with errors
		for (Response response : List.of(broken, noBody, list)) {
			response.then().statusCode(400)
					.body("code", equalTo("MALFORMED_REQUEST"))
					.body("$", not(hasKey("errors")));
		}
		text.then().statusCode(415)
				.body("code", equalTo("UNSUPPORTED_MEDIA_TYPE"))
				.body("$", not(hasKey("errors")));
		// and the stored group is unchanged
		assertEquals(before, readGroups());
	}

	@Test
	@DisplayName("[groups/R2-S4] A taken name is refused, and another teacher's group stays hidden")
	void aTakenNameIsRefusedAndAnotherTeachersGroupStaysHidden() {
		// given teacher A with three groups, and teacher B with the group "Секрет"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		insertGroup(teacherA, "Grammar");
		insertGroup(teacherA, "Грамматика");
		UUID speaking = insertGroup(teacherA, "Speaking");
		UUID secret = insertGroup(teacherB, "Секрет");
		List<GroupRow> before = readGroups();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A renames "Speaking" to taken names, and teacher B's group to a taken name
		var latin = teacher.patch(path(speaking), named("GRAMMAR"));
		var cyrillic = teacher.patch(path(speaking), named("грамматика"));
		var foreign = teacher.patch(path(secret), named("Grammar"));

		// then the first two are 409 TITLE_TAKEN naming the name
		for (Response response : List.of(latin, cyrillic)) {
			response.then().statusCode(409)
					.body("code", equalTo("TITLE_TAKEN"))
					.body("errors", equalTo(List.of(error("name", "TITLE_TAKEN"))));
		}
		// and the third is 404 without teacher B's data
		foreign.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
		assertFalse(new String(foreign.asByteArray(), StandardCharsets.UTF_8).contains("Секрет"));
		// and all four stored groups are unchanged
		assertEquals(before, readGroups());
	}

	@Test
	@Timeout(value = 2, unit = TimeUnit.MINUTES)
	@DisplayName("[groups/R2-S5] Parallel renames to one name have one winner")
	void parallelRenamesToOneNameHaveOneWinner() throws Exception {
		List<String> requested = List.of("Same", "same", "SAME", "sAme");
		// repeated with a fresh teacher each round, so a race is likely to show
		for (int round = 0; round < RACE_ROUNDS; round++) {
			// given a logged-in teacher A with four groups
			UUID teacherA = createTeacher("a" + round + "@example.com", "teacher-pass-1");
			TestClient teacher = loggedInAs("a" + round + "@example.com");
			List<UUID> groups = new ArrayList<>();
			for (String name : List.of("One", "Two", "Three", "Four")) {
				groups.add(insertGroup(teacherA, name));
			}
			List<GroupRow> before = readGroups(teacherA);

			// when teacher A renames them to one name at the same time
			List<Callable<Response>> calls = new ArrayList<>();
			for (int i = 0; i < 4; i++) {
				TestClient client = teacher.snapshot();
				String target = path(groups.get(i));
				String name = requested.get(i);
				calls.add(() -> client.patch(target, named(name)));
			}
			List<Response> responses = Parallel.run(calls);

			// then exactly one is 200, the other three are 409 TITLE_TAKEN, and the losers keep their names
			String outcome = "round " + round + ", statuses " + responses.stream().map(Response::statusCode).toList();
			assertEquals(1, responses.stream().filter(r -> r.statusCode() == 200).count(), outcome);
			List<Response> refused = responses.stream().filter(r -> r.statusCode() != 200).toList();
			assertEquals(List.of(409, 409, 409), refused.stream().map(Response::statusCode).toList(), outcome);
			for (Response response : refused) {
				assertEquals("TITLE_TAKEN", response.path("code"), outcome);
				assertEquals(List.of(error("name", "TITLE_TAKEN")), response.path("errors"), outcome);
			}
			int winner = responses.stream().map(Response::statusCode).toList().indexOf(200);
			assertEquals(renamed(before, groups.get(winner), requested.get(winner)), readGroups(teacherA), outcome);
		}
	}
}
