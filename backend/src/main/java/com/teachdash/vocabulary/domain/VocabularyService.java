package com.teachdash.vocabulary.domain;

import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.domain.User;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.search.LikePattern;
import com.teachdash.common.search.PagedResponse;
import com.teachdash.common.validation.NotBlankIfPresent;
import com.teachdash.vocabulary.persistence.VocabularyRepository;
import com.teachdash.vocabulary.persistence.VocabularyRepository.CourseSource;
import com.teachdash.vocabulary.persistence.VocabularyRepository.StoredTexts;
import com.teachdash.vocabulary.persistence.VocabularyRepository.StudentLock;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import jakarta.validation.constraints.Size;

@Service
public class VocabularyService {

	public record NewEntry(
			UUID courseId,
			UUID lessonId,
			UUID itemId,
			String text,
			String translation,
			String context) {

		@Override
		public String toString() {
			return "NewEntry[courseId=" + courseId + ", lessonId=" + lessonId + ", itemId=" + itemId + "]";
		}
	}

	public record EntryChange(
			@NotBlankIfPresent @Size(max = 200) String text,
			@NotBlankIfPresent @Size(max = 500) String translation,
			@Size(max = 1000) String context) {

		@Override
		public String toString() {
			return "EntryChange[]";
		}
	}

	private final VocabularyRepository entries;
	private final UserRepository users;
	private final AnswerRepository access;
	private final Clock clock;
	private final Validator validator;
	private final int maxPerStudent;

	VocabularyService(
			VocabularyRepository entries,
			UserRepository users,
			AnswerRepository access,
			Clock clock,
			Validator validator,
			@Value("${teachdash.vocabulary.max-per-student}") int maxPerStudent) {
		this.entries = entries;
		this.users = users;
		this.access = access;
		this.clock = clock;
		this.validator = validator;
		this.maxPerStudent = maxPerStudent;
	}

	@Transactional
	public VocabularyEntry create(UUID studentId, NewEntry request) {
		if (request.itemId() != null && request.lessonId() == null) {
			throw ApiException.required("lessonId");
		}
		UUID courseId = request.courseId();
		CourseSource course = entries.findAssignedCourse(studentId, courseId).orElseThrow(ApiException::notFound);
		if (!entries.lockTeacherShared(course.teacherId())) {
			throw ApiException.notFound();
		}
		User student = users.findActiveByIdForUpdate(studentId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!access.lockAssignment(studentId, courseId)) {
			throw ApiException.notFound();
		}
		if (request.lessonId() != null && !access.lockOpenLesson(studentId, courseId, request.lessonId())) {
			throw ApiException.notFound();
		}
		if (request.itemId() != null && !entries.itemInLesson(request.itemId(), request.lessonId())) {
			throw ApiException.notFound();
		}
		return insertChecked(studentId, course, courseId, request, student.getNativeLanguage(), "STUDENT", null);
	}

	/**
	 * The teacher adds an entry for an own student in an own assigned course. Lock order: the teacher's
	 * row, then the student's; the student link, the {@code active} flag and the assignment are checked
	 * again under the locks, so a racing removal or unassignment leaves no entry.
	 */
	@Transactional
	public VocabularyEntry createByTeacher(UUID teacherId, UUID studentId, NewEntry request) {
		UUID courseId = request.courseId();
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
		NewEntry teacherEntry = new NewEntry(courseId, null, null, request.text(), request.translation(),
				request.context());
		return insertChecked(studentId, course, courseId, teacherEntry, student.nativeLanguage(), "TEACHER",
				teacherId);
	}

	private VocabularyEntry insertChecked(
			UUID studentId,
			CourseSource course,
			UUID courseId,
			NewEntry request,
			String translationLanguage,
			String addedBy,
			UUID viewTeacherId) {
		String sourceLanguage = course.targetLanguage();
		if (sourceLanguage == null || sourceLanguage.equals(translationLanguage)) {
			throw new ApiException(HttpStatus.CONFLICT, "TRANSLATION_NOT_APPLICABLE");
		}
		if (entries.count(studentId) >= maxPerStudent) {
			throw new ApiException(HttpStatus.CONFLICT, "VOCABULARY_LIMIT_REACHED");
		}
		UUID id = UUID.randomUUID();
		try {
			entries.insert(id, studentId, course.teacherId(), courseId, request.lessonId(), request.itemId(),
					request.text(), request.translation(), blankToNull(request.context()), sourceLanguage,
					translationLanguage, addedBy, now());
		}
		catch (DuplicateKeyException e) {
			throw duplicate();
		}
		catch (DataIntegrityViolationException e) {
			if (!isForeignKeyViolation(e)) {
				throw e;
			}
			throw ApiException.notFound();
		}
		return entries.findView(id, studentId, viewTeacherId).orElseThrow(ApiException::notFound);
	}

