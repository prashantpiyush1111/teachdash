package com.teachdash.translation.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.translation.api.dto.TranslationRequest;
import com.teachdash.translation.api.dto.TranslationResponse;
import com.teachdash.translation.domain.Translation;
import com.teachdash.translation.domain.TranslationService;

/** The path variables come before the body in the parameters, so a malformed id is 404 whatever the body. */
@RestController
class TranslationController {

	private final TranslationService translations;

	TranslationController(TranslationService translations) {
		this.translations = translations;
	}

	@PostMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/translate")
	ResponseEntity<TranslationResponse> translateForStudent(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			@PathVariable UUID itemId,
			@RequestBody TranslationRequest request,
			Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		return respond(translations.translateForStudent(
				studentId, courseId, lessonId, itemId, request.selection(), request.context()));
	}

	@PostMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/translate")
	ResponseEntity<TranslationResponse> translateForTeacher(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			@PathVariable UUID partId,
			@PathVariable UUID itemId,
			@RequestBody TranslationRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return respond(translations.translateForTeacher(
				teacherId, courseId, lessonId, partId, itemId, request.selection(), request.context()));
	}

	private static ResponseEntity<TranslationResponse> respond(Translation translation) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(TranslationResponse.from(translation));
	}
}
