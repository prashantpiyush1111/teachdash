package com.teachdash.groups.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.groups.api.dto.CreateGroupRequest;
import com.teachdash.groups.api.dto.GroupDetailResponse;
import com.teachdash.groups.api.dto.GroupResponse;
import com.teachdash.groups.api.dto.RenameGroupRequest;
import com.teachdash.groups.domain.GroupService;

import jakarta.validation.Valid;

@RestController
class GroupController {

	private final GroupService groups;

	GroupController(GroupService groups) {
		this.groups = groups;
	}

	@PostMapping("/api/teacher/groups")
	@ResponseStatus(HttpStatus.CREATED)
	GroupResponse create(@Valid @RequestBody CreateGroupRequest request, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return GroupResponse.from(groups.create(teacherId, request.name()));
	}

	@GetMapping("/api/teacher/groups")
	List<GroupResponse> list(Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return groups.list(teacherId).stream().map(GroupResponse::from).toList();
	}

	@GetMapping("/api/teacher/groups/{id}")
	GroupDetailResponse view(@PathVariable UUID id, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return GroupDetailResponse.from(groups.get(teacherId, id));
	}

	@PatchMapping("/api/teacher/groups/{id}")
	GroupResponse rename(
			@PathVariable UUID id,
			@Valid @RequestBody RenameGroupRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return GroupResponse.from(groups.rename(teacherId, id, request.name()));
	}

	@DeleteMapping("/api/teacher/groups/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@PathVariable UUID id, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		groups.delete(teacherId, id);
	}

	@PutMapping("/api/teacher/groups/{id}/students/{studentId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void addStudent(@PathVariable UUID id, @PathVariable UUID studentId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		groups.addMember(teacherId, id, studentId);
	}

	@DeleteMapping("/api/teacher/groups/{id}/students/{studentId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void removeStudent(@PathVariable UUID id, @PathVariable UUID studentId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		groups.removeMember(teacherId, id, studentId);
	}
}
