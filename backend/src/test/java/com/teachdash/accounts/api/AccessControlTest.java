package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.http.Cookie;
import io.restassured.response.Response;

/** R4 role-based access. */
class AccessControlTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R4-S1] No session is rejected")
	void noSessionIsRejected() {
		// given a request without a session

		// when it calls the current-user endpoint
		var response = newClient().get("/api/me");

		// then the response is 401
		response.then().statusCode(401);
	}

	@Test
	@DisplayName("[accounts/R4-S2] Teacher cannot call admin endpoints")
	void teacherCannotCallAdminEndpoints() {
		// given a logged-in teacher
		createTeacher("teacher@example.com", "teacher-pass-1");
		var teacher = loggedInAs("teacher@example.com");

		// when the teacher calls the admin endpoint that lists teachers
		var response = teacher.get("/api/admin/teachers");

		// then the response is 403
		response.then().statusCode(403);
	}

	@Test
	@DisplayName("[accounts/R4-S3] Student cannot call admin endpoints")
	void studentCannotCallAdminEndpoints() {
		// given a logged-in student
		createStudent("student@example.com", "student-pass-1");
		var student = loggedInAs("student@example.com");

		// when the student calls the admin endpoint that lists teachers
		var response = student.get("/api/admin/teachers");

		// then the response is 403
		response.then().statusCode(403);
	}

	@Test
	@DisplayName("[accounts/R4-S4] Request without CSRF token is rejected")
	void requestWithoutCsrfTokenIsRejected() {
		// given a logged-in teacher
		createTeacher("teacher@example.com", "teacher-pass-1");
		var teacher = loggedInAs("teacher@example.com");
		var change = Map.of("name", "Changed Name", "timeZone", "Asia/Dubai");

		// when the teacher changes their profile without the CSRF token, and then with it
		var withoutToken = teacher.snapshot().withoutCsrfHeader().patch("/api/me", change);
		var afterFirst = jdbc.sql("select name, time_zone from users where email = 'teacher@example.com'")
				.query()
				.singleRow();
		var withToken = teacher.patch("/api/me", change);

		// then the first response is 403 and leaves the profile unchanged, and the second is 200
		withoutToken.then().statusCode(403);
		assertEquals("Teacher", afterFirst.get("name"));
		assertEquals("UTC", afterFirst.get("time_zone"));
		withToken.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R4-S5] Non-admins cannot call admin endpoints that change data")
	void nonAdminsCannotChangeData() {
		// given a logged-in teacher, a logged-in student, the admin account and another teacher
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID otherId = createTeacher("other@example.com", "other-pass-123");
		createTeacher("teacher@example.com", "teacher-pass-1");
		createStudent("student@example.com", "student-pass-1");
		var teacher = loggedInAs("teacher@example.com");
		var student = loggedInAs("student@example.com");
		var usersBefore = jdbc.sql("select * from users order by email").query().listOfRows();

		// when each of them calls every admin endpoint that changes data
		List<Response> responses = new ArrayList<>();
		for (TestClient client : List.of(teacher, student)) {
			responses.add(client.post("/api/admin/teachers",
					Map.of("name", "New", "email", "new@example.com", "timeZone", "UTC", "nativeLanguage", "en")));
			responses.add(client.post("/api/admin/teachers/" + otherId + "/deactivate"));
			responses.add(client.post("/api/admin/teachers/" + otherId + "/reactivate"));
			responses.add(client.post("/api/admin/users/" + adminId + "/reset-link"));
		}

		// then every response is 403, no account is created or changed, and no link is issued
		responses.forEach(r -> r.then().statusCode(403));
		assertEquals(usersBefore, jdbc.sql("select * from users order by email")
				.query()
				.listOfRows());
		assertEquals(0, jdbc.sql("select count(*) from one_time_tokens").query(Long.class).single());
	}

	@Test
	@DisplayName("[accounts/R4-S6] Anonymous response sets the CSRF cookie")
	void anonymousResponseSetsTheCsrfCookie() {
		// given a client with no cookies (plain request, not the test client that brings its own token)

		// when it calls the current-user endpoint
		var response = io.restassured.RestAssured.given().port(port).get("/api/me");

		// then the response is 401 and sets a non-empty XSRF-TOKEN cookie
		response.then()
				.statusCode(401)
				.cookie("XSRF-TOKEN", not(emptyOrNullString()));
	}

	@Test
	@DisplayName("[accounts/R4-S7] Login response carries a new CSRF token")
	void loginResponseCarriesANewCsrfToken() {
		// given a client with a CSRF cookie and an active account
		createTeacher("teacher@example.com", "teacher-pass-1");
		String oldToken = "old-token-value";

		// when the client logs in, and then sends a state-changing request with the token from the login response
		Response login = given()
				.port(port)
				.contentType("application/json")
				.cookie("XSRF-TOKEN", oldToken)
				.header("X-XSRF-TOKEN", oldToken)
				.body(Map.of("email", "teacher@example.com", "password", "teacher-pass-1"))
				.post("/api/auth/login");
		Cookie newCsrfCookie = login.getDetailedCookie("XSRF-TOKEN");
		String newToken = newCsrfCookie == null ? "" : newCsrfCookie.getValue();
		Response nextRequest = given()
				.port(port)
				.contentType("application/json")
				.cookie("SESSION", login.cookie("SESSION"))
				.cookie("XSRF-TOKEN", newToken)
				.header("X-XSRF-TOKEN", newToken)
				.body(Map.of("name", "Changed Name", "timeZone", "UTC"))
				.patch("/api/me");

		// then the login response sets a new non-empty XSRF-TOKEN cookie with SameSite=Lax, different from the old one, and the next request is not rejected for CSRF
		login.then().statusCode(200);
		assertNotNull(newCsrfCookie);
		assertFalse(newToken.isEmpty());
		assertNotEquals(oldToken, newToken);
		assertEquals("Lax", newCsrfCookie.getSameSite());
		nextRequest.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R22-S12] Only an admin with a session and a CSRF token may correct a teacher's email")
	void onlyAnAdminWithASessionAndACsrfTokenMayCorrectATeachersEmail() {
		// given a teacher with no password and an unused set-password link, a logged-in teacher, a logged-in student,
		// an admin with no CSRF token and a client with a CSRF token and no session
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID target = createUser("TEACHER", "Target", "target@example.com", null, true);
		String older = createToken(target, "SET_PASSWORD", false, adminId);
		createTeacher("teacher@example.com", "teacher-pass-1");
		createStudent("student@example.com", "student-pass-1");
		var teacher = loggedInAs("teacher@example.com");
		var student = loggedInAs("student@example.com");
		var adminWithoutToken = loggedInAs("admin@example.com").withoutCsrfHeader();
		var anonymous = newClient();
		String path = "/api/admin/teachers/" + target + "/email";
		var body = Map.of("email", "corrected@example.com");

		// when each of them calls POST /api/admin/teachers/{id}/email for that teacher
		var byTeacher = teacher.post(path, body);
		var byStudent = student.post(path, body);
		var byAdminWithoutToken = adminWithoutToken.post(path, body);
		var byAnonymous = anonymous.post(path, body);

		// then the teacher's and the student's responses are 403
		byTeacher.then().statusCode(403);
		byStudent.then().statusCode(403);
		// and the admin without the token gets 403 with code CSRF_INVALID
		byAdminWithoutToken.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		// and the client without a session gets 401
		byAnonymous.then().statusCode(401);
		// and the email is unchanged, the older link still sets the password and no mail is sent
		assertEquals("target@example.com",
				jdbc.sql("select email from users where id = :id").param("id", target).query(String.class).single());
		assertEquals(1, jdbc.sql("select count(*) from one_time_tokens where user_id = :id")
				.param("id", target).query(Long.class).single());
		assertEquals(0, countRows("jobs"));
		newClient().post("/api/password-links", Map.of("token", older, "password", "older-password-1"))
				.then().statusCode(200);
	}
}
