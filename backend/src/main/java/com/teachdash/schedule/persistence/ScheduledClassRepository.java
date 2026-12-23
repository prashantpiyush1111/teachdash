package com.teachdash.schedule.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.schedule.domain.ClassStatus;
import com.teachdash.schedule.domain.ScheduledClass;
import com.teachdash.schedule.domain.StudentClassStatus;
import com.teachdash.schedule.domain.StudentScheduledClass;
import com.teachdash.schedule.domain.TimeRange;

/**
 * Instants go to and from the database as {@link OffsetDateTime}: {@code java.sql.Timestamp} uses the
 * Julian calendar before 1582.
 */
@Repository
public class ScheduledClassRepository {

	private final JdbcClient jdbc;

	ScheduledClassRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Inserts a new class, which has no status and no original start. */
	public void insert(UUID teacherId, ScheduledClass created) {
		jdbc.sql("""
				insert into classes (id, teacher_id, student_id, starts_at, duration_minutes, meeting_url,
					whiteboard_url, comment)
				values (:id, :teacherId, :studentId, :startsAt, :durationMinutes, :meetingUrl,
					:whiteboardUrl, :comment)
				""")
				.param("id", created.id())
				.param("teacherId", teacherId)
				.param("studentId", created.studentId())
				.param("startsAt", utc(created.startsAt()))
				.param("durationMinutes", created.durationMinutes())
				.param("meetingUrl", created.meetingUrl())
				.param("whiteboardUrl", created.whiteboardUrl())
				.param("comment", created.comment())
				.update();
	}

	public List<ScheduledClass> findOfTeacher(UUID teacherId, TimeRange range) {
		return jdbc.sql("""
				select c.id, c.student_id, u.name as student_name, c.starts_at, c.duration_minutes, c.meeting_url,
					c.whiteboard_url, c.comment, c.status, c.rescheduled, c.original_starts_at
				from classes c
				join users u on u.id = c.student_id
				where c.teacher_id = :teacherId and c.starts_at >= :from and c.starts_at < :to
				order by c.starts_at, c.id
				""")
				.param("teacherId", teacherId)
				.param("from", utc(range.from()))
				.param("to", utc(range.to()))
				.query((rs, rowNum) -> new ScheduledClass(
						rs.getObject("id", UUID.class),
						rs.getObject("student_id", UUID.class),
						rs.getString("student_name"),
						instant(rs, "starts_at"),
						rs.getInt("duration_minutes"),
						rs.getString("meeting_url"),
						rs.getString("whiteboard_url"),
						rs.getString("comment"),
						status(rs),
						rs.getBoolean("rescheduled"),
						instant(rs, "original_starts_at")))
				.list();
	}

	/** The classes with the caller's current teacher only; a student without one has none. */
	public List<StudentScheduledClass> findOfStudent(UUID studentId, TimeRange range) {
		return jdbc.sql("""
				select c.id, u.name as teacher_name, c.starts_at, c.duration_minutes, c.meeting_url,
					c.whiteboard_url, c.status, c.rescheduled
				from teacher_students ts
				join classes c on c.teacher_id = ts.teacher_id and c.student_id = ts.student_id
				join users u on u.id = ts.teacher_id
				where ts.student_id = :studentId and c.starts_at >= :from and c.starts_at < :to
				order by c.starts_at, c.id
				""")
				.param("studentId", studentId)
				.param("from", utc(range.from()))
				.param("to", utc(range.to()))
				.query((rs, rowNum) -> new StudentScheduledClass(
						rs.getObject("id", UUID.class),
						rs.getString("teacher_name"),
						instant(rs, "starts_at"),
						rs.getInt("duration_minutes"),
						rs.getString("meeting_url"),
						rs.getString("whiteboard_url"),
						StudentClassStatus.of(status(rs)),
						rs.getBoolean("rescheduled")))
				.list();
	}

	private static OffsetDateTime utc(Instant instant) {
		return instant.atOffset(ZoneOffset.UTC);
	}

	private static Instant instant(ResultSet rs, String column) throws SQLException {
		OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
		return value == null ? null : value.toInstant();
	}

	private static ClassStatus status(ResultSet rs) throws SQLException {
		String value = rs.getString("status");
		return value == null ? null : ClassStatus.valueOf(value);
	}
}
