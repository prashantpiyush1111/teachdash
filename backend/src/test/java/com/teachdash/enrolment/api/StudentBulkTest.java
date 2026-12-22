package com.teachdash.enrolment.api;

import static com.teachdash.enrolment.api.StudentBulk.PATH;
import static com.teachdash.enrolment.api.StudentBulk.assertCounts;
import static com.teachdash.enrolment.api.StudentBulk.assertCreated;
import static com.teachdash.enrolment.api.StudentBulk.assertFailed;
import static com.teachdash.enrolment.api.StudentBulk.assignmentsOfStudent;
import static com.teachdash.enrolment.api.StudentBulk.assignmentsOfTeacher;
import static com.teachdash.enrolment.api.StudentBulk.codeOf;
import static com.teachdash.enrolment.api.StudentBulk.error;
import static com.teachdash.enrolment.api.StudentBulk.line;
import static com.teachdash.enrolment.api.StudentBulk.linkOf;
import static com.teachdash.enrolment.api.StudentBulk.lines;
import static com.teachdash.enrolment.api.StudentBulk.request;
import static com.teachdash.enrolment.api.StudentBulk.statusOf;
import static com.teachdash.enrolment.api.StudentBulk.tokenOf;
import static com.teachdash.enrolment.api.StudentBulk.usersWithEmail;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.support.ApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** student-enrolment R17-S2 to R17-S6 and R17-S14: bulk adding in response mode, line by line. */
class StudentBulkTest extends ApiTest {

	private static final String STUDENTS = "/api/teacher/students";

	private long mailJobs() {
		return new JobRows(jdbc, clock).readAll().stream().filter(row -> "mail.send".equals(row.type())).count();
	}

	@Test
	@DisplayName("[student-enrolment/R17-S2] Lines carry the link in response mode")
	void linesCarryTheLinkInResponseMode() {
		// given response mode and a logged-in teacher
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when the teacher adds two lines with new emails and the link of the first line is used to set the password
		// "new-password-1"
		var response = teacher.post(PATH, request(lines("anna@example.com", "bea@example.com")));
		var passwordSet = newClient().post("/api/password-links",
				Map.of("token", tokenOf(linkOf(response, 0)), "password", "new-password-1"));
		var login = newClient().login("anna@example.com", "new-password-1");

		// then each created entry has id and a setPasswordLink that starts with the base URL and carries the token in
		// the fragment
		assertCounts(response, 2, 0);
		assertCreated(response, 0, "anna@example.com");
		assertCreated(response, 1, "bea@example.com");
		for (int i = 0; i < 2; i++) {
			response.then()
					.body("results[" + i + "].setPasswordLink", startsWith(APP_BASE_URL + "/set-password#token="))
					// and there is no mailedTo
					.body("results[" + i + "]", not(hasKey("mailedTo")));
		}
		// and no mail is queued
		assertEquals(0, mailJobs());
		// and the first student logs in with "new-password-1"
		passwordSet.then().statusCode(200);
		login.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R17-S3] Refused lines carry the single-student code and the others run")
	void refusedLinesCarryTheSingleStudentCodeAndTheOthersRun() {
		// given a logged-in teacher A, an email of a teacher, an email of an admin, a student already assigned to A,
		// and a student without a password assigned to teacher B
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		createTeacher("t@example.com", "teacher-pass-1");
		createAdmin("admin@example.com", "admin-password-1");
		UUID assigned = createStudent("assigned@example.com", "student-pass-1");
		assignStudent(teacherA, assigned);
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID foreign = createUser("STUDENT", "Foreign", "foreign@example.com", null, true);
		assignStudent(teacherB, foreign);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A adds lines in this order: the teacher's email, the admin's email, the assigned student's
		// email, teacher B's student's email, and a new email
		var response = teacher.post(PATH, request(lines(
				"t@example.com", "admin@example.com", "assigned@example.com", "foreign@example.com",
				"new@example.com")));

		// then the response is 200 with created 1 and failed 4
		assertCounts(response, 1, 4);
		// and the codes of lines 0 to 3 are EMAIL_TAKEN, EMAIL_TAKEN, ALREADY_ENROLLED and STUDENT_EXISTS
		assertFailed(response, 0, "EMAIL_TAKEN");
		assertFailed(response, 1, "EMAIL_TAKEN");
		assertFailed(response, 2, "ALREADY_ENROLLED");
		assertFailed(response, 3, "STUDENT_EXISTS");
		// and line 4 is created
		assertCreated(response, 4, "new@example.com");
		// and teacher B's student is still in teacher B's list only
		assertEquals(0,
				jdbc.sql("select count(*) from teacher_students where teacher_id = :teacher and student_id = :student")
						.param("teacher", teacherA)
						.param("student", foreign)
						.query(Long.class)
						.single());
		loggedInAs("b@example.com").get(STUDENTS).then().statusCode(200).body("items.id", contains(foreign.toString()));
	}

