package com.teachdash.imports.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.common.ApiException;

@RestController
class ImportExtractionController {

	// STUB
	@PostMapping("/api/teacher/imports/{importId}/pages/{n}/extract")
	void extract() {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	// STUB
	@GetMapping("/api/teacher/imports/extractors")
	void extractors() {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
