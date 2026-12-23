package com.teachdash.groups.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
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

/** groups R3: memberships and groups end with the student and the teacher, and the races with that. */
class GroupMembersCleanupTest extends ApiTest {

	private static final String GROUPS = "/api/teacher/groups";

	private static final int RACE_ROUNDS = 10;

	private static String path(Object group) {
		return GROUPS + "/" + group;
	}

	private static String path(Object group, Object student) {
		return path(group) + "/students/" + student;
	}

	private static String outcome(int round, List<Response> responses) {
		return "round " + round + ", statuses " + responses.stream().map(Response::statusCode).toList();
	}

	/** The status is one of the allowed ones, and an error status comes with its code. */
	private static void assertAllowed(Response response, String outcome, Integer... allowed) {
		int status = response.statusCode();
		assertTrue(List.of(allowed).contains(status), outcome);
		if (status == 404) {
			assertEquals("NOT_FOUND", response.path("code"), outcome);
		}
		if (status == 401) {
			assertEquals("UNAUTHENTICATED", response.path("code"), outcome);
		}
	}

	private List<GroupMemberRow> membershipsOf(UUID student) {
		return readGroupMembers().stream().filter(row -> row.studentId().equals(student)).toList();
	}

	private List<GroupMemberRow> membershipsOfTeacher(UUID teacher) {
		return readGroupMembers().stream().filter(row -> row.teacherId().equals(teacher)).toList();
	}

	/**
	 * Runs the calls at once with {@code first} placed at a position that moves with the round, so that it
	 * is not always sent before the others; returns its response first, then the others in their order.
	 */
	private static List<Response> race(int round, Callable<Response> first, List<Callable<Response>> others)
			throws Exception {
		int position = round % (others.size() + 1);
		List<Callable<Response>> calls = new ArrayList<>(others);
		calls.add(position, first);
		List<Response> responses = new ArrayList<>(Parallel.run(calls));
		responses.add(0, responses.remove(position));
		return responses;
	}

	@Test
	@DisplayName("[groups/R3-S9] Removing a student ends the student's memberships")
	void removingAStudentEndsTheStudentsMemberships() {
		// given teacher A with two groups holding "Анна" and "Boris", and teacher B with a group
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID morning = insertGroup(teacherA, "Morning");
		UUID utro = insertGroup(teacherA, "Утро");
		UUID anna = insertOwnStudent(teacherA, "Анна", "anna@example.com");
		UUID boris = insertOwnStudent(teacherA, "Boris", "boris@example.com");
		for (UUID group : List.of(morning, utro)) {
			insertGroupMember(group, anna);
			insertGroupMember(group, boris);
		}
		UUID foreign = insertGroup(teacherB, "Morning");
		insertGroupMember(foreign, insertOwnStudent(teacherB, "Глеб", "gleb@example.com"));
		List<GroupMemberRow> kept = readGroupMembers().stream()
				.filter(row -> !row.studentId().equals(anna))
				.toList();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes "Анна", registers her again with the same email and reads both groups
		var removal = teacher.delete("/api/teacher/students/" + anna);
		List<GroupMemberRow> afterRemoval = readGroupMembers();
		var registration = teacher.post("/api/teacher/students", Map.of(
				"name", "Анна",
				"email", "anna@example.com",
				"timeZone", "Europe/Moscow",
				"nativeLanguage", "ru"));
		List<GroupMemberRow> afterRegistration = readGroupMembers();
		var morningRead = teacher.get(path(morning));
		var utroRead = teacher.get(path(utro));

		// then the removal is 204 and no membership of "Анна" is stored, also after the registration
		removal.then().statusCode(204);
		assertEquals(kept, afterRemoval);
		registration.then().statusCode(201);
		assertEquals(kept, afterRegistration);
		// and "Boris" is in both groups and teacher B's membership is unchanged
		assertEquals(3, kept.size());
		// and both groups are read with the one member "Boris"
		for (Response response : List.of(morningRead, utroRead)) {
			response.then().statusCode(200)
					.body("memberCount", equalTo(1))
					.body("members", equalTo(List.of(Map.of("id", boris.toString(), "name", "Boris"))));
		}
	}

