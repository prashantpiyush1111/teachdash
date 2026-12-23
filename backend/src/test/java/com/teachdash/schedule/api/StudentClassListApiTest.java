package com.teachdash.schedule.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.schedule.support.ScheduleApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** schedule R3: a student lists the classes they take part in. */
class StudentClassListApiTest extends ScheduleApiTest {

	private static final String FROM = "2026-03-01T00:00:00Z";

	private static final String TO = "2026-03-31T00:00:00Z";

	/** Postgres orders uuids by unsigned bytes, so the first is smaller; Java's UUID order says the opposite. */
	private static final UUID SMALLER = UUID.fromString("7fffffff-0000-4000-8000-000000000000");

	private static final UUID LARGER = UUID.fromString("80000000-0000-4000-8000-000000000000");

	private static final String COMMENT = "Повторить падежи";

	private ClassRow annotated(UUID id, UUID teacher, UUID student, String startsAt) {
		return new ClassRow(id, teacher, student, startsAt, 45, "https://meet.example.com/" + id,
				"https://board.example.com/" + id, COMMENT, null, true, "2026-02-28T09:00:00Z");
	}

	private static Map<String, Object> expected(ClassRow row, String teacherName, String startsAt) {
		return Map.of("id", row.id().toString(), "teacherName", teacherName, "startsAt", startsAt, "durationMinutes",
				row.durationMinutes(), "meetingUrl", row.meetingUrl(), "whiteboardUrl", row.whiteboardUrl(), "status",
				"SCHEDULED", "rescheduled", row.rescheduled());
	}

