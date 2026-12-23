package com.teachdash.groups.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import io.restassured.response.Response;

import com.teachdash.lessonaccess.support.LessonAccessApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** groups R3: add and remove members. Extends the lesson-access base for its data helpers. */
class GroupMembersTest extends LessonAccessApiTest {

	private static final String GROUPS = "/api/teacher/groups";

	private static final int RACE_ROUNDS = 5;

	private static String path(Object group, Object student) {
		return GROUPS + "/" + group + "/students/" + student;
	}

	private static String text(Response response) {
		return new String(response.asByteArray(), StandardCharsets.UTF_8);
	}

	private static void assertDone(Response response) {
		response.then().statusCode(204).body(equalTo(""));
	}

	/** "group|student" of every stored membership. */
	private Set<String> memberships() {
		return Set.copyOf(readGroupMembers().stream().map(row -> row.groupId() + "|" + row.studentId()).toList());
	}

	private List<String> membersOf(UUID group) {
		return readGroupMembers().stream()
				.filter(row -> row.groupId().equals(group))
				.map(row -> row.studentId().toString())
				.sorted()
				.toList();
	}

	/** The stored enrolments as "teacher|student|time" strings. */
	private List<String> enrolments() {
		return jdbc.sql("select teacher_id, student_id, created_at from teacher_students order by student_id")
				.query((rs, i) -> rs.getString("teacher_id") + "|" + rs.getString("student_id") + "|"
						+ rs.getObject("created_at", Timestamp.class))
				.list();
	}

	@Test
	@DisplayName("[groups/R3-S1] Add students to groups")
	void addStudentsToGroups() {
		// given teacher A with two groups and two students with a course and an open lesson, and a fixed clock
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID morning = insertGroup(teacherA, "Morning");
		UUID utro = insertGroup(teacherA, "Утро");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = insertOwnStudent(teacherA, "Борис", "boris@example.com");
		UUID course = createCourse(teacherA, "Русский", "ru", "ru");
		UUID lesson = createLesson(teacherA, course, "Урок", 1);
		for (UUID student : List.of(anna, boris)) {
			assignCourse(course, student);
			createAccess(course, student, lesson);
		}
		var assignments = readAssignments();
		var access = readAccess();
		assertEquals(List.of(2, 2), List.of(assignments.size(), access.size()));
		TestClient teacher = loggedInAs("a@example.com");
		Instant time = Instant.now(clock);

		// when teacher A adds them, once with a broken body and a query
		var annaToMorning = teacher.put(path(morning, anna));
		var borisToUtro = teacher.put(path(utro, boris) + "?x=1", "{");
		var annaToUtro = teacher.put(path(utro, anna));

		// then all are 204 with an empty body
		for (Response response : List.of(annaToMorning, borisToUtro, annaToUtro)) {
			assertDone(response);
		}
		// and exactly those three memberships are stored, owned by teacher A at the fixed time
		assertEquals(Set.of(
				new GroupMemberRow(morning, anna, teacherA, time),
				new GroupMemberRow(utro, boris, teacherA, time),
				new GroupMemberRow(utro, anna, teacherA, time)),
				Set.copyOf(readGroupMembers()));
		assertEquals(3, readGroupMembers().size());
		// and the assignments and the access are unchanged
		assertEquals(assignments, readAssignments());
		assertEquals(access, readAccess());
	}

	@Test
	@DisplayName("[groups/R3-S2] Adding a member again keeps the first time")
	void addingAMemberAgainKeepsTheFirstTime() {
		// given teacher A with a group whose member "Анна" was added at T, and the clock one hour later
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID group = insertGroup(teacherA, "Morning");
		UUID anna = insertOwnStudent(teacherA, "Анна", "anna@example.com");
		Instant added = Instant.now(clock);
		insertGroupMember(group, anna, added);
		testClock().advance(Duration.ofHours(1));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A adds "Анна" again
		var response = teacher.put(path(group, anna));

		// then the response is 204 and the one membership still has the time T
		assertDone(response);
		assertEquals(List.of(new GroupMemberRow(group, anna, teacherA, added)), readGroupMembers());
	}

