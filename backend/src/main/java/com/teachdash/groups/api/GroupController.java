package com.teachdash.groups.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB: every method returns 501; pass 2 rewrites this class.
@RestController
class GroupController {

	@PostMapping("/api/teacher/groups")
	ResponseEntity<Void> create() {
		return notImplemented(); // STUB
	}

	@GetMapping("/api/teacher/groups")
	ResponseEntity<Void> list() {
		return notImplemented(); // STUB
	}

	@GetMapping("/api/teacher/groups/{id}")
	ResponseEntity<Void> view(@PathVariable UUID id) {
		return notImplemented(); // STUB
	}

	@PatchMapping("/api/teacher/groups/{id}")
	ResponseEntity<Void> rename(@PathVariable UUID id) {
		return notImplemented(); // STUB
	}

	@DeleteMapping("/api/teacher/groups/{id}")
	ResponseEntity<Void> delete(@PathVariable UUID id) {
		return notImplemented(); // STUB
	}

	@PutMapping("/api/teacher/groups/{id}/students/{studentId}")
	ResponseEntity<Void> addStudent(@PathVariable UUID id, @PathVariable UUID studentId) {
		return notImplemented(); // STUB
	}

	@DeleteMapping("/api/teacher/groups/{id}/students/{studentId}")
	ResponseEntity<Void> removeStudent(@PathVariable UUID id, @PathVariable UUID studentId) {
		return notImplemented(); // STUB
	}

	private static ResponseEntity<Void> notImplemented() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build(); // STUB
	}
}
