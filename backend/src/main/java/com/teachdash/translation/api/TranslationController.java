package com.teachdash.translation.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.common.ApiException;

// STUB: translate-selection, pass 2 rewrites this class
@RestController
class TranslationController {

	@PostMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/translate")
	ResponseEntity<Void> translateForStudent() {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED"); // STUB
	}

	@PostMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/translate")
	ResponseEntity<Void> translateForTeacher() {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED"); // STUB
	}
}
