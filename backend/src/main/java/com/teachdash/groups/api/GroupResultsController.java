package com.teachdash.groups.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// STUB (#456): pass 2 rewrites this class
@RestController
class GroupResultsController {

	@GetMapping("/api/teacher/groups/{groupId}/lessons/{lessonId}/results")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void results() {
		// STUB
	}

	@GetMapping("/api/teacher/groups/{groupId}/lessons/{lessonId}/members")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void members() {
		// STUB
	}
}
