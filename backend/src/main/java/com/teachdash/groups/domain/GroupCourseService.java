package com.teachdash.groups.domain;

import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.courseassignment.domain.CourseAssignmentService;
import com.teachdash.courses.persistence.CourseRepository;
import com.teachdash.groups.persistence.GroupCourseRepository;
import com.teachdash.groups.persistence.GroupRepository;

/**
 * The courses of a group. Every write first locks the teacher's user row, before it reads the group or its members,
 * so student removal, course deletion and teacher deactivation cannot change them under it.
 */
@Service
public class GroupCourseService {

	private final UserRepository users;

	private final CourseRepository courses;

	private final GroupRepository groups;

	private final GroupCourseRepository groupCourses;

	private final CourseAssignmentService assignments;

	private final Clock clock;

	GroupCourseService(
			UserRepository users,
			CourseRepository courses,
			GroupRepository groups,
			GroupCourseRepository groupCourses,
			CourseAssignmentService assignments,
			Clock clock) {
		this.users = users;
		this.courses = courses;
		this.groups = groups;
		this.groupCourses = groupCourses;
		this.assignments = assignments;
		this.clock = clock;
	}

	@Transactional
	public void assign(UUID teacherId, UUID groupId, UUID courseId) {
		lockTeacher(teacherId);
		requireGroup(teacherId, groupId);
		// A group without members calls no service that would check the course.
		courses.findByIdAndTeacher(courseId, teacherId).orElseThrow(ApiException::notFound);
		for (UUID studentId : groups.findMemberIds(groupId, teacherId)) {
			assignments.assign(teacherId, courseId, studentId);
		}
		// After the members' rows, so the foreign key's share lock on the course is never upgraded.
		groupCourses.insertIfAbsent(groupId, courseId, teacherId, clock.instant().truncatedTo(ChronoUnit.MILLIS));
	}

	/** Removes the record only: the members keep what they have. */
	@Transactional
	public void remove(UUID teacherId, UUID groupId, UUID courseId) {
		lockTeacher(teacherId);
		if (groupCourses.delete(groupId, courseId, teacherId) == 0) {
			throw ApiException.notFound();
		}
	}

	@Transactional(readOnly = true)
	public List<GroupCourse> list(UUID teacherId, UUID groupId) {
		requireGroup(teacherId, groupId);
		return groupCourses.findByGroup(groupId, teacherId);
	}

	private void requireGroup(UUID teacherId, UUID groupId) {
		groups.findByIdAndTeacher(groupId, teacherId).orElseThrow(ApiException::notFound);
	}

	/** Gives 401 if the teacher was deactivated after the session filter. */
	private void lockTeacher(UUID teacherId) {
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
	}
}
