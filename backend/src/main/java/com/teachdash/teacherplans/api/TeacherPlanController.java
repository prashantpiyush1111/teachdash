package com.teachdash.teacherplans.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB: the three endpoints answer 501
@RestController
class TeacherPlanController {

	@GetMapping("/api/admin/teachers/{id}/plan")
	ResponseEntity<Void> readAsAdmin() {
		return notImplemented();
	}

	@PutMapping("/api/admin/teachers/{id}/plan")
	ResponseEntity<Void> set() {
		return notImplemented();
	}

	@GetMapping("/api/teacher/plan")
	ResponseEntity<Void> readOwn() {
		return notImplemented();
	}

	private static ResponseEntity<Void> notImplemented() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
