package com.teachdash.plans.api;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.anyOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** plans R2: who reads the catalogue. */
class PlanApiTest extends ApiTest {

	private static final String PLANS = "/api/plans";
	private static final String FREE_PLAN = "/api/plans/free";

	// a small number is read from JSON as an Integer and a large one as a Long; a string equals neither
	private static final List<Map<String, Object>> EXPECTED = List.of(
			plan("free", 1, true, 5, 1073741824, 200000),
			plan("standard", 2, false, 30, 5368709120L, 500000),
			plan("pro", 3, false, 200, 21474836480L, 2000000));

	private static Map<String, Object> plan(
			String code,
			int rank,
			boolean isDefault,
			int maxStudents,
			Number mediaQuotaBytes,
			int llmDailyTokens) {
		return Map.of("code", code, "rank", rank, "isDefault", isDefault, "maxStudents", maxStudents,
				"mediaQuotaBytes", mediaQuotaBytes, "llmDailyTokens", llmDailyTokens);
	}

	private TestClient loggedInTeacher() {
		createTeacher("teacher@example.com", "teacher-pass-1");
		return loggedInAs("teacher@example.com");
	}

	private TestClient loggedInStudent() {
		createStudent("student@example.com", "student-pass-1");
		return loggedInAs("student@example.com");
	}

	private static void assertCatalogue(Response response) {
		response.then().statusCode(200)
				.header("Cache-Control", containsString("no-store"))
				.body("$", equalTo(EXPECTED));
	}

	private static void assertNamesNoTier(Response response) {
		assertThat(response.asString(), not(anyOf(
				containsString("\"free\""), containsString("\"standard\""), containsString("\"pro\""))));
	}

	@Test
	@DisplayName("[plans/R2-S1] An admin reads the three tiers in rank order")
	void anAdminReadsTheThreeTiersInRankOrder() {
		// given an admin, and the free row is the one written last
		TestClient admin = loggedInAdmin();
		jdbc.sql("update plans set rank = rank where code = 'free'").update();
		assertEquals("free", jdbc.sql("select code from plans").query(String.class).list().getLast());

		// when the admin calls GET /api/plans
		var response = admin.get(PLANS);

		// then the answer is 200 with a Cache-Control that contains no-store and exactly this body
		assertCatalogue(response);
	}

	@Test
	@DisplayName("[plans/R2-S2] A teacher reads the same catalogue")
	void aTeacherReadsTheSameCatalogue() {
		// given a teacher
		TestClient teacher = loggedInTeacher();

		// when the teacher calls GET /api/plans
		var response = teacher.get(PLANS);

		// then the answer is 200 with the same body as in R2-S1
		assertCatalogue(response);
	}

	@Test
	@DisplayName("[plans/R2-S3] A student and a client without a session read nothing")
	void aStudentAndAClientWithoutASessionReadNothing() {
		// given a student and a client with no session
		TestClient student = loggedInStudent();
		TestClient visitor = newClient();
		TestClient admin = loggedInAdmin();

		// when the student calls GET /api/plans, HEAD /api/plans and GET /api/plans/free, and the other client calls GET /api/plans
		var list = student.get(PLANS);
		var head = student.head(PLANS);
		var one = student.get(FREE_PLAN);
		var anonymous = visitor.get(PLANS);

		// then the student's answers are 403, with code FORBIDDEN where the answer has a body
		list.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		head.then().statusCode(403);
		one.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		// and the client without a session gets 401 UNAUTHENTICATED
		anonymous.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and no body names a tier
		assertNamesNoTier(list);
		assertNamesNoTier(head);
		assertNamesNoTier(one);
		assertNamesNoTier(anonymous);
		// control: the same path does name the tiers to an admin
		admin.get(PLANS).then().statusCode(200).body(containsString("\"free\""));
	}

	@Test
	@DisplayName("[plans/R2-S4] The catalogue cannot be changed over HTTP")
	void theCatalogueCannotBeChangedOverHttp() {
		// given an admin, a teacher and a student, each sending a valid CSRF header
		TestClient admin = loggedInAdmin();
		TestClient teacher = loggedInTeacher();
		TestClient student = loggedInStudent();
		List<String> stored = storedPlans();
		assertEquals(3, stored.size());

		// when each of them calls POST, PUT, PATCH and DELETE on /api/plans and on /api/plans/free
		List<String> answers = new ArrayList<>();
		answers.addAll(changes("admin", admin));
		answers.addAll(changes("teacher", teacher));
		answers.addAll(changes("student", student));

		// then the admin and the teacher get 405 METHOD_NOT_ALLOWED on /api/plans and 404 NOT_FOUND on /api/plans/free
		// and the student gets 403 FORBIDDEN on both paths
		List<String> expected = new ArrayList<>();
		for (String role : List.of("admin", "teacher", "student")) {
			boolean denied = role.equals("student");
			for (String method : List.of("POST", "PUT", "PATCH", "DELETE")) {
				expected.add(role + " " + method + " " + PLANS
						+ (denied ? " 403 FORBIDDEN" : " 405 METHOD_NOT_ALLOWED"));
				expected.add(role + " " + method + " " + FREE_PLAN + (denied ? " 403 FORBIDDEN" : " 404 NOT_FOUND"));
			}
		}
		assertEquals(expected, answers);
		// and the stored tiers are unchanged
		assertEquals(stored, storedPlans());
	}

	private static List<String> changes(String role, TestClient client) {
		List<String> answers = new ArrayList<>();
		for (String method : List.of("POST", "PUT", "PATCH", "DELETE")) {
			for (String path : List.of(PLANS, FREE_PLAN)) {
				Response response = switch (method) {
					case "POST" -> client.post(path);
					case "PUT" -> client.put(path);
					case "PATCH" -> client.patch(path);
					default -> client.delete(path);
				};
				String code = response.asString().isEmpty() ? "" : response.jsonPath().getString("code");
				answers.add(role + " " + method + " " + path + " " + response.statusCode() + " " + code);
			}
		}
		return answers;
	}

	private List<String> storedPlans() {
		return jdbc.sql("""
				select concat_ws('|', code, rank, is_default, max_students, media_quota_bytes, llm_daily_tokens)
				from plans order by code
				""").query(String.class).list();
	}
}