	@Test
	@DisplayName("[groups/R3-S10] Deactivating a teacher deletes the groups")
	void deactivatingATeacherDeletesTheGroups() {
		// given teacher A with two groups with members, and teacher B with a group with a member
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		for (String name : List.of("Morning", "Утро")) {
			insertGroupMember(insertGroup(teacherA, name), anna);
		}
		UUID foreign = insertGroup(teacherB, "Morning");
		insertGroupMember(foreign, insertOwnStudent(teacherB, "Глеб", "gleb@example.com"));
		List<GroupRow> groupsOfB = readGroups(teacherB);
		List<GroupMemberRow> membersOfB = membershipsOfTeacher(teacherB);
		TestClient admin = loggedInAdmin();

		// when the admin deactivates and reactivates teacher A, who then logs in, lists and creates
		var deactivation = admin.post("/api/admin/teachers/" + teacherA + "/deactivate");
		List<GroupRow> groupsAfter = readGroups(teacherA);
		List<GroupMemberRow> membersAfter = membershipsOfTeacher(teacherA);
		var reactivation = admin.post("/api/admin/teachers/" + teacherA + "/reactivate");
		TestClient loginClient = newClient();
		var login = loginClient.login("a@example.com", "teacher-pass-1");
		// a client of its own, because the login may replace the CSRF cookie
		TestClient teacher = newClient().withCookie("SESSION", loginClient.cookie("SESSION"));
		var list = teacher.get(GROUPS);
		var create = teacher.post(GROUPS, Map.of("name", "Утро"));

		// then the deactivation is 204 and nothing of teacher A is stored after it
		deactivation.then().statusCode(204);
		assertEquals(List.of(), membersAfter);
		assertEquals(List.of(), groupsAfter);
		// and teacher B's group and membership are unchanged
		assertEquals(groupsOfB, readGroups(teacherB));
		assertEquals(membersOfB, membershipsOfTeacher(teacherB));
		assertEquals(1, membersOfB.size());
		// and after the reactivation the list is empty and the create is 201
		reactivation.then().statusCode(204);
		login.then().statusCode(200);
		list.then().statusCode(200).body("$", equalTo(List.of()));
		create.then().statusCode(201);
	}

	@Test
	@Timeout(value = 2, unit = TimeUnit.MINUTES)
	@DisplayName("[groups/R3-S11] Adds and removals racing the student's removal")
	void addsAndRemovalsRacingTheStudentsRemoval() throws Exception {
		// repeated with a fresh teacher each round, so a race is likely to show
		for (int round = 0; round < RACE_ROUNDS; round++) {
			// given a logged-in teacher A with 6 groups and "Анна" in 3 of them
			UUID teacherA = createTeacher("a" + round + "@example.com", "teacher-pass-1");
			TestClient teacher = loggedInAs("a" + round + "@example.com");
			UUID anna = insertOwnStudent(teacherA, "Анна", "anna" + round + "@example.com");
			List<UUID> groups = new ArrayList<>();
			for (int i = 1; i <= 6; i++) {
				groups.add(insertGroup(teacherA, "Group " + i));
			}
			for (UUID group : groups.subList(0, 3)) {
				insertGroupMember(group, anna);
			}

			// when teacher A removes the student, adds her to 3 groups and removes her from 3, all at once
			TestClient remover = teacher.snapshot();
			List<Callable<Response>> others = new ArrayList<>();
			for (UUID group : groups.subList(3, 6)) {
				TestClient client = teacher.snapshot();
				others.add(() -> client.put(path(group, anna)));
			}
			for (UUID group : groups.subList(0, 3)) {
				TestClient client = teacher.snapshot();
				others.add(() -> client.delete(path(group, anna)));
			}
			List<Response> responses = race(round, () -> remover.delete("/api/teacher/students/" + anna), others);

			// then the removal is 204, each other response is 204 or 404, and no membership is stored
			String outcome = outcome(round, responses);
			assertEquals(204, responses.get(0).statusCode(), outcome);
			for (Response response : responses.subList(1, responses.size())) {
				assertAllowed(response, outcome, 204, 404);
			}
			assertEquals(List.of(), membershipsOf(anna), outcome);
		}
	}

	@Test
	@Timeout(value = 2, unit = TimeUnit.MINUTES)
	@DisplayName("[groups/R3-S12] Creates and adds racing the teacher's deactivation")
	void createsAndAddsRacingTheTeachersDeactivation() throws Exception {
		TestClient admin = loggedInAdmin();
		// repeated with a fresh teacher each round, so a race is likely to show
		for (int round = 0; round < RACE_ROUNDS; round++) {
			// given a logged-in teacher A with 3 groups without members and 3 students, and an admin
			UUID teacherA = createTeacher("a" + round + "@example.com", "teacher-pass-1");
			TestClient teacher = loggedInAs("a" + round + "@example.com");
			List<UUID> groups = new ArrayList<>();
			List<UUID> students = new ArrayList<>();
			for (int i = 1; i <= 3; i++) {
				groups.add(insertGroup(teacherA, "Group " + i));
				students.add(insertOwnStudent(teacherA, "Student " + i, "s" + round + "-" + i + "@example.com"));
			}

			// when the admin deactivates teacher A while teacher A creates groups and adds students
			List<Callable<Response>> others = new ArrayList<>();
			for (int i = 0; i < 3; i++) {
				TestClient creator = teacher.snapshot();
				String name = "New " + i;
				others.add(() -> creator.post(GROUPS, Map.of("name", name)));
			}
			for (int i = 0; i < 3; i++) {
				TestClient adder = teacher.snapshot();
				String target = path(groups.get(i), students.get(i));
				others.add(() -> adder.put(target));
			}
			TestClient deactivator = admin.snapshot();
			List<Response> responses = race(round,
					() -> deactivator.post("/api/admin/teachers/" + teacherA + "/deactivate"), others);

			// then the deactivation is 204, each create is 201 or 401, each add is 204, 401 or 404
			String outcome = outcome(round, responses);
			assertEquals(204, responses.get(0).statusCode(), outcome);
			for (Response response : responses.subList(1, 4)) {
				assertAllowed(response, outcome, 201, 401);
			}
			for (Response response : responses.subList(4, 7)) {
				assertAllowed(response, outcome, 204, 401, 404);
			}
			// and nothing of teacher A is stored
			assertEquals(List.of(), readGroups(teacherA), outcome);
			assertEquals(List.of(), membershipsOfTeacher(teacherA), outcome);
		}
	}

