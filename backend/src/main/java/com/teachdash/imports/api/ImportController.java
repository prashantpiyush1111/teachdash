package com.teachdash.imports.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB (import-upload pass 1): every endpoint answers 501; pass 2 rewrites this controller.
@RestController
class ImportController {

	@PostMapping("/api/teacher/imports")
	ResponseEntity<Void> upload() {
		return notImplemented();
	}

	@GetMapping("/api/teacher/imports")
	ResponseEntity<Void> list() {
		return notImplemented();
	}

	@GetMapping("/api/teacher/imports/limits")
	ResponseEntity<Void> limits() {
		return notImplemented();
	}

	@GetMapping("/api/teacher/imports/{id}")
	ResponseEntity<Void> read() {
		return notImplemented();
	}

	@GetMapping("/api/teacher/imports/{id}/pages/{n}/image")
	ResponseEntity<Void> pageImage() {
		return notImplemented();
	}

	@DeleteMapping("/api/teacher/imports/{id}")
	ResponseEntity<Void> delete() {
		return notImplemented();
	}

	private static ResponseEntity<Void> notImplemented() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