	/** A parent row deleted between the checks and the insert; the cause is dropped so no entry text leaks. */
	private static boolean isForeignKeyViolation(Throwable error) {
		for (Throwable cause = error; cause != null; cause = cause.getCause()) {
			if (cause instanceof SQLException sql && "23503".equals(sql.getSQLState())) {
				return true;
			}
		}
		return false;
	}

	/** The entry is found first (404), then the change is validated (400), as the spec orders them. */
	@Transactional
	public VocabularyEntry edit(UUID studentId, UUID id, EntryChange change) {
		return edit(studentId, null, id, () -> change);
	}

	/** As {@link #edit(UUID, UUID, EntryChange)} for an entry of the teacher; any other entry is 404. */
	@Transactional
	public VocabularyEntry editByTeacher(UUID teacherId, UUID studentId, UUID id, Supplier<EntryChange> change) {
		return edit(studentId, teacherId, id, change);
	}

	private VocabularyEntry edit(UUID studentId, UUID teacherId, UUID id, Supplier<EntryChange> changeSource) {
		StoredTexts stored = entries.findForUpdate(id, studentId, teacherId).orElseThrow(ApiException::notFound);
		EntryChange change = changeSource.get();
		validate(change);
		String text = change.text() == null ? stored.text() : change.text();
		String translation = change.translation() == null ? stored.translation() : change.translation();
		String context = change.context() == null ? stored.context() : blankToNull(change.context());
		if (!text.equals(stored.text()) || !translation.equals(stored.translation())
				|| !Objects.equals(context, stored.context())) {
			try {
				entries.update(id, text, translation, context, now());
			}
			catch (DuplicateKeyException e) {
				throw duplicate();
			}
		}
		return entries.findView(id, studentId, teacherId).orElseThrow(ApiException::notFound);
	}

	@Transactional
	public void delete(UUID studentId, UUID id) {
		if (entries.delete(id, studentId, null) == 0) {
			throw ApiException.notFound();
		}
	}

	@Transactional
	public void deleteByTeacher(UUID teacherId, UUID studentId, UUID id) {
		if (entries.delete(id, studentId, teacherId) == 0) {
			throw ApiException.notFound();
		}
	}

	@Transactional(readOnly = true)
	public PagedResponse<VocabularyEntry> list(
			UUID studentId,
			String q,
			UUID courseId,
			UUID lessonId,
			int page,
			int size) {
		return list(studentId, null, q, courseId, lessonId, page, size);
	}

	/** The entries of the student that carry the teacher's {@code teacher_id}. */
	@Transactional(readOnly = true)
	public PagedResponse<VocabularyEntry> listForTeacher(
			UUID teacherId,
			UUID studentId,
			String q,
			UUID courseId,
			UUID lessonId,
			int page,
			int size) {
		return list(studentId, teacherId, q, courseId, lessonId, page, size);
	}

	private PagedResponse<VocabularyEntry> list(
			UUID studentId,
			UUID teacherId,
			String q,
			UUID courseId,
			UUID lessonId,
			int page,
			int size) {
		String pattern = LikePattern.forSearch(q);
		return new PagedResponse<>(
				entries.findPage(studentId, teacherId, pattern, courseId, lessonId, size, (long) page * size),
				entries.countFiltered(studentId, teacherId, pattern, courseId, lessonId));
	}

	/** The teacher's courses assigned to the student where the pair (course target, native language) is usable. */
	@Transactional(readOnly = true)
	public List<TeacherCourse> coursesForTeacher(UUID teacherId, UUID studentId, String nativeLanguage) {
		return entries.findCoursesForEntries(teacherId, studentId, nativeLanguage);
	}

	private void validate(EntryChange change) {
		Set<ConstraintViolation<EntryChange>> violations = validator.validate(change);
		if (!violations.isEmpty()) {
			throw ApiException.validation(violations);
		}
	}

	private Instant now() {
		return clock.instant().truncatedTo(ChronoUnit.MILLIS);
	}

	private static String blankToNull(String text) {
		return text == null || text.isBlank() ? null : text;
	}

	private static ApiException duplicate() {
		return new ApiException(HttpStatus.CONFLICT, "DUPLICATE_ENTRY");
	}
}
