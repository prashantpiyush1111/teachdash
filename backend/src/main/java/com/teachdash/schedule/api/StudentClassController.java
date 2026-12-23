package com.teachdash.schedule.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB: pass 2 rewrites this class.
@RestController
class StudentClassController {

	// STUB
	@GetMapping("/api/student/classes")
	ResponseEntity<Void> list() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
