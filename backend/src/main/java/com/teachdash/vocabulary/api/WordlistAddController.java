package com.teachdash.vocabulary.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.vocabulary.api.dto.WordlistAddResponse;

// STUB: pass 1 returns 501; pass 2 adds the service call
@RestController
class WordlistAddController {

	@PostMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/vocabulary")
	ResponseEntity<WordlistAddResponse> add() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
