package com.teachdash.groups.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.groups.api.dto.GroupCourseResponse;
import com.teachdash.groups.domain.GroupCourseService;

@RestController
class GroupCourseController {

	private final GroupCourseService groupCourses;

	GroupCourseController(GroupCourseService groupCourses) {
		this.groupCourses = groupCourses;
	}

	@PutMapping("/api/teacher/groups/{groupId}/courses/{courseId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void assignCourse(@PathVariable UUID groupId, @PathVariable UUID courseId, Principal principal) {
		groupCourses.assign(UUID.fromString(principal.getName()), groupId, courseId);
	}

	@DeleteMapping("/api/teacher/groups/{groupId}/courses/{courseId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void removeCourse(@PathVariable UUID groupId, @PathVariable UUID courseId, Principal principal) {
		groupCourses.remove(UUID.fromString(principal.getName()), groupId, courseId);
	}

	@GetMapping("/api/teacher/groups/{groupId}/courses")
	List<GroupCourseResponse> listCourses(@PathVariable UUID groupId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return groupCourses.list(teacherId, groupId).stream().map(GroupCourseResponse::from).toList();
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
