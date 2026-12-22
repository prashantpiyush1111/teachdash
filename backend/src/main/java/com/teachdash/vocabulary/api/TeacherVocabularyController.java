package com.teachdash.vocabulary.api;

import java.security.Principal;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.common.search.PagedResponse;
import com.teachdash.common.validation.CanonicalUuidValidator;
import com.teachdash.enrolment.domain.EnrolmentQueryService;
import com.teachdash.enrolment.domain.UserSummary;
import com.teachdash.vocabulary.api.dto.TeacherCreateVocabularyRequest;
import com.teachdash.vocabulary.api.dto.TeacherVocabularyCoursesResponse;
import com.teachdash.vocabulary.api.dto.UpdateVocabularyRequest;
import com.teachdash.vocabulary.api.dto.VocabularyEntryResponse;
import com.teachdash.vocabulary.domain.VocabularyEntry;
import com.teachdash.vocabulary.domain.VocabularyService;
import com.teachdash.vocabulary.domain.VocabularyService.EntryChange;
import com.teachdash.vocabulary.domain.VocabularyService.NewEntry;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

/**
 * The student is resolved first and the body is checked by hand after it, so another teacher's student id never
 * gets a field error.
 */
@RestController
class TeacherVocabularyController {

	private static final String BASE = "/api/teacher/students/{studentId}/vocabulary";

	private final VocabularyService vocabulary;
	private final EnrolmentQueryService students;
	private final Validator validator;

	TeacherVocabularyController(VocabularyService vocabulary, EnrolmentQueryService students, Validator validator) {
		this.vocabulary = vocabulary;
		this.students = students;
		this.validator = validator;
	}

	@GetMapping(BASE)
	ResponseEntity<PagedResponse<VocabularyEntryResponse>> list(
			@PathVariable UUID studentId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size,
			@RequestParam(required = false) String q,
			@RequestParam(required = false) String courseId,
			@RequestParam(required = false) String lessonId,
			Principal principal) {
		UUID teacherId = teacherId(principal);
		students.studentOfTeacher(teacherId, studentId);
		List<FieldErrorDetail> errors = new ArrayList<>();
		if (page < 0) {
			errors.add(new FieldErrorDetail("page", FieldErrorCodes.INVALID_FORMAT));
		}
		if (size < 1 || size > 100) {
			errors.add(new FieldErrorDetail("size", FieldErrorCodes.INVALID_FORMAT));
		}
		if (q != null && q.length() > 200) {
			errors.add(new FieldErrorDetail("q", FieldErrorCodes.TOO_LONG));
		}
		UUID course = optionalUuid("courseId", courseId, errors);
		UUID lesson = optionalUuid("lessonId", lessonId, errors);
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
		PagedResponse<VocabularyEntry> result = vocabulary.listForTeacher(teacherId, studentId, q, course, lesson,
				page, size);
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(new PagedResponse<>(
						result.items().stream().map(VocabularyEntryResponse::from).toList(),
						result.total()));
	}

	@GetMapping(BASE + "/courses")
	ResponseEntity<TeacherVocabularyCoursesResponse> courses(@PathVariable UUID studentId, Principal principal) {
		UUID teacherId = teacherId(principal);
		UserSummary student = students.studentOfTeacher(teacherId, studentId);
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(TeacherVocabularyCoursesResponse.from(
						student.nativeLanguage(),
						vocabulary.coursesForTeacher(teacherId, studentId, student.nativeLanguage())));
	}

	@PostMapping(BASE)
	ResponseEntity<VocabularyEntryResponse> create(
			@PathVariable UUID studentId,
			@RequestBody(required = false) TeacherCreateVocabularyRequest request,
			Principal principal) {
		UUID teacherId = teacherId(principal);
		students.studentOfTeacher(teacherId, studentId);
		requireBody(request);
		Set<ConstraintViolation<TeacherCreateVocabularyRequest>> violations = validator.validate(request);
		if (!violations.isEmpty()) {
			throw ApiException.validation(violations);
		}
		VocabularyEntry entry = vocabulary.createByTeacher(teacherId, studentId, new NewEntry(
				CanonicalUuidValidator.parse(request.courseId()).orElseThrow(),
				null,
				null,
				request.text(),
				request.translation(),
				request.context()));
		return ResponseEntity.status(HttpStatus.CREATED)
				.cacheControl(CacheControl.noStore())
				.body(VocabularyEntryResponse.from(entry));
	}

	@PatchMapping(BASE + "/{id}")
	ResponseEntity<VocabularyEntryResponse> edit(
			@PathVariable UUID studentId,
			@PathVariable UUID id,
			@RequestBody(required = false) UpdateVocabularyRequest request,
			Principal principal) {
		UUID teacherId = teacherId(principal);
		students.studentOfTeacher(teacherId, studentId);
		requireBody(request);
		VocabularyEntry entry = vocabulary.editByTeacher(
				teacherId,
				studentId,
				id,
				new EntryChange(request.text(), request.translation(), request.context()));
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(VocabularyEntryResponse.from(entry));
	}

	@DeleteMapping(BASE + "/{id}")
	ResponseEntity<Void> delete(@PathVariable UUID studentId, @PathVariable UUID id, Principal principal) {
		UUID teacherId = teacherId(principal);
		students.studentOfTeacher(teacherId, studentId);
		vocabulary.deleteByTeacher(teacherId, studentId, id);
		return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
	}

	private static UUID teacherId(Principal principal) {
		return UUID.fromString(principal.getName());
	}

	private static UUID optionalUuid(String field, String value, List<FieldErrorDetail> errors) {
		if (value == null) {
			return null;
		}
		try {
			return UUID.fromString(value);
		}
		catch (IllegalArgumentException e) {
			errors.add(new FieldErrorDetail(field, FieldErrorCodes.INVALID_TYPE));
			return null;
		}
	}

	private static void requireBody(Object request) {
		if (request == null) {
			throw ApiException.required("body");
		}
	}
}