	@Test
	@DisplayName("[groups/R3-S3] Remove one membership")
	void removeOneMembership() {
		// given teacher A with two groups holding "Anna" and "Борис", and a student "Вера" in no group
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID morning = insertGroup(teacherA, "Morning");
		UUID utro = insertGroup(teacherA, "Утро");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = insertOwnStudent(teacherA, "Борис", "boris@example.com");
		UUID vera = insertOwnStudent(teacherA, "Вера", "vera@example.com");
		for (UUID group : List.of(morning, utro)) {
			insertGroupMember(group, anna);
			insertGroupMember(group, boris);
		}
		List<GroupRow> groups = readGroups();
		List<String> enrolments = enrolments();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes "Anna" from "Morning" twice, and removes "Вера" from it
		var removed = teacher.delete(path(morning, anna));
		var again = teacher.delete(path(morning, anna));
		var notMember = teacher.delete(path(morning, vera));

		// then the first is 204 and the other two are 404 without errors
		assertDone(removed);
		assertNotFound(again);
		assertNotFound(notMember);
		// and only that membership is gone, the students and the groups stay
		assertEquals(Set.of(morning + "|" + boris, utro + "|" + anna, utro + "|" + boris), memberships());
		assertEquals(enrolments, enrolments());
		assertEquals(groups, readGroups());
	}

	@Test
	@DisplayName("[groups/R3-S4] At most 30 members per group")
	void atMostThirtyMembersPerGroup() {
		// given teacher A with "Full" holding 30 members, one of them "Анна" added at T, an empty group,
		// a student "Boris" in no group, and a student of teacher B
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID full = insertGroup(teacherA, "Full");
		UUID other = insertGroup(teacherA, "Other");
		UUID anna = insertOwnStudent(teacherA, "Анна", "anna@example.com");
		Instant added = Instant.now(clock);
		insertGroupMember(full, anna, added);
		for (int i = 1; i <= 29; i++) {
			insertGroupMember(full, insertOwnStudent(teacherA, "Student " + i, "s" + i + "@example.com"), added);
		}
		UUID boris = insertOwnStudent(teacherA, "Boris", "boris@example.com");
		UUID foreign = insertOwnStudent(teacherB, "Глеб", "gleb@example.com");
		assertEquals(30, membersOf(full).size());
		testClock().advance(Duration.ofHours(1));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A adds to "Full" and "Other", removes "Анна" from "Full" and adds "Boris" to it
		var borisToFull = teacher.put(path(full, boris));
		var annaAgain = teacher.put(path(full, anna));
		var foreignToFull = teacher.put(path(full, foreign));
		var borisToOther = teacher.put(path(other, boris));
		List<GroupMemberRow> beforeRemoval = readGroupMembers();
		var annaRemoved = teacher.delete(path(full, anna));
		var borisAfter = teacher.put(path(full, boris));

		// then the responses are 409 GROUP_FULL, 204, 404, 204, 204 and 204
		borisToFull.then().statusCode(409)
				.body("code", equalTo("GROUP_FULL"))
				.body("$", not(hasKey("errors")));
		assertDone(annaAgain);
		assertNotFound(foreignToFull);
		assertDone(borisToOther);
		assertDone(annaRemoved);
		assertDone(borisAfter);
		// and "Full" has exactly 30 members, "Boris" among them and "Анна" not
		assertEquals(30, membersOf(full).size());
		assertTrue(membersOf(full).contains(boris.toString()));
		assertFalse(membersOf(full).contains(anna.toString()));
		assertEquals(List.of(boris.toString()), membersOf(other));
		// and the time of "Анна" was still T before the removal
		assertEquals(List.of(new GroupMemberRow(full, anna, teacherA, added)),
				beforeRemoval.stream().filter(row -> row.studentId().equals(anna)).toList());
	}

