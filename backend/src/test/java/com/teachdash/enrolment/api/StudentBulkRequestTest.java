package com.teachdash.enrolment.api;

import static com.teachdash.enrolment.api.StudentBulk.PATH;
import static com.teachdash.enrolment.api.StudentBulk.assertCounts;
import static com.teachdash.enrolment.api.StudentBulk.assertCreated;
import static com.teachdash.enrolment.api.StudentBulk.assertFailed;
import static com.teachdash.enrolment.api.StudentBulk.error;
import static com.teachdash.enrolment.api.StudentBulk.createdId;
import static com.teachdash.enrolment.api.StudentBulk.json;
import static com.teachdash.enrolment.api.StudentBulk.line;
import static com.teachdash.enrolment.api.StudentBulk.lines;
import static com.teachdash.enrolment.api.StudentBulk.request;
import static com.teachdash.enrolment.api.StudentBulk.usersWithEmail;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** student-enrolment R18-S1 to R18-S8, R18-S10 and R18-S11: the bulk body, its limits and who may call it. */
class StudentBulkRequestTest extends ApiTest {

	private static final String STUDENTS = "/api/teacher/students";
	private static final String VALID = "{\"name\": \"Anna\", \"email\": \"anna@example.com\"}";

	private TestClient teacher() {
		createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	/** A 400 VALIDATION_FAILED with exactly the given error. */
	private static void assertRejected(Response response, Map<String, String> expected) {
		response.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(expected)));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S1] The batch time zone and native language apply to every line")
	void theBatchTimeZoneAndNativeLanguageApplyToEveryLine() {
		// given a logged-in teacher
		TestClient teacher = teacher();

		// when the teacher adds two new students with the time zone "Europe/Belgrade" and the native language " sr "
		var response = teacher.post(PATH,
				request("Europe/Belgrade", " sr ", lines("anna@example.com", "bea@example.com")));

		// then both lines are created
		assertCounts(response, 2, 0);
		assertCreated(response, 0, "anna@example.com");
		assertCreated(response, 1, "bea@example.com");
		// and the teacher's student details show the time zone "Europe/Belgrade" and the native language "sr" for both
		for (int i = 0; i < 2; i++) {
			teacher.get(STUDENTS + "/" + createdId(response, i)).then().statusCode(200)
					.body("timeZone", equalTo("Europe/Belgrade"))
					.body("nativeLanguage", equalTo("sr"));
		}
	}

	@Test
	@DisplayName("[student-enrolment/R18-S2] A bad time zone or native language rejects the whole request")
	void aBadTimeZoneOrNativeLanguageRejectsTheWholeRequest() {
		// given a logged-in teacher
		TestClient teacher = teacher();
		long usersBefore = countRows("users");
		List<Map<String, Object>> students = lines("anna@example.com");
		Map<String, Object> noTimeZone = request("UTC", "en", students);
		noTimeZone.remove("timeZone");
		Map<String, Object> noLanguage = request("UTC", "en", students);
		noLanguage.remove("nativeLanguage");

		// when the teacher sends one valid line with, in turn, no time zone, an unknown time zone, no native language,
		// a blank native language and the native language "xx"
		var withoutTimeZone = teacher.post(PATH, noTimeZone);
		var unknownTimeZone = teacher.post(PATH, request("Mars/Base", "en", students));
		var withoutLanguage = teacher.post(PATH, noLanguage);
		var blankLanguage = teacher.post(PATH, request("UTC", " ", students));
		var unknownLanguage = teacher.post(PATH, request("UTC", "xx", students));

		// then the responses are 400 with code VALIDATION_FAILED and errors with timeZone or nativeLanguage and the
		// codes of R1 and R13
		assertRejected(withoutTimeZone, error("timeZone", "REQUIRED"));
		assertRejected(unknownTimeZone, error("timeZone", "INVALID_FORMAT"));
		assertRejected(withoutLanguage, error("nativeLanguage", "REQUIRED"));
		assertRejected(blankLanguage, error("nativeLanguage", "REQUIRED"));
		assertRejected(unknownLanguage, error("nativeLanguage", "INVALID_FORMAT"));
		// and no account is created
		assertEquals(usersBefore, countRows("users"));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S3] A bad students value rejects the whole request")
	void aBadStudentsValueRejectsTheWholeRequest() {
		// given a logged-in teacher
		TestClient teacher = teacher();
		long usersBefore = countRows("users");
		List<Map<String, Object>> tooMany = new ArrayList<>();
		for (int i = 0; i < 51; i++) {
			tooMany.add(line("student" + i + "@example.com"));
		}

		// when the teacher sends no students, null, a string, an object, an empty array, and an array of 51 valid lines
		var missing = teacher.post(PATH, "{\"timeZone\": \"UTC\", \"nativeLanguage\": \"en\"}");
		var nulled = teacher.post(PATH, json("null"));
		var string = teacher.post(PATH, json("\"anna@example.com\""));
		var object = teacher.post(PATH, json(VALID));
		var empty = teacher.post(PATH, json("[]"));
		var over = teacher.post(PATH, request(tooMany));

		// then the responses are 400 with code VALIDATION_FAILED and errors with the field students and the code
		assertRejected(missing, error("students", "REQUIRED"));
		assertRejected(nulled, error("students", "REQUIRED"));
		assertRejected(string, error("students", "INVALID_TYPE"));
		assertRejected(object, error("students", "INVALID_TYPE"));
		assertRejected(empty, error("students", "TOO_SHORT"));
		assertRejected(over, error("students", "TOO_LONG"));
		// and no account is created
		assertEquals(usersBefore, countRows("users"));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S11] A bad line shape rejects the whole request")
	void aBadLineShapeRejectsTheWholeRequest() {
		// given a logged-in teacher
		TestClient teacher = teacher();
		long usersBefore = countRows("users");

		// when the teacher sends, in turn, requests of a valid line followed by null, by a string, by a number, by an
		// object with an unknown property, by an object with name as a number, and by an object with email as an object
		var nulled = teacher.post(PATH, json("[" + VALID + ", null]"));
		var string = teacher.post(PATH, json("[" + VALID + ", \"bea@example.com\"]"));
		var number = teacher.post(PATH, json("[" + VALID + ", 5]"));
		var unknown = teacher.post(PATH,
				json("[" + VALID + ", {\"name\": \"Bea\", \"email\": \"bea@example.com\", \"x\": 1}]"));
		var nameNumber = teacher.post(PATH, json("[" + VALID + ", {\"name\": 5, \"email\": \"bea@example.com\"}]"));
		var emailObject = teacher.post(PATH, json("[" + VALID + ", {\"name\": \"Bea\", \"email\": {}}]"));

		// then the responses are 400 with code VALIDATION_FAILED and errors naming students[1], students[1].name or
		// students[1].email with INVALID_TYPE or UNKNOWN_FIELD
		assertRejected(nulled, error("students[1]", "INVALID_TYPE"));
		assertRejected(string, error("students[1]", "INVALID_TYPE"));
		assertRejected(number, error("students[1]", "INVALID_TYPE"));
		unknown.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", hasSize(1))
				.body("errors[0].code", equalTo("UNKNOWN_FIELD"))
				.body("errors[0].field", startsWith("students[1]"));
		assertRejected(nameNumber, error("students[1].name", "INVALID_TYPE"));
		assertRejected(emailObject, error("students[1].email", "INVALID_TYPE"));
		// and no account is created, not even for the valid line
		assertEquals(usersBefore, countRows("users"));
		assertEquals(0, usersWithEmail(jdbc, "anna@example.com"));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S4] Fifty lines are accepted")
	void fiftyLinesAreAccepted() {
		// given response mode and a logged-in teacher
		TestClient teacher = teacher();
		String[] emails = IntStream.range(0, 50).mapToObj(i -> "student" + i + "@example.com").toArray(String[]::new);

		// when the teacher adds 50 lines with new emails
		var response = teacher.post(PATH, request(lines(emails)));

		// then the response is 200 with created 50 and results of 50 entries with index 0 to 49
		assertCounts(response, 50, 0);
		response.then()
				.body("results", hasSize(50))
				.body("results.index", equalTo(IntStream.range(0, 50).boxed().toList()));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S5] Every line failing still answers 200")
	void everyLineFailingStillAnswers200() {
		// given a logged-in teacher and a student already assigned to the teacher
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		UUID assigned = createStudent("assigned@example.com", "student-pass-1");
		assignStudent(teacherId, assigned);
		TestClient teacher = loggedInAs("a@example.com");

		// when the teacher adds two lines with the assigned student's email and an invalid email
		var response = teacher.post(PATH, request(lines("assigned@example.com", "not-an-email")));

		// then the response is 200 with created 0, failed 2 and two failed entries in order
		assertCounts(response, 0, 2);
		assertFailed(response, 0, "ALREADY_ENROLLED");
		assertFailed(response, 1, "VALIDATION_FAILED");
		response.then().body("results", hasSize(2));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S6] Request without a CSRF token is rejected")
	void requestWithoutACsrfTokenIsRejected() {
		// given a logged-in teacher
		TestClient teacher = teacher().withoutCsrfHeader();
		long usersBefore = countRows("users");

		// when the teacher sends a valid bulk request without a CSRF token
		var response = teacher.post(PATH, request(lines("anna@example.com")));

		// then the response is 403 with code CSRF_INVALID
		response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		// and no account is created
		assertEquals(usersBefore, countRows("users"));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S7] Only a teacher may call it")
	void onlyATeacherMayCallIt() {
		// given a logged-in admin, a logged-in student and a client with no session
		TestClient admin = loggedInAdmin();
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");
		TestClient anonymous = newClient();
		long usersBefore = countRows("users");

		// when each sends a valid bulk request
		var byAdmin = admin.post(PATH, request(lines("anna@example.com")));
		var byStudent = student.post(PATH, request(lines("anna@example.com")));
		var byAnonymous = anonymous.post(PATH, request(lines("anna@example.com")));

		// then the admin's and the student's responses are 403 with code FORBIDDEN
		byAdmin.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		byStudent.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		// and the third is 401 with code UNAUTHENTICATED
		byAnonymous.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and no account is created
		assertEquals(usersBefore, countRows("users"));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S8] A deactivated teacher is refused")
	void aDeactivatedTeacherIsRefused() {
		// given a teacher with an open session who is then deactivated
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherId).update();
		long usersBefore = countRows("users");

		// when the teacher sends a valid bulk request
		var response = teacher.post(PATH, request(lines("anna@example.com")));

		// then the response is 401 with code UNAUTHENTICATED
		response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and no account is created
		assertEquals(usersBefore, countRows("users"));
	}

	@Test
	@DisplayName("[student-enrolment/R18-S10] Created students belong to the calling teacher only")
	void createdStudentsBelongToTheCallingTeacherOnly() {
		// given teachers A and B, and an email that belongs to a teacher, an admin, a student of teacher B and a
		// student of teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		createAdmin("admin@example.com", "admin-password-1");
		UUID ofB = createUser("STUDENT", "Of B", "of-b@example.com", null, true);
		assignStudent(teacherB, ofB);
		UUID ofA = createStudent("of-a@example.com", "student-pass-1");
		assignStudent(teacherA, ofA);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient other = loggedInAs("b@example.com");

		// when teacher A adds those four emails and a new one in one request
		var response = teacher.post(PATH, request(lines(
				"b@example.com", "admin@example.com", "of-b@example.com", "of-a@example.com", "new@example.com")));

		// then the lines fail with EMAIL_TAKEN, EMAIL_TAKEN, STUDENT_EXISTS and ALREADY_ENROLLED
		assertCounts(response, 1, 4);
		assertFailed(response, 0, "EMAIL_TAKEN");
		assertFailed(response, 1, "EMAIL_TAKEN");
		assertFailed(response, 2, "STUDENT_EXISTS");
		assertFailed(response, 3, "ALREADY_ENROLLED");
		// and the new line is created
		assertCreated(response, 4, "new@example.com");
		// and the new student is in teacher A's list and not in teacher B's
		String created = createdId(response, 4);
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", org.hamcrest.Matchers.hasItem(created));
		other.get(STUDENTS).then().statusCode(200).body("items.id", contains(ofB.toString()));
	}
}