	@Test
	@DisplayName("[student-enrolment/R17-S4] An invalid line fails alone with its errors")
	void anInvalidLineFailsAloneWithItsErrors() {
		// given a logged-in teacher
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		Map<String, Object> noName = new HashMap<>();
		noName.put("email", "noname@example.com");
		Map<String, Object> noEmail = new HashMap<>();
		noEmail.put("name", "Nina");
		long usersBefore = countRows("users");

		// when the teacher adds lines with a blank name, an invalid email, a name of 201 characters, an email with an
		// invisible character, a line with no name and a line with no email, and a valid line " anna@example.com "
		// with a name of "Anna"
		var response = teacher.post(PATH, request(List.of(
				line(" ", "blank@example.com"),
				line("Nina", "not-an-email"),
				line("a".repeat(201), "long@example.com"),
				line("Nina", "nina\u00A0@example.com"),
				noName,
				noEmail,
				line("Anna", " anna@example.com "))));

		// then the response is 200 with created 1 and failed 6
		assertCounts(response, 1, 6);
		// and each failed line has code VALIDATION_FAILED and errors naming the field with the code of the single
		// endpoint
		String[] fields = { "name", "email", "name", "email", "name", "email" };
		String[] codes = { "REQUIRED", "INVALID_FORMAT", "TOO_LONG", "INVALID_FORMAT", "REQUIRED", "REQUIRED" };
		for (int i = 0; i < 6; i++) {
			assertFailed(response, i, "VALIDATION_FAILED");
			response.then().body("results[" + i + "].errors", equalTo(List.of(error(fields[i], codes[i]))));
		}
		// and the created entry shows the email "anna@example.com" and the account stores it without the whitespace
		assertCreated(response, 6, "anna@example.com");
		assertEquals(1, usersWithEmail(jdbc, "anna@example.com"));
		// and no account exists for the failed lines
		assertEquals(usersBefore + 1, countRows("users"));
	}

	@Test
	@DisplayName("[student-enrolment/R17-S5] The same email twice creates one account")
	void theSameEmailTwiceCreatesOneAccount() {
		// given a logged-in teacher
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when the teacher adds the lines "anna@example.com" and "ANNA@example.com", and a line with a new email
		// between them
		var response = teacher.post(PATH, request(lines("anna@example.com", "bea@example.com", "ANNA@example.com")));

		// then the first line is created
		assertCreated(response, 0, "anna@example.com");
		// and the repeated line fails with ALREADY_ENROLLED
		assertFailed(response, 2, "ALREADY_ENROLLED");
		// and the line between them is created
		assertCreated(response, 1, "bea@example.com");
		// and there is exactly one account and one assignment for the email
		assertEquals(1, usersWithEmail(jdbc, "anna@example.com"));
		assertEquals(1, jdbc.sql("""
				select count(*) from teacher_students ts join users u on u.id = ts.student_id
				where ts.teacher_id = :teacher and lower(u.email) = 'anna@example.com'
				""").param("teacher", teacherId).query(Long.class).single());
	}

	@Test
	@DisplayName("[student-enrolment/R17-S6] Existing students with no teacher and no password are assigned")
	void existingStudentsWithNoTeacherAndNoPasswordAreAssigned() {
		// given a logged-in teacher A, and a student without a password, with no teacher and native language "de"
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createStudent("nina@example.com", null, "de");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A adds a line with that student's email in a batch with the native language "fr"
		var response = teacher.post(PATH, request("UTC", "fr", lines("nina@example.com")));

		// then the line is created
		assertCreated(response, 0, "nina@example.com");
		// and the student is in teacher A's list
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", contains(student.toString()));
		assertEquals(1, assignmentsOfStudent(jdbc, student));
		assertEquals(1, assignmentsOfTeacher(jdbc, teacherId));
		// and there is still exactly one account with that email
		assertEquals(1, usersWithEmail(jdbc, "nina@example.com"));
		// and the student's native language is still "de"
		assertEquals("de", studentLanguage(student));
	}

	@Test
	@DisplayName("[student-enrolment/R17-S14] Parallel requests create one account")
	void parallelRequestsCreateOneAccount() throws Exception {
		// given two logged-in teachers
		createTeacher("a@example.com", "teacher-pass-1");
		createTeacher("b@example.com", "teacher-pass-1");
		int requests = 8;
		List<Callable<Response>> calls = new ArrayList<>();
		for (int i = 0; i < requests; i++) {
			TestClient client = loggedInAs(i % 2 == 0 ? "a@example.com" : "b@example.com");
			calls.add(() -> client.post(PATH, request(lines("nina@example.com"))));
		}

		// when both send several parallel bulk requests with a line for the same new email
		List<Response> responses = Parallel.run(calls);

		// then exactly one line over all responses is created
		for (Response response : responses) {
			response.then().statusCode(200);
		}
		List<String> statuses = responses.stream().map(response -> statusOf(response, 0)).toList();
		assertEquals(1, statuses.stream().filter("created"::equals).count(), statuses.toString());
		// and every other line fails with ALREADY_ENROLLED for the winner's teacher, and EMAIL_TAKEN or STUDENT_EXISTS
		// for the other teacher
		int winner = statuses.indexOf("created") % 2;
		for (int i = 0; i < requests; i++) {
			if ("created".equals(statuses.get(i))) {
				continue;
			}
			String code = codeOf(responses.get(i), 0);
			if (i % 2 == winner) {
				assertEquals("ALREADY_ENROLLED", code, statuses.toString());
			}
			else {
				assertTrue(List.of("EMAIL_TAKEN", "STUDENT_EXISTS").contains(code), code);
			}
		}
		// and there is exactly one account, one assignment and one unused link
		assertEquals(1, usersWithEmail(jdbc, "nina@example.com"));
		assertEquals(1, countRows("teacher_students"));
		assertEquals(1, jdbc.sql("select count(*) from one_time_tokens where used_at is null")
				.query(Long.class).single());
	}
}