	@Test
	@Timeout(value = 2, unit = TimeUnit.MINUTES)
	@DisplayName("[groups/R3-S5] Parallel adds respect the limit")
	void parallelAddsRespectTheLimit() throws Exception {
		// repeated with a fresh teacher each round, so a missing lock is likely to show
		for (int round = 0; round < RACE_ROUNDS; round++) {
			// given a logged-in teacher A with a group of 29 members and 5 more students
			UUID teacherA = createTeacher("a" + round + "@example.com", "teacher-pass-1");
			TestClient teacher = loggedInAs("a" + round + "@example.com");
			UUID group = insertGroup(teacherA, "Morning");
			for (int i = 1; i <= 29; i++) {
				insertGroupMember(group,
						insertOwnStudent(teacherA, "Member " + i, "m" + round + "-" + i + "@example.com"));
			}
			List<UUID> others = new ArrayList<>();
			for (int i = 1; i <= 5; i++) {
				others.add(insertOwnStudent(teacherA, "Other " + i, "o" + round + "-" + i + "@example.com"));
			}

			// when teacher A adds the 5 students at the same time
			List<Callable<Response>> calls = new ArrayList<>();
			for (UUID student : others) {
				TestClient client = teacher.snapshot();
				calls.add(() -> client.put(path(group, student)));
			}
			List<Response> responses = Parallel.run(calls);

			// then exactly one is 204, the other four are 409 GROUP_FULL, and there are 30 members
			String outcome = "round " + round + ", statuses " + responses.stream().map(Response::statusCode).toList();
			assertEquals(1, responses.stream().filter(r -> r.statusCode() == 204).count(), outcome);
			assertEquals(4, responses.stream()
					.filter(r -> r.statusCode() == 409 && "GROUP_FULL".equals(r.path("code")))
					.count(), outcome);
			assertEquals(30, membersOf(group).size(), outcome);
		}
	}

