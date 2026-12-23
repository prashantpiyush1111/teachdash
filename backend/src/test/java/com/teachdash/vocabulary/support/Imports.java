package com.teachdash.vocabulary.support;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;

/** Requests and response readers of the two import endpoints. */
public final class Imports {

	public static final String PATH = "/api/student/vocabulary/import";

	private Imports() {
	}

	public static String teacherPath(Object studentId) {
		return "/api/teacher/students/" + studentId + "/vocabulary/import";
	}

	public static Map<String, Object> body(Object courseId, Object text) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("courseId", courseId == null ? null : courseId.toString());
		body.put("text", text);
		return body;
	}

	public static Response post(TestClient client, Object courseId, String text) {
		return client.post(PATH, body(courseId, text));
	}

	public static Response teacherPost(TestClient client, Object studentId, Object courseId, String text) {
		return client.post(teacherPath(studentId), body(courseId, text));
	}

	/** 200 with no-store and exactly the properties added, skipped and rejected. */
	public static Response assertImported(Response response) {
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		assertEquals(Set.of("added", "skipped", "rejected"), response.jsonPath().getMap("$").keySet());
		return response;
	}

	/** The added entries as (text, translation) pairs, in the order returned. */
	public static List<List<String>> addedPairs(Response response) {
		List<Map<String, Object>> added = response.jsonPath().getList("added");
		return added.stream()
				.map(entry -> List.of((String) entry.get("text"), (String) entry.get("translation")))
				.toList();
	}

	public static List<String> addedTexts(Response response) {
		return response.jsonPath().getList("added.text");
	}

	public static void assertSkipped(Response response, int... lines) {
		List<Map<String, Object>> expected = new ArrayList<>();
		for (int line : lines) {
			expected.add(Map.of("line", line, "reason", "DUPLICATE"));
		}
		assertEquals(expected, response.jsonPath().getList("skipped"));
	}

	public static Map<String, Object> rejected(int line, String field, String code) {
		return Map.of("line", line, "field", field, "code", code);
	}

	@SafeVarargs
	public static void assertRejected(Response response, Map<String, Object>... items) {
		assertEquals(List.of(items), response.jsonPath().getList("rejected"));
	}
}
