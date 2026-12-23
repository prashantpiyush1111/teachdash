package com.teachdash.groups.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** groups R1: list and read. */
class ReadGroupsTest extends ApiTest {

	private static final String GROUPS = "/api/teacher/groups";

	private static String text(Response response) {
		return new String(response.asByteArray(), StandardCharsets.UTF_8);
	}

	/** An item of the list, with createdAt parsed, so it compares with the stored values. */
	private static List<Object> item(UUID id, String name, Instant createdAt, int memberCount) {
		return List.of(Set.of("id", "name", "createdAt", "memberCount"), id.toString(), name, createdAt, memberCount);
	}

	private static List<Object> item(Map<String, Object> item) {
		return List.of(
				item.keySet(),
				item.get("id"),
				item.get("name"),
				Instant.parse((String) item.get("createdAt")),
				item.get("memberCount"));
	}

	private static Map<String, Object> member(UUID id, String name) {
		return Map.of("id", id.toString(), "name", name);
	}

	@Test
	@DisplayName("[groups/R1-S10] The list is ordered by name, in English and Russian, with member counts")
	void theListIsOrderedByNameWithMemberCounts() {
		// given teacher A with six groups and their members, and teacher B with "Секрет" and a member
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		Instant base = Instant.now(clock).minusSeconds(3600);
		UUID zebra = insertGroup(teacherA, "Zebra", base.plusSeconds(1));
		UUID alpha = insertGroup(teacherA, "alpha", base.plusSeconds(2));
		UUID beta = insertGroup(teacherA, "Beta", base.plusSeconds(3));
		UUID apple = insertGroup(teacherA, "яблоко", base.plusSeconds(4));
		UUID firs = insertGroup(teacherA, "Ёлки", base.plusSeconds(5));
		UUID melon = insertGroup(teacherA, "арбуз", base.plusSeconds(6));
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = insertOwnStudent(teacherA, "Борис", "boris@example.com");
		insertGroupMember(alpha, anna);
		insertGroupMember(alpha, boris);
		insertGroupMember(firs, anna);
		UUID secret = insertGroup(teacherB, "Секрет");
		insertGroupMember(secret, insertOwnStudent(teacherB, "Глеб", "gleb@example.com"));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the groups
		var response = teacher.get(GROUPS);

		// then the response is 200 with the six groups in order, with the stored values and counts
		response.then().statusCode(200);
		List<Map<String, Object>> items = response.jsonPath().getList("$");
		assertEquals(List.of(
				item(alpha, "alpha", base.plusSeconds(2), 2),
				item(beta, "Beta", base.plusSeconds(3), 0),
				item(zebra, "Zebra", base.plusSeconds(1), 0),
				item(melon, "арбуз", base.plusSeconds(6), 0),
				item(firs, "Ёлки", base.plusSeconds(5), 1),
				item(apple, "яблоко", base.plusSeconds(4), 0)),
				items.stream().map(ReadGroupsTest::item).toList());
		assertFalse(text(response).contains("Секрет"));
	}

	@Test
	@DisplayName("[groups/R1-S11] A teacher without groups gets an empty list")
	void aTeacherWithoutGroupsGetsAnEmptyList() {
		// given teacher A with no group, and teacher B with a group
		createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		insertGroup(teacherB, "Секрет");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists the groups
		var response = teacher.get(GROUPS);

		// then the response is 200 with an empty array
		response.then().statusCode(200)
				.body("$", equalTo(List.of()));
	}

