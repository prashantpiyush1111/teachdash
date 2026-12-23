package com.teachdash.schedule.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.schedule.support.ScheduleApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** schedule R2: a teacher lists own classes in a time range. */
class TeacherClassListApiTest extends ScheduleApiTest {

	private static final String FROM = "2026-03-01T00:00:00Z";

	private static final String TO = "2026-03-31T00:00:00Z";

	/** Postgres orders uuids by unsigned bytes, so the first is smaller; Java's UUID order says the opposite. */
	private static final UUID SMALLER = UUID.fromString("7fffffff-0000-4000-8000-000000000000");

	private static final UUID LARGER = UUID.fromString("80000000-0000-4000-8000-000000000000");

	private static Map<String, Object> expected(ClassRow row, String studentName, String startsAt) {
		Map<String, Object> item = new java.util.HashMap<>();
		item.put("id", row.id().toString());
		item.put("studentId", row.studentId().toString());
		item.put("studentName", studentName);
		item.put("startsAt", startsAt);
		item.put("durationMinutes", row.durationMinutes());
		item.put("meetingUrl", row.meetingUrl());
		item.put("whiteboardUrl", row.whiteboardUrl());
		item.put("comment", row.comment());
		item.put("status", null);
		item.put("rescheduled", false);
		item.put("originalStartsAt", null);
		item.put("seriesId", null);
		return item;
	}

	@Test
	@DisplayName("[schedule/R2-S1] The range is inclusive at from, exclusive at to, and ordered by start then id")
	void theRangeIsInclusiveAtFromExclusiveAtToAndOrderedByStartThenId() {
		// given a logged-in teacher A with two students and classes around and inside the range, out of order
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna Smith", "anna@example.com");
		UUID russianAnna = student(teacher, "Анна Иванова", "anna.ru@example.com");
		ClassRow atTo = new ClassRow(UUID.randomUUID(), teacher, anna, "2026-03-31T00:00:00Z", 60, null, null, null,
				null, false, null);
		ClassRow larger = new ClassRow(LARGER, teacher, russianAnna, "2026-03-10T15:30:00Z", 45, null,
				"https://board.example.com/2", "Повторить падежи\nи «времена»", null, false, null);
		ClassRow beforeFrom = new ClassRow(UUID.randomUUID(), teacher, anna, "2026-02-28T23:59:59.999Z", 60, null,
				null, null, null, false, null);
		ClassRow last = new ClassRow(UUID.fromString("10000000-0000-4000-8000-000000000000"), teacher, russianAnna,
				"2026-03-30T23:59:59.999Z", 480, "https://meet.example.com/4", null, null, null, false, null);
		ClassRow smaller = new ClassRow(SMALLER, teacher, anna, "2026-03-10T15:30:00Z", 90,
				"https://meet.example.com/1", null, "Bring the homework", null, false, null);
		ClassRow atFrom = new ClassRow(UUID.fromString("f0000000-0000-4000-8000-000000000000"), teacher, anna,
				"2026-03-01T00:00:00Z", 5, "https://meet.example.com/0", "https://board.example.com/0", null, null,
				false, null);
		for (ClassRow row : List.of(atTo, larger, beforeFrom, last, smaller, atFrom)) {
			insertClass(row);
		}
		jdbc.sql("update users set name = 'Anna Brown' where id = :id").param("id", anna).update();
		TestClient client = loggedInAs("a@example.com");

		// when teacher A lists the range, and again with more fraction digits than are kept
		Response plain = list(client, TEACHER_CLASSES, FROM, TO);
		Response fraction = list(client, TEACHER_CLASSES, "2026-03-01T00:00:00.000999Z",
				"2026-03-31T00:00:00.000999Z");

		// then both are 200 no-store with the four classes of the range in order, each with every property
		List<Map<String, Object>> expected = List.of(
				expected(atFrom, "Anna Brown", "2026-03-01T00:00:00.000Z"),
				expected(smaller, "Anna Brown", "2026-03-10T15:30:00.000Z"),
				expected(larger, "Анна Иванова", "2026-03-10T15:30:00.000Z"),
				expected(last, "Анна Иванова", "2026-03-30T23:59:59.999Z"));
		for (Response response : List.of(plain, fraction)) {
			List<Map<String, Object>> items = items(response);
			assertEquals(expected, items);
			items.forEach(item -> assertEquals(TEACHER_KEYS, item.keySet()));
		}
	}

