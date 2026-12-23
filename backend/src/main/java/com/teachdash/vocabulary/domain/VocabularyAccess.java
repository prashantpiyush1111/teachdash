package com.teachdash.vocabulary.domain;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.teachdash.accounts.domain.User;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.common.ApiException;
import com.teachdash.vocabulary.persistence.VocabularyRepository;
import com.teachdash.vocabulary.persistence.VocabularyRepository.CourseSource;
import com.teachdash.vocabulary.persistence.VocabularyRepository.StudentLock;

/**
 * The access checks and locks before an entry is added to a course, up to the lock of the assignment. The
 * caller's transaction holds the locks: teacher row for share, then the student row for update.
 */
@Component
class VocabularyAccess {

	record Granted(
			CourseSource course,
			String nativeLanguage) {
	}

	private final VocabularyRepository entries;
	private final UserRepository users;
	private final AnswerRepository access;

	VocabularyAccess(VocabularyRepository entries, UserRepository users, AnswerRepository access) {
		this.entries = entries;
		this.users = users;
		this.access = access;
	}

	Granted student(UUID studentId, UUID courseId) {
		CourseSource course = entries.findAssignedCourse(studentId, courseId).orElseThrow(ApiException::notFound);
		if (!entries.lockTeacherShared(course.teacherId())) {
			throw ApiException.notFound();
		}
		User student = users.findActiveByIdForUpdate(studentId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!access.lockAssignment(studentId, courseId)) {
			throw ApiException.notFound();
		}
		return new Granted(course, student.getNativeLanguage());
	}

	/**
	 * The student link, the {@code active} flag and the assignment are checked again under the locks, so a
	 * racing removal or unassignment leaves no entry.
	 */
	Granted teacher(UUID teacherId, UUID studentId, UUID courseId) {
		CourseSource course = entries.findOwnAssignedCourse(teacherId, studentId, courseId)
				.orElseThrow(ApiException::notFound);
		if (!entries.lockActiveTeacherShared(teacherId)) {
			throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED");
		}
		StudentLock student = entries.lockStudent(studentId).orElseThrow(ApiException::notFound);
		if (!student.active() || !entries.teacherHasStudent(teacherId, studentId)
				|| !access.lockAssignment(studentId, courseId)) {
			throw ApiException.notFound();
		}
		return new Granted(course, student.nativeLanguage());
	}
}