	@Test
	@Timeout(value = 2, unit = TimeUnit.MINUTES)
	@DisplayName("[groups/R3-S13] Adds and a rename racing the group's deletion")
	void addsAndARenameRacingTheGroupsDeletion() throws Exception {
		// repeated with a fresh teacher each round, so a race is likely to show
		for (int round = 0; round < RACE_ROUNDS; round++) {
			// given a logged-in teacher A with the group "Morning" and 4 students
			UUID teacherA = createTeacher("a" + round + "@example.com", "teacher-pass-1");
			TestClient teacher = loggedInAs("a" + round + "@example.com");
			UUID morning = insertGroup(teacherA, "Morning");
			List<UUID> students = new ArrayList<>();
			for (int i = 1; i <= 4; i++) {
				students.add(insertOwnStudent(teacherA, "Student " + i, "s" + round + "-" + i + "@example.com"));
			}

			// when teacher A deletes the group, adds the students to it and renames it, all at once
			List<Callable<Response>> others = new ArrayList<>();
			for (UUID student : students) {
				TestClient adder = teacher.snapshot();
				others.add(() -> adder.put(path(morning, student)));
			}
			TestClient renamer = teacher.snapshot();
			others.add(() -> renamer.patch(path(morning), Map.of("name", "Утро")));
			TestClient deleter = teacher.snapshot();
			List<Response> responses = race(round, () -> deleter.delete(path(morning)), others);

			// then the deletion is 204, each add is 204 or 404, the rename is 200 or 404
			String outcome = outcome(round, responses);
			assertEquals(204, responses.get(0).statusCode(), outcome);
			for (Response response : responses.subList(1, 5)) {
				assertAllowed(response, outcome, 204, 404);
			}
			assertAllowed(responses.get(5), outcome, 200, 404);
			// and neither the group nor any membership of it is stored
			assertEquals(List.of(), readGroups(teacherA), outcome);
			assertEquals(List.of(), membershipsOfTeacher(teacherA), outcome);
		}
	}

	@Test
	@DisplayName("D6: a failed group cleanup rolls the teacher's deactivation back")
	void aFailedGroupCleanupRollsTheDeactivationBack() {
		// given teacher A with two groups with a member, and a database trigger that fails every group delete
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = insertOwnStudent(teacherA, "Anna", "anna@example.com");
		for (String name : List.of("Morning", "Утро")) {
			insertGroupMember(insertGroup(teacherA, name), anna);
		}
		List<GroupRow> groupsBefore = readGroups(teacherA);
		List<GroupMemberRow> membersBefore = membershipsOfTeacher(teacherA);
		TestClient admin = loggedInAdmin();
		jdbc.sql("""
				create function student_groups_refuse_delete() returns trigger language plpgsql as
				$$ begin raise exception 'Simulated delete failure'; end $$
				""").update();
		jdbc.sql("""
				create trigger student_groups_refuse_delete before delete on student_groups
				for each row execute function student_groups_refuse_delete()
				""").update();
		try {
			// when the admin deactivates teacher A
			var deactivation = admin.post("/api/admin/teachers/" + teacherA + "/deactivate");

			// then the response is 500, teacher A is still active, and the groups and members stay
			deactivation.then().statusCode(500);
			assertTrue(jdbc.sql("select active from users where id = :id")
					.param("id", teacherA)
					.query(Boolean.class)
					.single());
			assertEquals(2, groupsBefore.size());
			assertEquals(groupsBefore, readGroups(teacherA));
			assertEquals(2, membersBefore.size());
			assertEquals(membersBefore, membershipsOfTeacher(teacherA));
		}
		finally {
			jdbc.sql("drop trigger student_groups_refuse_delete on student_groups").update();
			jdbc.sql("drop function student_groups_refuse_delete()").update();
		}
	}
}