	@Test
	@DisplayName("[groups/R3-S6] Only own students join own groups")
	void onlyOwnStudentsJoinOwnGroups() {
		// given teacher A with a group and a student, teacher B with a group and a student,
		// a student with no teacher, and an admin
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID morning = insertGroup(teacherA, "Morning");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		UUID secret = insertGroup(teacherB, "Секрет");
		UUID gleb = insertOwnStudent(teacherB, "Глеб", "gleb@example.com");
		UUID vera = createUser("STUDENT", "Вера", "vera@example.com", null, true);
		UUID admin = createAdmin("admin@example.com", "admin-password-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A adds others to "Morning", and "Anna" to other groups
		List<Response> responses = new ArrayList<>();
		for (Object student : List.of(gleb, vera, admin, teacherB, teacherA, UUID.randomUUID(), "not-a-uuid")) {
			responses.add(teacher.put(path(morning, student)));
		}
		responses.add(teacher.putWithoutUrlEncoding(path(morning, "%20")));
		for (Object group : List.of(secret, UUID.randomUUID(), "not-a-uuid")) {
			responses.add(teacher.put(path(group, anna)));
		}
		responses.add(teacher.putWithoutUrlEncoding(path("%20", anna)));

		// then all twelve are 404 without errors and without the others' names
		assertEquals(12, responses.size());
		for (Response response : responses) {
			assertNotFound(response);
			for (String name : List.of("Секрет", "Глеб", "Вера")) {
				assertFalse(text(response).contains(name));
			}
		}
		// and no membership is stored
		assertEquals(List.of(), readGroupMembers());
	}

	@Test
	@DisplayName("[groups/R3-S6] Another teacher's full group is not found, also for its own member")
	void aForeignFullGroupIsNotFoundAlsoForItsMember() {
		// given teacher A with a student, and teacher B with "Секрет" holding 30 members, "Глеб" among them
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		UUID secret = insertGroup(teacherB, "Секрет");
		UUID gleb = insertOwnStudent(teacherB, "Глеб", "gleb@example.com");
		insertGroupMember(secret, gleb);
		for (int i = 1; i <= 29; i++) {
			insertGroupMember(secret, insertOwnStudent(teacherB, "Student " + i, "s" + i + "@example.com"));
		}
		List<GroupMemberRow> members = readGroupMembers();
		assertEquals(30, membersOf(secret).size());
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A adds "Глеб", already a member, and "Anna" to "Секрет"
		var member = teacher.put(path(secret, gleb));
		var own = teacher.put(path(secret, anna));

		// then both are 404 without errors and without teacher B's names
		for (Response response : List.of(member, own)) {
			assertNotFound(response);
			assertFalse(text(response).contains("Секрет"));
			assertFalse(text(response).contains("Глеб"));
		}
		// and all 30 stored memberships are unchanged
		assertEquals(members, readGroupMembers());
	}

	@Test
	@DisplayName("[groups/R3-S7] Removing from a foreign group or a foreign student is not found")
	void removingAForeignGroupOrStudentIsNotFound() {
		// given teacher A with "Morning" holding "Anna", and teacher B with "Секрет" holding "Глеб"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID morning = insertGroup(teacherA, "Morning");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		insertGroupMember(morning, anna);
		UUID secret = insertGroup(teacherB, "Секрет");
		UUID gleb = insertOwnStudent(teacherB, "Глеб", "gleb@example.com");
		insertGroupMember(secret, gleb);
		List<GroupMemberRow> members = readGroupMembers();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes across the teachers, and with unknown, malformed and blank ids
		List<Response> responses = new ArrayList<>();
		responses.add(teacher.delete(path(secret, gleb)));
		responses.add(teacher.delete(path(morning, gleb)));
		responses.add(teacher.delete(path(secret, anna)));
		responses.add(teacher.delete(path(UUID.randomUUID(), anna)));
		responses.add(teacher.delete(path("not-a-uuid", anna)));
		responses.add(teacher.deleteWithoutUrlEncoding(path("%20", anna)));
		responses.add(teacher.delete(path(morning, UUID.randomUUID())));
		responses.add(teacher.delete(path(morning, "not-a-uuid")));
		responses.add(teacher.deleteWithoutUrlEncoding(path(morning, "%20")));

		// then all nine are 404 without errors and without teacher B's names
		assertEquals(9, responses.size());
		for (Response response : responses) {
			assertNotFound(response);
			assertFalse(text(response).contains("Секрет"));
			assertFalse(text(response).contains("Глеб"));
		}
		// and both memberships are still stored
		assertEquals(members, readGroupMembers());
		assertEquals(2, members.size());
	}

	@Test
	@DisplayName("[groups/R3-S8] Only active teachers change members")
	void onlyActiveTeachersChangeMembers() {
		// given a group of teacher A with "Anna", a second student, an admin, a student, teacher A
		// deactivated in the database, a client without a session, one without session and CSRF token,
		// and teacher B
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		createTeacher("b@example.com", "teacher-pass-1");
		UUID group = insertGroup(teacherA, "Beginners");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = insertOwnStudent(teacherA, "Борис", "boris@example.com");
		insertGroupMember(group, anna);
		List<GroupMemberRow> before = readGroupMembers();
		TestClient admin = loggedInAdmin();
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherA).update();
		TestClient anonymous = newClient();
		TestClient neither = newClient().withoutCsrfHeader();
		TestClient clientB = loggedInAs("b@example.com");

		// when each of them adds and removes, two clients do so without a CSRF token,
		// and teacher B then does so with it
		List<Response> forbidden = new ArrayList<>();
		List<Response> unauthenticated = new ArrayList<>();
		for (TestClient client : List.of(admin, student, deactivated, anonymous)) {
			List<Response> target = client == admin || client == student ? forbidden : unauthenticated;
			target.add(client.put(path(group, boris)));
			target.add(client.delete(path(group, anna)));
			target.add(client.put(path("not-a-uuid", "not-a-uuid")));
			target.add(client.delete(path("not-a-uuid", "not-a-uuid")));
		}
		List<Response> noToken = new ArrayList<>();
		for (TestClient client : List.of(clientB.snapshot().withoutCsrfHeader(), neither)) {
			noToken.add(client.put(path(group, boris)));
			noToken.add(client.delete(path(group, anna)));
		}
		var addOfB = clientB.put(path(group, boris));
		var removeOfB = clientB.delete(path(group, anna));

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : forbidden) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's are 401
		for (Response response : unauthenticated) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and the requests without a token are refused
		for (Response response : noToken) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and teacher B's requests are not found, and only the membership of "Anna" is stored
		assertNotFound(addOfB);
		assertNotFound(removeOfB);
		assertEquals(before, readGroupMembers());
		assertEquals(1, before.size());
	}
}
