package com.teachdash.schedule.domain;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.validation.CanonicalUuidValidator;
import com.teachdash.enrolment.domain.UserSummary;
import com.teachdash.enrolment.persistence.TeacherStudentRepository;
import com.teachdash.schedule.persistence.ScheduledClassRepository;

@Service
public class ScheduleService {

	private final UserRepository users;

	private final TeacherStudentRepository students;

	private final ScheduledClassRepository classes;

	ScheduleService(UserRepository users, TeacherStudentRepository students, ScheduledClassRepository classes) {
		this.users = users;
		this.students = students;
		this.classes = classes;
	}

	@Transactional
	public ScheduledClass create(UUID teacherId, NewClass request) {
		// The teacher row lock makes a removal or deactivation wait, so the student stays until the insert.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		UserSummary student = CanonicalUuidValidator.parse(request.studentId())
				.flatMap(studentId -> students.findStudent(teacherId, studentId))
				.orElseThrow(ApiException::notFound);
		ScheduledClass created = new ScheduledClass(
				UUID.randomUUID(),
				student.id(),
				student.name(),
				request.startsAt(),
				request.durationMinutes(),
				request.meetingUrl(),
				request.whiteboardUrl(),
				request.comment(),
				null,
				false,
				null);
		classes.insert(teacherId, created);
		return created;
	}

	@Transactional(readOnly = true)
	public List<ScheduledClass> listOfTeacher(UUID teacherId, TimeRange range) {
		return classes.findOfTeacher(teacherId, range);
	}

	@Transactional(readOnly = true)
	public List<StudentScheduledClass> listOfStudent(UUID studentId, TimeRange range) {
		return classes.findOfStudent(studentId, range);
	}
}
