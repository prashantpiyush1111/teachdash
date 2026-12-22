package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;

import io.restassured.response.Response;

/** Request builders, response checks and queries shared by the bulk add tests (student-enrolment R17, R18). */
final class StudentBulk {

	static final String PATH = "/api/teacher/students/bulk";

	private StudentBulk() {
	}

	static Map<String, Object> line(String name, String email) {
		Map<String, Object> line = new LinkedHashMap<>();
		line.put("name", name);
		line.put("email", email);
		return line;
	}

	static Map<String, Object> line(String email) {
		return line("Anna", email);
	}

	static List<Map<String, Object>> lines(String... emails) {
		List<Map<String, Object>> lines = new ArrayList<>();
		for (String email : emails) {
			lines.add(line(email));
		}
		return lines;
	}

	static Map<String, Object> request(String timeZone, String nativeLanguage, Object students) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("timeZone", timeZone);
		body.put("nativeLanguage", nativeLanguage);
		body.put("students", students);
		return body;
	}

	static Map<String, Object> request(Object students) {
		return request("UTC", "en", students);
	}

	/** A request body as JSON text, for the shapes a map cannot carry. */
	static String json(String students) {
		return "{\"timeZone\": \"UTC\", \"nativeLanguage\": \"en\", \"students\": " + students + "}";
	}

	static void assertCounts(Response response, int created, int failed) {
		response.then().statusCode(200)
				.body("created", equalTo(created))
				.body("failed", equalTo(failed));
	}

	static void assertCreated(Response response, int index, String email) {
		String entry = "results[" + index + "]";
		response.then().statusCode(200)
				.body(entry + ".index", equalTo(index))
				.body(entry + ".email", equalTo(email))
				.body(entry + ".status", equalTo("created"))
				.body(entry + ".id", notNullValue())
				.body(entry, not(hasKey("code")));
	}

	static void assertFailed(Response response, int index, String code) {
		String entry = "results[" + index + "]";
		response.then().statusCode(200)
				.body(entry + ".index", equalTo(index))
				.body(entry + ".status", equalTo("failed"))
				.body(entry + ".code", equalTo(code))
				.body(entry, not(hasKey("id")))
				.body(entry, not(hasKey("setPasswordLink")))
				.body(entry, not(hasKey("mailedTo")));
	}

	/** The id of a created line, or a marker that is no id when the response has none. */
	static String createdId(Response response, int index) {
		String id = response.statusCode() == 200 ? response.path("results[" + index + "].id") : null;
		return id == null ? "no-id" : id;
	}

	/** The set-password link of a created line, or a marker that is no link when the response has none. */
	static String linkOf(Response response, int index) {
		String link = response.statusCode() == 200 ? response.path("results[" + index + "].setPasswordLink") : null;
		return link == null ? "no-link" : link;
	}

	/** The token of a link, or a token no link accepts when there is no link. */
	static String tokenOf(String link) {
		int at = link.indexOf("token=");
		return at < 0 ? "no-link" : link.substring(at + "token=".length());
	}

	/** The code of a line of a 200 response, or a marker when there is none. */
	static String codeOf(Response response, int index) {
		String code = response.statusCode() == 200 ? response.path("results[" + index + "].code") : null;
		return code == null ? "no-code" : code;
	}

	static String statusOf(Response response, int index) {
		String status = response.statusCode() == 200 ? response.path("results[" + index + "].status") : null;
		return status == null ? "no-status" : status;
	}

	static long usersWithEmail(JdbcClient jdbc, String email) {
		return jdbc.sql("select count(*) from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(Long.class)
				.single();
	}

	static long assignmentsOfTeacher(JdbcClient jdbc, UUID teacherId) {
		return jdbc.sql("select count(*) from teacher_students where teacher_id = :teacher")
				.param("teacher", teacherId)
				.query(Long.class)
				.single();
	}

	static long assignmentsOfStudent(JdbcClient jdbc, UUID studentId) {
		return jdbc.sql("select count(*) from teacher_students where student_id = :student")
				.param("student", studentId)
				.query(Long.class)
				.single();
	}

	static UUID idOfUser(JdbcClient jdbc, String email) {
		return jdbc.sql("select id from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(UUID.class)
				.optional()
				.orElse(null);
	}

	static Map<String, String> error(String field, String code) {
		return Map.of("field", field, "code", code);
	}
}
