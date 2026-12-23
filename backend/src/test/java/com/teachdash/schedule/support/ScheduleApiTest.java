package com.teachdash.schedule.support;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.json.JsonMapper;

/** Classes are inserted by SQL and read back as UTC text, so no legacy calendar touches an instant. */
public abstract class ScheduleApiTest extends ApiTest {

	protected static final String PASSWORD = "class-pass-1";

	protected static final String TEACHER_CLASSES = "/api/teacher/classes";

	protected static final String STUDENT_CLASSES = "/api/student/classes";

	protected static final Set<String> TEACHER_KEYS = Set.of("id", "studentId", "studentName", "startsAt",
			"durationMinutes", "meetingUrl", "whiteboardUrl", "comment", "status", "rescheduled", "originalStartsAt",
			"seriesId");

	protected static final Set<String> STUDENT_KEYS = Set.of("id", "teacherName", "startsAt", "durationMinutes",
			"meetingUrl", "whiteboardUrl", "status", "rescheduled");

	private static final JsonMapper JSON = JsonMapper.builder().build();

	/** A stored class; the two instants are UTC text with six fraction digits. */
	public record ClassRow(
			UUID id,
			UUID teacherId,
			UUID studentId,
			String startsAt,
			int durationMinutes,
			String meetingUrl,
			String whiteboardUrl,
			String comment,
			String status,
			boolean rescheduled,
			String originalStartsAt) {
	}

	protected UUID teacher(String name, String email) {
		return createUser("TEACHER", name, email, PASSWORD, true);
	}

	/** A student without a password, so a teacher can add them again after a removal. */
	protected UUID student(UUID teacherId, String name, String email) {
		UUID id = createUser("STUDENT", name, email, null, true);
		assignStudent(teacherId, id);
		return id;
	}

	protected UUID insertClass(UUID teacherId, UUID studentId, String startsAt) {
		return insertClass(new ClassRow(UUID.randomUUID(), teacherId, studentId, startsAt, 60, null, null, null, null,
				false, null));
	}

	protected UUID insertClass(ClassRow row) {
		jdbc.sql("""
				insert into classes (id, teacher_id, student_id, starts_at, duration_minutes, meeting_url,
				                     whiteboard_url, comment, status, rescheduled, original_starts_at)
				values (:id, :teacher, :student, cast(:starts as timestamptz), :duration, :meeting,
				        :whiteboard, :comment, :status, :rescheduled, cast(:original as timestamptz))
				""")
				.param("id", row.id())
				.param("teacher", row.teacherId())
				.param("student", row.studentId())
				.param("starts", row.startsAt())
				.param("duration", row.durationMinutes())
				.param("meeting", row.meetingUrl())
				.param("whiteboard", row.whiteboardUrl())
				.param("comment", row.comment())
				.param("status", row.status())
				.param("rescheduled", row.rescheduled())
				.param("original", row.originalStartsAt())
				.update();
		return row.id();
	}

	protected List<ClassRow> readClasses() {
		return jdbc.sql("""
				select id, teacher_id, student_id,
				       to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') as starts,
				       duration_minutes, meeting_url, whiteboard_url, comment, status, rescheduled,
				       to_char(original_starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') as original
				from classes order by starts_at, id
				""")
				.query((rs, i) -> new ClassRow(
						rs.getObject("id", UUID.class),
						rs.getObject("teacher_id", UUID.class),
						rs.getObject("student_id", UUID.class),
						rs.getString("starts"),
						rs.getInt("duration_minutes"),
						rs.getString("meeting_url"),
						rs.getString("whiteboard_url"),
						rs.getString("comment"),
						rs.getString("status"),
						rs.getBoolean("rescheduled"),
						rs.getString("original")))
				.list();
	}

	protected ClassRow readClass(String id) {
		return readClasses().stream()
				.filter(row -> row.id().toString().equals(id))
				.findFirst()
				.orElseThrow();
	}

	protected long countClassesOfStudent(UUID studentId) {
		return readClasses().stream().filter(row -> row.studentId().equals(studentId)).count();
	}

	protected long countClassesOfTeacher(UUID teacherId) {
		return readClasses().stream().filter(row -> row.teacherId().equals(teacherId)).count();
	}

	/** A valid create body that a test may change. */
	protected static Map<String, Object> body(Object studentId) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("studentId", studentId.toString());
		body.put("startsAt", "2026-03-01T10:00:00Z");
		body.put("durationMinutes", 60);
		return body;
	}

	/** A copy of the body with one property set; a null value is sent as JSON null. */
	protected static Map<String, Object> with(Map<String, Object> body, String name, Object value) {
		Map<String, Object> copy = new LinkedHashMap<>(body);
		copy.put(name, value);
		return copy;
	}

	protected static Map<String, Object> without(Map<String, Object> body, String name) {
		Map<String, Object> copy = new LinkedHashMap<>(body);
		copy.remove(name);
		return copy;
	}

	protected static String json(Map<String, Object> body) {
		return JSON.writeValueAsString(body);
	}

	protected static Response create(TestClient client, Map<String, Object> body) {
		return client.post(TEACHER_CLASSES, json(body));
	}

	protected static Response list(TestClient client, String path, String from, String to) {
		return client.getWithQuery(path, "from", from, "to", to);
	}

	protected static Map<String, String> error(String field, String code) {
		return Map.of("field", field, "code", code);
	}

	@SafeVarargs
	protected static void assertValidationFailed(Response response, Map<String, String>... errors) {
		response.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"));
		assertEquals(Arrays.asList(errors), response.jsonPath().getList("errors"), response.asString());
	}

	/** 200 and no-store; returns the items. */
	protected static List<Map<String, Object>> items(Response response) {
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		return response.jsonPath().getList("$");
	}

	protected static List<Object> values(List<Map<String, Object>> items, String name) {
		return items.stream().map(item -> item.get(name)).toList();
	}
}
