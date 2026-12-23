package com.teachdash.vocabulary.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.vocabulary.api.dto.PracticeAnswerRequest;
import com.teachdash.vocabulary.api.dto.PracticeResultResponse;
import com.teachdash.vocabulary.domain.VocabularyPracticeService;

import jakarta.validation.Valid;

@RestController
class StudentVocabularyPracticeController {

	private final VocabularyPracticeService practice;

	StudentVocabularyPracticeController(VocabularyPracticeService practice) {
		this.practice = practice;
	}

	// STUB vocabulary-practice: replaced by the next batch in pass 2
	@GetMapping("/api/student/vocabulary/practice")
	ResponseEntity<Void> batch() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}

	/** The id is the first parameter, so a malformed one is 404 before the body is read. */
	@PostMapping("/api/student/vocabulary/{id}/practice")
	ResponseEntity<PracticeResultResponse> answer(
			@PathVariable UUID id,
			@Valid @RequestBody PracticeAnswerRequest request,
			Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(PracticeResultResponse.from(
						practice.answer(studentId, id, "CHOOSE".equals(request.mode()), request.answer())));
	}
}
