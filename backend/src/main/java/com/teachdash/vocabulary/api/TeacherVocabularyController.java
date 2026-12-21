package com.teachdash.vocabulary.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.vocabulary.api.dto.TeacherCreateVocabularyRequest;
import com.teachdash.vocabulary.api.dto.UpdateVocabularyRequest;

/** STUB: every endpoint answers 501; pass 2 rewrites this as the real controller. */
@RestController
class TeacherVocabularyController {

	@GetMapping("/api/teacher/students/{studentId}/vocabulary")
	ResponseEntity<Void> list() {
		return stub();
	}

	@PostMapping("/api/teacher/students/{studentId}/vocabulary")
	ResponseEntity<Void> create(@RequestBody(required = false) TeacherCreateVocabularyRequest request) {
		return stub();
	}

	@GetMapping("/api/teacher/students/{studentId}/vocabulary/courses")
	ResponseEntity<Void> courses() {
		return stub();
	}

	@PatchMapping("/api/teacher/students/{studentId}/vocabulary/{id}")
	ResponseEntity<Void> edit(@RequestBody(required = false) UpdateVocabularyRequest request) {
		return stub();
	}

	@DeleteMapping("/api/teacher/students/{studentId}/vocabulary/{id}")
	ResponseEntity<Void> delete() {
		return stub();
	}

	private static ResponseEntity<Void> stub() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
