package com.teachdash.schedule.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.schedule.api.dto.CreateClassRequest;
import com.teachdash.schedule.api.dto.TeacherClassResponse;
import com.teachdash.schedule.domain.NewClass;
import com.teachdash.schedule.domain.ScheduleService;
import com.teachdash.schedule.domain.ScheduledClass;
import com.teachdash.schedule.domain.StrictInstant;
import com.teachdash.schedule.domain.TimeRange;

import jakarta.validation.Valid;

@RestController
class TeacherClassController {

	private final ScheduleService schedule;

	TeacherClassController(ScheduleService schedule) {
		this.schedule = schedule;
	}

	@PostMapping("/api/teacher/classes")
	ResponseEntity<TeacherClassResponse> create(
			@Valid @RequestBody CreateClassRequest request,
			Principal principal) {
		NewClass newClass = new NewClass(
				request.studentId(),
				StrictInstant.parseStart(request.startsAt()).orElseThrow(),
				request.durationMinutes(),
				request.meetingUrl(),
				request.whiteboardUrl(),
				request.comment());
		ScheduledClass created = schedule.create(UUID.fromString(principal.getName()), newClass);
		return ResponseEntity.status(HttpStatus.CREATED)
				.cacheControl(CacheControl.noStore())
				.body(TeacherClassResponse.from(created));
	}

	/** All values of each parameter are taken, so that a repeated one is seen. */
	@GetMapping("/api/teacher/classes")
	ResponseEntity<List<TeacherClassResponse>> list(
			@RequestParam MultiValueMap<String, String> parameters,
			Principal principal) {
		TimeRange range = TimeRange.parse(parameters.get("from"), parameters.get("to"));
		List<TeacherClassResponse> classes = schedule.listOfTeacher(UUID.fromString(principal.getName()), range)
				.stream()
				.map(TeacherClassResponse::from)
				.toList();
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(classes);
	}
}
