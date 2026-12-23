package com.teachdash.translation.support;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import io.restassured.response.Response;

import tools.jackson.databind.json.JsonMapper;

import com.teachdash.studentcontent.support.StudentContentApiTest;
import com.teachdash.support.FakeLlmClient;
import com.teachdash.support.TestClient;

/**
 * Base of the translation tests: the scripted provider, items with their courses and lessons created directly, and
 * the two translate requests.
 */
@Import(FakeLlmClient.class)
public abstract class TranslationApiTest extends StudentContentApiTest {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	@Autowired
	protected FakeLlmClient llm;

	@BeforeEach
	void resetProvider() {
		llm.reset();
	}

	/** An item with everything above it. */
	public record Item(
			UUID teacherId,
			UUID courseId,
			UUID lessonId,
			UUID partId,
			UUID itemId) {

		public String studentPath() {
			return TranslationApiTest.studentPath(courseId, lessonId, itemId);
		}

		public String teacherPath() {
			return TranslationApiTest.teacherPath(courseId, lessonId, partId, itemId);
		}
	}

	protected static String studentPath(Object courseId, Object lessonId, Object itemId) {
		return "/api/student/courses/" + courseId + "/lessons/" + lessonId + "/items/" + itemId + "/translate";
	}

	protected static String teacherPath(Object courseId, Object lessonId, Object partId, Object itemId) {
		return "/api/teacher/courses/" + courseId + "/lessons/" + lessonId + "/parts/" + partId + "/items/" + itemId
				+ "/translate";
	}

	/** The request body; a null value is sent as JSON null. */
	protected static Map<String, Object> body(String selection, String context) {
		Map<String, Object> body = new HashMap<>();
		body.put("selection", selection);
		body.put("context", context);
		return body;
	}

	protected static Response translate(TestClient client, String path, String selection, String context) {
		return client.post(path, body(selection, context));
	}

	protected static String theory(String text) {
		return JSON.writeValueAsString(Map.of("text", text));
	}

	/** A teacher with the given native language who can sign in with {@code loggedInAs(email)}. */
	protected UUID teacher(String email, String nativeLanguage) {
		return createTeacher(email, TEACHER_PASSWORD, nativeLanguage);
	}

	/** A student of the teacher with the given name and native language. */
	protected UUID student(UUID teacherId, String name, String email, String nativeLanguage) {
		UUID id = createUser("STUDENT", name, email, "student-pass-1", true, nativeLanguage);
		assignStudent(teacherId, id);
		return id;
	}

	/** A new lesson at the end of the course, with one part holding the one item; open to nobody. */
	protected Item item(UUID teacherId, UUID courseId, String type, String title, String payload) {
		int position = (int) countLessons(courseId) + 1;
		UUID lessonId = createLesson(teacherId, courseId, "Lesson " + position, position);
		UUID partId = createPart(teacherId, lessonId, "Part", 1);
		UUID itemId = createItem(teacherId, partId, type, payload, 1, title);
		return new Item(teacherId, courseId, lessonId, partId, itemId);
	}

	/** Another item at the end of the same part. */
	protected Item sibling(Item first, String type, String title, String payload) {
		int position = (int) countItems(first.partId()) + 1;
		UUID itemId = createItem(first.teacherId(), first.partId(), type, payload, position, title);
		return new Item(first.teacherId(), first.courseId(), first.lessonId(), first.partId(), itemId);
	}

	/** Assigns the course to the student, if it is not yet, and opens the item's lesson. */
	protected void open(Item item, UUID studentId) {
		boolean assigned = readAssignments().stream()
				.anyMatch(row -> row.courseId().equals(item.courseId()) && row.studentId().equals(studentId));
		if (!assigned) {
			assignCourse(item.courseId(), studentId);
		}
		createAccess(item.courseId(), studentId, item.lessonId());
	}
}
