package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.mail.support.MailTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** accounts R22-S3 and R22-S14: the test profile runs in response mode. */
class AdminEmailCorrectionResponseModeTest extends MailTest {

	private Response setPassword(String token, String password) {
		return newClient().post("/api/password-links", Map.of("token", token, "password", password));
	}

	@Test
	@DisplayName("[accounts/R22-S3] Response mode returns the link and mails nothing")
	void responseModeReturnsTheLinkAndMailsNothing() {
		// given response mode, a logged-in admin and a teacher with no password and an unused set-password link
		TestClient admin = loggedInAdmin();
		UUID adminId = jdbc.sql("select id from users where email = 'admin@example.com'").query(UUID.class).single();
		String newEmail = address("new.r22s3");
		UUID teacher = createUser("TEACHER", "Anna", address("old.r22s3"), null, true);
		String older = createToken(teacher, "SET_PASSWORD", false, adminId);

		// when the admin corrects the email, the worker runs due jobs, the older link is used, and then the returned
		// link is used to set the password "new-password-1"
		var response = admin.post("/api/admin/teachers/" + teacher + "/email", Map.of("email", newEmail));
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
		// and the teacher logs in with the new email and "new-password-1"
		password.then().statusCode(200);
		newClient().login(newEmail, "new-password-1").then().statusCode(200);
		// and no mail is sent and no mail.send job exists
		assertTrue(sender.sent().isEmpty(), sender.sent().toString());
		assertEquals(0, mailJobs().size());
	}

	@Test
	@DisplayName("[accounts/R22-S14] Response mode answers 404 for ids that are not teachers")
	void responseModeAnswers404ForIdsThatAreNotTeachers() {
		// given response mode, a logged-in admin, a student and a second admin with an unused set-password link each,
		// and an id with no account
		TestClient admin = loggedInAdmin();
		UUID adminId = jdbc.sql("select id from users where email = 'admin@example.com'").query(UUID.class).single();
		String studentEmail = address("nina.r22s14");
		String adminEmail = address("admin.r22s14");
		UUID student = createUser("STUDENT", "Nina", studentEmail, null, true);
		UUID secondAdmin = createUser("ADMIN", "Admin Two", adminEmail, null, true);
		String studentLink = createToken(student, "SET_PASSWORD", false, adminId);
		String adminLink = createToken(secondAdmin, "SET_PASSWORD", false, adminId);

		// when the admin corrects the email of the student, of the second admin and of the unknown id
		List<Response> responses = List.of(
				admin.post("/api/admin/teachers/" + student + "/email", Map.of("email", address("new1.r22s14"))),
				admin.post("/api/admin/teachers/" + secondAdmin + "/email", Map.of("email", address("new2.r22s14"))),
				admin.post("/api/admin/teachers/" + UUID.randomUUID() + "/email",
						Map.of("email", address("new3.r22s14"))));
		worker.runDue();

		// then all three responses are 404 with code NOT_FOUND and no body contains setPasswordLink
		responses.forEach(r -> {
			r.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
			assertFalse(r.getBody().asString().contains("setPasswordLink"), r.getBody().asString());
		});
		// and the two accounts keep their email and their unused link, and no new link is stored
		assertEquals(studentEmail, emailOf(student));
		assertEquals(adminEmail, emailOf(secondAdmin));
		assertEquals(1, tokenCount(student));
		assertEquals(1, tokenCount(secondAdmin));
		assertEquals(1, unusedTokens(student));
		assertEquals(1, unusedTokens(secondAdmin));
		setPassword(studentLink, "older-password-1").then().statusCode(200);
		setPassword(adminLink, "older-password-2").then().statusCode(200);
	}

	private String emailOf(UUID id) {
		return jdbc.sql("select email from users where id = :id").param("id", id).query(String.class).single();
	}

	private long tokenCount(UUID id) {
		return jdbc.sql("select count(*) from one_time_tokens where user_id = :id").param("id", id)
				.query(Long.class).single();
	}

	private long unusedTokens(UUID id) {
		return jdbc.sql("select count(*) from one_time_tokens where user_id = :id and used_at is null")
				.param("id", id).query(Long.class).single();
	}
}