	@Test
	@DisplayName("[schedule/R3-S1] A student reads own classes without the teacher's book-keeping")
	void aStudentReadsOwnClassesWithoutTheTeachersBookKeeping() {
		// given teacher "Мария Петрова" with "Anna" and "Boris" and their classes, the teacher then renamed
		UUID teacher = teacher("Мария Петрова", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		UUID boris = student(teacher, "Boris", "boris@example.com");
		ClassRow atTo = annotated(UUID.randomUUID(), teacher, anna, "2026-03-31T00:00:00Z");
		ClassRow larger = annotated(LARGER, teacher, anna, "2026-03-10T15:30:00Z");
		ClassRow smaller = annotated(SMALLER, teacher, anna, "2026-03-10T15:30:00Z");
		ClassRow atFrom = annotated(UUID.fromString("f0000000-0000-4000-8000-000000000000"), teacher, anna,
				"2026-03-01T00:00:00Z");
		ClassRow ofBoris = annotated(UUID.randomUUID(), teacher, boris, "2026-03-05T10:00:00Z");
		for (ClassRow row : List.of(atTo, larger, smaller, atFrom, ofBoris)) {
			insertClass(row);
		}
		jdbc.sql("update users set name = 'Мария Иванова' where id = :id").param("id", teacher).update();
		TestClient client = loggedInAs("anna@example.com");

		// when "Anna" lists the range
		Response response = list(client, STUDENT_CLASSES, FROM, TO);

		// then the response is 200 no-store with her classes of the range in order, each with exactly these values
		List<Map<String, Object>> items = items(response);
		assertEquals(List.of(
				expected(atFrom, "Мария Иванова", "2026-03-01T00:00:00.000Z"),
				expected(smaller, "Мария Иванова", "2026-03-10T15:30:00.000Z"),
				expected(larger, "Мария Иванова", "2026-03-10T15:30:00.000Z")), items);
		items.forEach(item -> assertEquals(STUDENT_KEYS, item.keySet()));
		// and the body contains neither the comment nor the original start
		response.then()
				.body(not(containsString(COMMENT)))
				.body(not(containsString("2026-02-28")))
				.body(not(containsString(ofBoris.id().toString())));
	}

	@Test
	@DisplayName("[schedule/R3-S2] The status is simplified for the student")
	void theStatusIsSimplifiedForTheStudent() {
		// given a student with four classes of the four stored statuses
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		insertClass(teacher, anna, "2026-03-02T10:00:00Z");
		List<String> statuses = List.of("HELD", "CANCELLED_IN_ADVANCE", "CANCELLED_PAID");
		for (int i = 0; i < statuses.size(); i++) {
			insertClass(new ClassRow(UUID.randomUUID(), teacher, anna, "2026-03-0" + (3 + i) + "T10:00:00Z", 60, null,
					null, null, statuses.get(i), false, null));
		}
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists the range
		Response response = list(client, STUDENT_CLASSES, FROM, TO);

		// then the items hold the simplified status and nothing tells a paid from an early cancellation
		List<Map<String, Object>> items = items(response);
		assertEquals(List.of("SCHEDULED", "HELD", "CANCELLED", "CANCELLED"), values(items, "status"));
		items.forEach(item -> assertEquals(STUDENT_KEYS, item.keySet()));
		response.then().body(not(containsString("PAID"))).body(not(containsString("ADVANCE")));
	}

	@Test
	@DisplayName("[schedule/R3-S3] A removed or moved student sees only the current teacher's classes")
	void aRemovedOrMovedStudentSeesOnlyTheCurrentTeachersClasses() {
		// given a student "Анна" of teacher A with a class, and teacher B with a class for another student
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID anna = student(teacherA, "Анна", "anna@example.com");
		UUID gleb = student(teacherB, "Глеб", "gleb@example.com");
		UUID classWithA = insertClass(teacherA, anna, "2026-03-05T10:00:00Z");
		UUID classOfGleb = insertClass(teacherB, gleb, "2026-03-06T10:00:00Z");
		TestClient client = loggedInAs("anna@example.com");
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");
		Map<String, String> addAnna = Map.of("name", "Анна", "email", "anna@example.com", "timeZone", "UTC",
				"nativeLanguage", "en");

		// when "Анна" lists before the removal, after it, after teacher B adds her, and after teacher A adds her back
		Response before = list(client, STUDENT_CLASSES, FROM, TO);
		a.delete("/api/teacher/students/" + anna).then().statusCode(204);
		Response removed = list(client, STUDENT_CLASSES, FROM, TO);
		b.post("/api/teacher/students", addAnna).then().statusCode(201);
		UUID classWithB = insertClass(teacherB, anna, "2026-03-07T10:00:00Z");
		Response moved = list(client, STUDENT_CLASSES, FROM, TO);
		b.delete("/api/teacher/students/" + anna).then().statusCode(204);
		a.post("/api/teacher/students", addAnna).then().statusCode(201);
		Response returned = list(client, STUDENT_CLASSES, FROM, TO);

		// then control: before the removal she sees the class with teacher A
		assertEquals(List.of(classWithA.toString()), values(items(before), "id"));
		// and after the removal she gets []
		assertEquals(List.of(), items(removed));
		// and after the move only teacher B's class of hers
		List<Map<String, Object>> items = items(moved);
		assertEquals(List.of(classWithB.toString()), values(items, "id"));
		assertEquals(List.of("Teacher B"), values(items, "teacherName"));
		assertEquals(List.of(false), values(items, "rescheduled"));
		items.forEach(item -> assertEquals(STUDENT_KEYS, item.keySet()));
		// and after teacher A adds her back []
		assertEquals(List.of(), items(returned));
		assertEquals(List.of(classOfGleb), readClasses().stream().map(ClassRow::id).toList());
	}

	@Test
	@DisplayName("[schedule/R3-S4] The student's range follows the same rules")
	void theStudentsRangeFollowsTheSameRules() {
		// given a logged-in student with no teacher, while another student's class is stored in the range
		createUser("STUDENT", "Anna", "anna@example.com", null, true);
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID boris = student(teacher, "Boris", "boris@example.com");
		insertClass(teacher, boris, "2026-02-01T10:00:00Z");
		TestClient client = loggedInAs("anna@example.com");
		String from = "2026-01-01T00:00:00Z";

		// when the student lists each range
		Response valid = list(client, STUDENT_CLASSES, from, "2026-03-04T00:00:00Z");
		Response tooLong = list(client, STUDENT_CLASSES, from, "2026-03-04T00:00:00.001Z");
		Response none = client.get(STUDENT_CLASSES);
		Response twice = client.getWithQuery(STUDENT_CLASSES, "from", from, "from", from, "to", "tomorrow");

		// then the responses are 200 [], 400 at to, 400 for both missing and 400 for both malformed
		assertEquals(List.of(), items(valid));
		assertEquals(1, countRows("classes"));
		assertValidationFailed(tooLong, error("to", "INVALID_FORMAT"));
		assertValidationFailed(none, error("from", "REQUIRED"), error("to", "REQUIRED"));
		assertValidationFailed(twice, error("from", "INVALID_FORMAT"), error("to", "INVALID_FORMAT"));
	}

	@Test
	@DisplayName("[schedule/R3-S5] Only a student reads this list")
	void onlyAStudentReadsThisList() {
		// given a teacher, an admin, a teacher who is then deactivated and a client with no session
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID gone = teacher("Teacher C", "c@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		TestClient deactivated = loggedInAs("c@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", gone).update();
		TestClient visitor = newClient();
		// and, as a control, a student with a class
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		UUID annasClass = insertClass(teacherA, anna, "2026-03-05T10:00:00Z");
		TestClient studentClient = loggedInAs("anna@example.com");

		// when each sends the list without parameters, and the student lists a valid range
		Response teacherResponse = teacher.get(STUDENT_CLASSES);
		Response adminResponse = admin.get(STUDENT_CLASSES);
		Response deactivatedResponse = deactivated.get(STUDENT_CLASSES);
		Response visitorResponse = visitor.get(STUDENT_CLASSES);
		Response control = list(studentClient, STUDENT_CLASSES, FROM, TO);

		// then the teacher and the admin get 403, the deactivated teacher and the client get 401
		teacherResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		adminResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		visitorResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and control: the student gets the class
		assertEquals(List.of(annasClass.toString()), values(items(control), "id"));
	}
}