	@Test
	@DisplayName("[groups/R1-S12] A group is read with its members in order")
	void aGroupIsReadWithItsMembersInOrder() {
		// given teacher A with a group, seven members added in order and a student who is not a member
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		Instant base = Instant.now(clock).minusSeconds(3600);
		UUID group = insertGroup(teacherA, "Разговорный клуб", base);
		UUID boris = insertOwnStudent(teacherA, "Boris", "boris@example.com");
		UUID anna = insertOwnStudent(teacherA, "anna", "anna@example.com");
		UUID fir = insertOwnStudent(teacherA, "Ёлка", "elka@example.com");
		UUID annaRu = insertOwnStudent(teacherA, "Анна", "anna.ru@example.com");
		UUID yana = insertOwnStudent(teacherA, "яна", "yana@example.com");
		// PostgreSQL compares uuids as unsigned bytes: the first one added is the greater
		UUID greater = insertOwnStudent(UUID.fromString("f0000000-0000-4000-8000-000000000001"),
				teacherA, "Zed", "zed1@example.com");
		UUID smaller = insertOwnStudent(UUID.fromString("10000000-0000-4000-8000-000000000001"),
				teacherA, "Zed", "zed2@example.com");
		int second = 0;
		for (UUID student : List.of(boris, anna, fir, annaRu, yana, greater, smaller)) {
			insertGroupMember(group, student, base.plusSeconds(++second));
		}
		UUID carl = insertOwnStudent(teacherA, "Carl", "carl@example.com");
		UUID other = insertGroup(teacherA, "Other", base);
		insertGroupMember(other, carl);
		insertGroupMember(other, insertOwnStudent(teacherA, "Dana", "dana@example.com"));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the group
		var response = teacher.get(GROUPS + "/" + group);

		// then the response is 200 with exactly the group's properties and its members in order
		response.then().statusCode(200)
				.body("id", equalTo(group.toString()))
				.body("name", equalTo("Разговорный клуб"))
				.body("memberCount", equalTo(7));
		assertEquals(Set.of("id", "name", "createdAt", "memberCount", "members"),
				response.jsonPath().getMap("$").keySet());
		assertEquals(base, Instant.parse(response.path("createdAt")));
		assertEquals(List.of(
				member(anna, "anna"),
				member(boris, "Boris"),
				member(smaller, "Zed"),
				member(greater, "Zed"),
				member(annaRu, "Анна"),
				member(fir, "Ёлка"),
				member(yana, "яна")),
				response.jsonPath().getList("members"));
		// and no email is in the body
		assertFalse(text(response).contains("@example.com"));
		assertFalse(text(response).contains("email"));
	}

	@Test
	@DisplayName("[groups/R1-S13] A group without members")
	void aGroupWithoutMembers() {
		// given teacher A with the group "Beginners" without members
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID group = insertGroup(teacherA, "Beginners");
		insertGroupMember(insertGroup(teacherA, "Other"),
				insertOwnStudent(teacherA, "Carl", "carl@example.com"));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the group
		var response = teacher.get(GROUPS + "/" + group);

		// then the response is 200 with no members
		response.then().statusCode(200)
				.body("name", equalTo("Beginners"))
				.body("memberCount", equalTo(0))
				.body("members", equalTo(List.of()));
	}

	@Test
	@DisplayName("[groups/R1-S14] Another teacher's, unknown and malformed ids are not found")
	void foreignUnknownAndMalformedIdsAreNotFound() {
		// given teacher A with a group, and teacher B with the group "Секрет" whose member is "Глеб"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		insertGroup(teacherA, "Evening");
		UUID secret = insertGroup(teacherB, "Секрет");
		insertGroupMember(secret, insertOwnStudent(teacherB, "Глеб", "gleb@example.com"));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads teacher B's group, an unknown id, a malformed id and a blank encoded id
		List<Response> responses = new ArrayList<>();
		responses.add(teacher.get(GROUPS + "/" + secret));
		responses.add(teacher.get(GROUPS + "/" + UUID.randomUUID()));
		responses.add(teacher.get(GROUPS + "/not-a-uuid"));
		responses.add(teacher.getWithoutUrlEncoding(GROUPS + "/%20"));

		// then all are 404 NOT_FOUND without errors and without teacher B's data
		for (Response response : responses) {
			response.then().statusCode(404)
					.body("code", equalTo("NOT_FOUND"))
					.body("$", not(hasKey("errors")));
			assertFalse(text(response).contains("Секрет"));
			assertFalse(text(response).contains("Глеб"));
		}
	}
}
