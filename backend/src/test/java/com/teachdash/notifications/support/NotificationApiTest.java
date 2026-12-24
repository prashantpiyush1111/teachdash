package com.teachdash.notifications.support;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.restassured.response.Response;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import com.teachdash.lessonaccess.support.LessonAccessApiTest;
import com.teachdash.support.TestClient;

/**
 * Base of the notification tests. The lesson-access base gives the courses, the open calls and the access rows;
 * notification rows are written and read by direct SQL.
 */
public abstract class NotificationApiTest extends LessonAccessApiTest {

	protected static final String PASSWORD = "teacher-pass-1";

	protected static final String LESSON_OPENED = "LESSON_OPENED";

	protected static final String LESSONS_OPENED = "LESSONS_OPENED";

	protected static final JsonMapper JSON = JsonMapper.builder().build();

	/** A notifications row as stored; the params are compared as a JSON value. */
	public record NotificationRow(
			UUID id,
			UUID recipientId,
			String type,
			JsonNode params,
			UUID teacherId,
			UUID studentId,
			Instant createdAt,
			Instant readAt) {

		/** Everything but the generated id. */
		public Stored stored() {
			return new Stored(recipientId, type, params, teacherId, studentId, createdAt, readAt);
		}
	}

	public record Stored(
			UUID recipientId,
			String type,
			JsonNode params,
			UUID teacherId,
			UUID studentId,
			Instant createdAt,
			Instant readAt) {
	}

	/** Every stored notification, oldest first. */
	protected List<NotificationRow> readNotifications() {
		return jdbc.sql("""
				select id, recipient_id, type, params::text as params, teacher_id, student_id, created_at, read_at
				from notifications order by created_at, id
				""")
				.query((rs, i) -> new NotificationRow(
						rs.getObject("id", UUID.class),
						rs.getObject("recipient_id", UUID.class),
						rs.getString("type"),
						JSON.readTree(rs.getString("params")),
						rs.getObject("teacher_id", UUID.class),
						rs.getObject("student_id", UUID.class),
						rs.getTimestamp("created_at").toInstant(),
						rs.getTimestamp("read_at") == null ? null : rs.getTimestamp("read_at").toInstant()))
				.list();
	}

	protected List<NotificationRow> readNotificationsOf(UUID recipientId) {
		return readNotifications().stream().filter(row -> row.recipientId().equals(recipientId)).toList();
	}

	protected long countNotifications() {
		return countRows("notifications");
	}

	/** Inserts a row directly; both pair ids are null for a notification without a pair. */
	protected UUID insertNotification(
			UUID id,
			UUID recipientId,
			String type,
			JsonNode params,
			UUID teacherId,
			UUID studentId,
			Instant createdAt,
			Instant readAt) {
		jdbc.sql("""
				insert into notifications
				    (id, recipient_id, type, params, teacher_id, student_id, created_at, read_at)
				values (:id, :recipient, :type, cast(:params as jsonb), :teacher, :student, :created, :read)
				""")
				.param("id", id)
				.param("recipient", recipientId)
				.param("type", type)
				.param("params", params.toString())
				.param("teacher", teacherId)
				.param("student", studentId)
				.param("created", Timestamp.from(createdAt))
				.param("read", readAt == null ? null : Timestamp.from(readAt))
				.update();
		return id;
	}

	/** A JSON object from name, value pairs; an int stays a JSON number and a UUID becomes a string. */
	protected static JsonNode json(Object... namesAndValues) {
		Map<String, Object> object = new LinkedHashMap<>();
		for (int i = 0; i < namesAndValues.length; i += 2) {
			Object value = namesAndValues[i + 1];
			object.put((String) namesAndValues[i], value instanceof UUID ? value.toString() : value);
		}
		return JSON.valueToTree(object);
	}

	protected static JsonNode lessonOpenedParams(UUID lessonId, UUID courseId, String lessonTitle,
			String teacherName) {
		return json("lessonId", lessonId, "courseId", courseId, "lessonTitle", lessonTitle, "teacherName",
				teacherName);
	}

	protected static JsonNode lessonsOpenedParams(UUID courseId, String courseTitle, int count, String teacherName) {
		return json("courseId", courseId, "courseTitle", courseTitle, "count", count, "teacherName", teacherName);
	}

	protected static Response listNotifications(TestClient client) {
		return client.get("/api/notifications");
	}

	protected static Response unreadCount(TestClient client) {
		return client.get("/api/notifications/unread-count");
	}

	protected static Response markRead(TestClient client, Object id) {
		return client.post("/api/notifications/" + id + "/read");
	}

	protected static Response readAll(TestClient client) {
		return client.post("/api/notifications/read-all");
	}

	protected static Response removeStudent(TestClient teacher, UUID studentId) {
		return teacher.delete("/api/teacher/students/" + studentId);
	}

	protected static Response deactivateTeacher(TestClient admin, UUID teacherId) {
		return admin.post("/api/admin/teachers/" + teacherId + "/deactivate");
	}
}
