package com.teachdash.vocabulary.domain;

import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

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
		String sourceLanguage = course.targetLanguage();
		String translationLanguage = student.getNativeLanguage();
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
					translationLanguage, now());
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
		return entries.findView(id, studentId).orElseThrow(ApiException::notFound);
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
		StoredTexts stored = entries.findForUpdate(id, studentId).orElseThrow(ApiException::notFound);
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
		return entries.findView(id, studentId).orElseThrow(ApiException::notFound);
	}

	@Transactional
	public void delete(UUID studentId, UUID id) {
		if (entries.delete(id, studentId) == 0) {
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
		String pattern = LikePattern.forSearch(q);
		return new PagedResponse<>(
				entries.findPage(studentId, pattern, courseId, lessonId, size, (long) page * size),
				entries.countFiltered(studentId, pattern, courseId, lessonId));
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
