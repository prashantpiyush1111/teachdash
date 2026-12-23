package com.teachdash.vocabulary.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StudentVocabularyPracticeController {

	// STUB vocabulary-practice: replaced by the next batch in pass 2
	@GetMapping("/api/student/vocabulary/practice")
	ResponseEntity<Void> batch() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}

	// STUB vocabulary-practice: replaced by the answer check in pass 2
	@PostMapping("/api/student/vocabulary/{id}/practice")
	ResponseEntity<Void> answer() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
