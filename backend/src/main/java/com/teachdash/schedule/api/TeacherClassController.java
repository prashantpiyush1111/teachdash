package com.teachdash.schedule.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB: pass 2 rewrites this class.
@RestController
class TeacherClassController {

	// STUB
	@PostMapping("/api/teacher/classes")
	ResponseEntity<Void> create() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}

	// STUB
	@GetMapping("/api/teacher/classes")
	ResponseEntity<Void> list() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
