package com.teachdash.vocabulary.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// STUB: returns 501 for every call; the vocabulary-entries code pass replaces it.
@RestController
class StudentVocabularyController {

	@PostMapping("/api/student/vocabulary")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void create() {
	}

	@GetMapping("/api/student/vocabulary")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void list() {
	}

	@PatchMapping("/api/student/vocabulary/{id}")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void edit() {
	}

	@DeleteMapping("/api/student/vocabulary/{id}")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void delete() {
	}
}