	@Test
	@DisplayName("[schedule/R2-S2] Only the caller's classes are listed")
	void onlyTheCallersClassesAreListed() {
		// given teacher A with a student and no class in March, and teacher B with "Борис" and a class in March
		UUID teacherA = teacher("Teacher A", "a@example.com");
		student(teacherA, "Anna", "anna@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID boris = student(teacherB, "Борис", "boris@example.com");
		UUID borisClass = insertClass(teacherB, boris, "2026-03-05T10:00:00Z");
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");

		// when teacher A and teacher B each list March
		Response listA = list(a, TEACHER_CLASSES, FROM, TO);
		Response listB = list(b, TEACHER_CLASSES, FROM, TO);

		// then teacher A gets 200 [] without "Борис"
		assertEquals(List.of(), items(listA));
		listA.then().body(not(containsString("Борис")));
		// and teacher B gets exactly that one class
		List<Map<String, Object>> items = items(listB);
		assertEquals(List.of(borisClass.toString()), values(items, "id"));
		assertEquals(List.of("Борис"), values(items, "studentName"));
	}

	@Test
	@DisplayName("[schedule/R2-S3] Stored status, rescheduled and original start are answered to the teacher")
	void storedStatusRescheduledAndOriginalStartAreAnsweredToTheTeacher() {
		// given teacher A with four classes of the four stored statuses, one of them rescheduled
		UUID teacher = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacher, "Anna", "anna@example.com");
		insertClass(new ClassRow(UUID.randomUUID(), teacher, anna, "2026-03-02T10:00:00Z", 60, null, null, null,
				null, true, "2026-02-28T09:00:00Z"));
		List<String> statuses = List.of("HELD", "CANCELLED_IN_ADVANCE", "CANCELLED_PAID");
		for (int i = 0; i < statuses.size(); i++) {
			insertClass(new ClassRow(UUID.randomUUID(), teacher, anna, "2026-03-0" + (3 + i) + "T10:00:00Z", 60, null,
					null, null, statuses.get(i), false, null));
		}
		TestClient client = loggedInAs("a@example.com");

		// when teacher A lists the range
		Response response = list(client, TEACHER_CLASSES, FROM, TO);

		// then the items hold the stored status, rescheduled and original start
		List<Map<String, Object>> items = items(response);
		assertEquals(Arrays.asList(null, "HELD", "CANCELLED_IN_ADVANCE", "CANCELLED_PAID"), values(items, "status"));
		assertEquals(List.of(true, false, false, false), values(items, "rescheduled"));
		assertEquals(Arrays.asList("2026-02-28T09:00:00.000Z", null, null, null),
				values(items, "originalStartsAt"));
	}

	@Test
	@DisplayName("[schedule/R2-S4] The range is at most 62 days and from is before to")
	void theRangeIsAtMost62DaysAndFromIsBeforeTo() {
		// given a logged-in teacher A
		teacher("Teacher A", "a@example.com");
		TestClient client = loggedInAs("a@example.com");
		String from = "2026-01-01T00:00:00Z";

		// when teacher A lists with each end
		Response exactly = list(client, TEACHER_CLASSES, from, "2026-03-04T00:00:00Z");
		Response exactlyAfterCut = list(client, TEACHER_CLASSES, from, "2026-03-04T00:00:00.000999Z");
		List<Response> refused = List.of(
				list(client, TEACHER_CLASSES, from, "2026-03-04T00:00:00.001Z"),
				list(client, TEACHER_CLASSES, from, "2026-01-01T00:00:00Z"),
				list(client, TEACHER_CLASSES, from, "2026-01-01T00:00:00.000999Z"),
				list(client, TEACHER_CLASSES, from, "2025-12-31T00:00:00Z"));

		// then the first two are 200 and the other four are 400 at to
		exactly.then().statusCode(200);
		exactlyAfterCut.then().statusCode(200);
		refused.forEach(response -> assertValidationFailed(response, error("to", "INVALID_FORMAT")));
	}

