package com.teachdash.plans.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB
@RestController
class PlanController {

	// STUB
	@GetMapping("/api/plans")
	ResponseEntity<Void> plans() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
