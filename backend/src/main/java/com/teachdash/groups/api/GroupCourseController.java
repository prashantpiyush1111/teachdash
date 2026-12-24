package com.teachdash.groups.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class GroupCourseController {

	// STUB
	@PutMapping("/api/teacher/groups/{groupId}/courses/{courseId}")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void assignCourse(@PathVariable UUID groupId, @PathVariable UUID courseId) {
	}

	// STUB
	@DeleteMapping("/api/teacher/groups/{groupId}/courses/{courseId}")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void removeCourse(@PathVariable UUID groupId, @PathVariable UUID courseId) {
	}

	// STUB
	@GetMapping("/api/teacher/groups/{groupId}/courses")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void listCourses(@PathVariable UUID groupId) {
	}

	// STUB
	@PutMapping("/api/teacher/groups/{groupId}/courses/{courseId}/lessons/{lessonId}/access")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void openLesson(@PathVariable UUID groupId, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
	}

	// STUB
	@DeleteMapping("/api/teacher/groups/{groupId}/courses/{courseId}/lessons/{lessonId}/access")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void closeLesson(@PathVariable UUID groupId, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
	}

	// STUB
	@GetMapping("/api/teacher/groups/{groupId}/courses/{courseId}/lessons")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void listLessons(@PathVariable UUID groupId, @PathVariable UUID courseId) {
	}
}
