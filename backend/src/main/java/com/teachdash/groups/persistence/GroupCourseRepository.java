package com.teachdash.groups.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.groups.domain.GroupCourse;

@Repository
public class GroupCourseRepository {

	private final JdbcClient jdbc;

	GroupCourseRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public void insertIfAbsent(UUID groupId, UUID courseId, UUID teacherId, Instant assignedAt) {
		jdbc.sql("""
				insert into group_courses (group_id, course_id, teacher_id, assigned_at)
				values (:groupId, :courseId, :teacherId, :assignedAt)
				on conflict (group_id, course_id) do nothing
				""")
				.param("groupId", groupId)
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.param("assignedAt", Timestamp.from(assignedAt))
				.update();
	}

	public int delete(UUID groupId, UUID courseId, UUID teacherId) {
		return jdbc.sql("""
				delete from group_courses
				where group_id = :groupId and course_id = :courseId and teacher_id = :teacherId
				""")
				.param("groupId", groupId)
				.param("courseId", courseId)
				.param("teacherId", teacherId)
				.update();
	}

	public List<GroupCourse> findByGroup(UUID groupId, UUID teacherId) {
		return jdbc.sql("""
				select c.id, c.title, gc.assigned_at
				from group_courses gc
				join courses c on c.id = gc.course_id and c.teacher_id = gc.teacher_id
				where gc.group_id = :groupId and gc.teacher_id = :teacherId
				order by c.title collate "und-x-icu", c.id
				""")
				.param("groupId", groupId)
				.param("teacherId", teacherId)
				.query((rs, rowNum) -> new GroupCourse(
						rs.getObject("id", UUID.class),
						rs.getString("title"),
						rs.getTimestamp("assigned_at").toInstant()))
				.list();
	}
}
