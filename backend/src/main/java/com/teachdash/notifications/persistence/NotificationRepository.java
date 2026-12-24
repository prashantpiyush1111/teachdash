package com.teachdash.notifications.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import tools.jackson.databind.json.JsonMapper;

@Repository
public class NotificationRepository {

	private final JdbcClient jdbc;

	private final JsonMapper mapper;

	NotificationRepository(JdbcClient jdbc, JsonMapper mapper) {
		this.jdbc = jdbc;
		this.mapper = mapper;
	}

	/** Stores one unread notification; both pair ids are null for one without a pair. */
	public void insert(UUID id, UUID recipientId, String type, Map<String, Object> params, UUID teacherId,
			UUID studentId, Instant createdAt) {
		jdbc.sql("""
				insert into notifications (id, recipient_id, type, params, teacher_id, student_id, created_at)
				values (:id, :recipientId, :type, cast(:params as jsonb), :teacherId, :studentId, :createdAt)
				""")
				.param("id", id)
				.param("recipientId", recipientId)
				.param("type", type)
				.param("params", mapper.writeValueAsString(params))
				.param("teacherId", teacherId)
				.param("studentId", studentId)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
	}
}
