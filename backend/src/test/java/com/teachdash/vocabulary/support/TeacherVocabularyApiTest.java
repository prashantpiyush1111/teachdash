package com.teachdash.vocabulary.support;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;

import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;

/** Base of the tests of the teacher side of the dictionary. Everything but the endpoints under test is direct. */
public abstract class TeacherVocabularyApiTest extends VocabularyApiTest {

	protected static String teacherPath(Object studentId) {
		return "/api/teacher/students/" + studentId + "/vocabulary";
	}

	protected static String teacherEntryPath(Object studentId, Object id) {
		return teacherPath(studentId) + "/" + id;
	}

	protected static Response teacherList(TestClient client, Object studentId, String... namesAndValues) {
		return client.getWithQuery(teacherPath(studentId), namesAndValues);
	}

	protected static Response teacherAdd(TestClient client, Object studentId, Map<String, Object> body) {
		return client.post(teacherPath(studentId), body);
	}

	protected static Response teacherAdd(
			TestClient client,
			Object studentId,
			Object courseId,
			String text,
			String translation) {
		return teacherAdd(client, studentId, body(courseId, text, translation));
	}

	protected static Response teacherEdit(TestClient client, Object studentId, Object id, Map<String, Object> body) {
		return client.patch(teacherEntryPath(studentId, id), body);
	}

	protected static Response teacherDelete(TestClient client, Object studentId, Object id) {
		return client.delete(teacherEntryPath(studentId, id));
	}

	protected static Response teacherCourses(TestClient client, Object studentId) {
		return client.get(teacherPath(studentId) + "/courses");
	}

	/** A JSON object from name, value pairs. */
	protected static Map<String, Object> fields(Object... namesAndValues) {
		Map<String, Object> body = new LinkedHashMap<>();
		for (int i = 0; i < namesAndValues.length; i += 2) {
			body.put((String) namesAndValues[i], namesAndValues[i + 1]);
		}
		return body;
	}

	/** An entry stored directly with the given adder; the clock time is its creation time. */
	protected UUID insertEntryAddedBy(
			String addedBy,
			UUID studentId,
			UUID teacherId,
			UUID courseId,
			String text,
			String translation,
			String sourceLanguage,
			String translationLanguage) {
		return insertEntryAddedBy(addedBy, studentId, teacherId, courseId, null, null, text, translation, null,
				sourceLanguage, translationLanguage, Instant.now(clock));
	}

	protected UUID insertEntryAddedBy(
			String addedBy,
			UUID studentId,
			UUID teacherId,
			UUID courseId,
			UUID lessonId,
			UUID itemId,
			String text,
			String translation,
			String context,
			String sourceLanguage,
			String translationLanguage,
			Instant createdAt) {
		UUID id = insertEntry(studentId, teacherId, courseId, lessonId, itemId, text, translation, context,
				sourceLanguage, translationLanguage, createdAt);
		jdbc.sql("update vocabulary_entries set added_by = :addedBy where id = :id")
				.param("addedBy", addedBy)
				.param("id", id)
				.update();
		return id;
	}

	/** A teacher who is deactivated after logging in, so the session is old. */
	protected TestClient deactivatedTeacherClient(String email) {
		UUID id = createTeacher(email, TEACHER_PASSWORD);
		TestClient client = loggedInAs(email);
		setInactive(id);
		return client;
	}

	/** 404 NOT_FOUND with no errors property and no-store. */
	protected static void assertNotFound(Response response) {
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")))
				.header("Cache-Control", containsString("no-store"));
	}

	protected static void assertNotFoundWithout(Response response, String... values) {
		assertNotFound(response);
		assertAbsent(response, values);
	}

	/** The error body without `instance`, which is the request path and so differs by id. */
	protected static Map<String, Object> withoutInstance(Response response) {
		Map<String, Object> body = new HashMap<>(response.jsonPath().getMap("$"));
		body.remove("instance");
		return body;
	}
}