	@Test
	@DisplayName("[schedule/R2-S5] Missing, blank, repeated and malformed parameters are named")
	void missingBlankRepeatedAndMalformedParametersAreNamed() {
		// given a logged-in teacher A
		teacher("Teacher A", "a@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A lists with each bad set of parameters; the client encodes the space as %20 or +
		Response none = client.get(TEACHER_CLASSES);
		Response blank = list(client, TEACHER_CLASSES, "", " ");
		Response twice = client.getWithQuery(TEACHER_CLASSES, "from", FROM, "from", FROM, "to", TO, "to", TO);
		Response blankTwice = client.getWithQuery(TEACHER_CLASSES, "from", "", "from", "", "to", "", "to", "");
		Response offsetAndEpoch = list(client, TEACHER_CLASSES, "2026-01-01T00:00:00+00:00", "1772359200000");
		Response yearZero = list(client, TEACHER_CLASSES, FROM, "0000-01-01T00:00:00Z");

		// then each response is 400 with the named entries
		assertValidationFailed(none, error("from", "REQUIRED"), error("to", "REQUIRED"));
		assertValidationFailed(blank, error("from", "REQUIRED"), error("to", "REQUIRED"));
		for (Response response : List.of(twice, blankTwice, offsetAndEpoch)) {
			assertValidationFailed(response, error("from", "INVALID_FORMAT"), error("to", "INVALID_FORMAT"));
		}
		assertValidationFailed(yearZero, error("to", "INVALID_FORMAT"));
	}

	@Test
	@DisplayName("[schedule/R2-S6] Only an active teacher lists, and role comes before the range")
	void onlyAnActiveTeacherListsAndRoleComesBeforeTheRange() {
		// given an admin, a student, a teacher A who is then deactivated, and a client with no session
		UUID teacherA = teacher("Teacher A", "a@example.com");
		student(teacherA, "Anna", "anna@example.com");
		TestClient admin = loggedInAdmin();
		TestClient studentClient = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherA).update();
		TestClient visitor = newClient();
		// and, as a control, an active teacher B with a class
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID boris = student(teacherB, "Boris", "boris@example.com");
		UUID borisClass = insertClass(teacherB, boris, "2026-03-05T10:00:00Z");
		TestClient active = loggedInAs("b@example.com");

		// when each sends the list without parameters, and teacher B lists a valid range
		Response adminResponse = admin.get(TEACHER_CLASSES);
		Response studentResponse = studentClient.get(TEACHER_CLASSES);
		Response deactivatedResponse = deactivated.get(TEACHER_CLASSES);
		Response visitorResponse = visitor.get(TEACHER_CLASSES);
		Response control = list(active, TEACHER_CLASSES, FROM, TO);

		// then the admin and the student get 403, teacher A and the client get 401
		adminResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		studentResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		visitorResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and control: the active teacher gets the class
		assertEquals(List.of(borisClass.toString()), values(items(control), "id"));
	}

	@Test
	@DisplayName("[schedule/R2-S7] Removing a student and deactivating a teacher delete the classes for good")
	void removingAStudentAndDeactivatingATeacherDeleteTheClassesForGood() {
		// given teacher A with "Anna" and "Boris" and teacher B with "Вера", each with a past held and a future class
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		UUID boris = student(teacherA, "Boris", "boris@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID vera = student(teacherB, "Вера", "vera@example.com");
		Instant now = Instant.now(clock).truncatedTo(ChronoUnit.SECONDS);
		String past = now.minus(Duration.ofDays(10)).toString();
		String future = now.plus(Duration.ofDays(10)).toString();
		List<UUID> borisClasses = new java.util.ArrayList<>();
		for (UUID student : List.of(anna, boris, vera)) {
			UUID teacher = student.equals(vera) ? teacherB : teacherA;
			UUID held = insertClass(new ClassRow(UUID.randomUUID(), teacher, student, past, 60, null, null, null,
					"HELD", false, null));
			UUID planned = insertClass(teacher, student, future);
			if (student.equals(boris)) {
				borisClasses.add(held);
				borisClasses.add(planned);
			}
		}
		String from = now.minus(Duration.ofDays(20)).toString();
		String to = now.plus(Duration.ofDays(20)).toString();
		TestClient a = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when "Anna" is removed, teacher B is deactivated and reactivated, and "Anna" is added again
		Response removal = a.delete("/api/teacher/students/" + anna);
		Response deactivation = admin.post("/api/admin/teachers/" + teacherB + "/deactivate");
		Response reactivation = admin.post("/api/admin/teachers/" + teacherB + "/reactivate");
		Response addition = a.post("/api/teacher/students",
				Map.of("name", "Anna", "email", "anna@example.com", "timeZone", "UTC", "nativeLanguage", "en"));
		TestClient b = newClient();
		Response login = b.login("b@example.com", PASSWORD);
		Response listA = list(a, TEACHER_CLASSES, from, to);
		Response listB = list(b, TEACHER_CLASSES, from, to);

		// then the actions succeed
		removal.then().statusCode(204);
		deactivation.then().statusCode(204);
		reactivation.then().statusCode(204);
		addition.then().statusCode(201).body("id", equalTo(anna.toString()));
		login.then().statusCode(200);
		// and no class of "Anna" or "Вера" is stored
		assertEquals(0, countClassesOfStudent(anna));
		assertEquals(0, countClassesOfStudent(vera));
		// and teacher A's list holds only Boris's two classes
		assertEquals(borisClasses.stream().map(UUID::toString).toList(), values(items(listA), "id"));
		// and teacher B lists []
		assertEquals(List.of(), items(listB));
	}
}
