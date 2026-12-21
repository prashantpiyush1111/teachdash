package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.mail.support.MailTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** accounts R23-S3 and R23-S16: the test profile runs in response mode. */
class StudentEmailCorrectionResponseModeTest extends MailTest {

	private Response setPassword(String token, String password) {
		return newClient().post("/api/password-links", Map.of("token", token, "password", password));
	}

	@Test
	@DisplayName("[accounts/R23-S3] Response mode returns the link and mails nothing")
	void responseModeReturnsTheLinkAndMailsNothing() {
		// given response mode, a logged-in teacher and an assigned student with no password and an unused
		// set-password link
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String newEmail = address("new.r23s3");
		UUID student = createUser("STUDENT", "Mia", address("old.r23s3"), null, true);
		assignStudent(teacherId, student);
		String older = createToken(student, "SET_PASSWORD", false, teacherId);

		// when the teacher corrects the email, the worker runs due jobs, the older link is used, and then the
		// returned link is used to set the password "new-password-1"
		var response = teacher.post("/api/teacher/students/" + student + "/email", Map.of("email", newEmail));
		worker.runDue();
		var olderLink = setPassword(older, "older-password-1");
		String link = response.statusCode() == 200 ? response.path("setPasswordLink") : null;
		var password = setPassword(link == null ? "missing-token" : tokenFrom(link), "new-password-1");

		// then the correction is 200 with exactly the property setPasswordLink and no mailedTo
		response.then().statusCode(200).body("mailedTo", nullValue());
		assertEquals(Set.of("setPasswordLink"), response.jsonPath().getMap("$").keySet());
		assertTrue(link.startsWith(APP_BASE_URL + "/set-password#token="), link);
		// and the older link gets 410 with code LINK_INVALID
		olderLink.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the student logs in with the new email and "new-password-1"
		password.then().statusCode(200);
		newClient().login(newEmail, "new-password-1").then().statusCode(200);
		// and no mail is sent and no mail.send job exists
		assertTrue(sender.sent().isEmpty(), sender.sent().toString());
		assertEquals(0, mailJobs().size());
	}

	@Test
	@DisplayName("[accounts/R23-S16] Response mode answers 404 for another teacher's student")
	void responseModeAnswers404ForAnotherTeachersStudent() {
		// given response mode, a logged-in teacher A and a student assigned to teacher B with no password and an
		// unused set-password link
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		String email = address("nina.r23s16");
		UUID student = createUser("STUDENT", "Nina", email, null, true);
		assignStudent(teacherB, student);
		String older = createToken(student, "SET_PASSWORD", false, teacherB);

		// when teacher A corrects the email of that student
		var response = teacher.post("/api/teacher/students/" + student + "/email",
				Map.of("email", address("new.r23s16")));
		worker.runDue();

		// then the response is 404 with code NOT_FOUND and the body contains no setPasswordLink
		response.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		assertFalse(response.getBody().asString().contains("setPasswordLink"), response.getBody().asString());
		// and the email and the link are unchanged and no new link is stored
		assertEquals(email, jdbc.sql("select email from users where id = :id").param("id", student)
				.query(String.class).single());
		assertEquals(1L, jdbc.sql("select count(*) from one_time_tokens where user_id = :id").param("id", student)
				.query(Long.class).single());
		assertEquals(1L, jdbc.sql("select count(*) from one_time_tokens where user_id = :id and used_at is null")
				.param("id", student).query(Long.class).single());
		setPassword(older, "older-password-1").then().statusCode(200);
	}
}
