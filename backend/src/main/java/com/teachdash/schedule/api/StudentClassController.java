package com.teachdash.schedule.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.schedule.api.dto.StudentClassResponse;
import com.teachdash.schedule.domain.ScheduleService;
import com.teachdash.schedule.domain.TimeRange;

@RestController
class StudentClassController {

	private final ScheduleService schedule;

	StudentClassController(ScheduleService schedule) {
		this.schedule = schedule;
	}

	@GetMapping("/api/student/classes")
	ResponseEntity<List<StudentClassResponse>> list(
			@RequestParam MultiValueMap<String, String> parameters,
			Principal principal) {
		TimeRange range = TimeRange.parse(parameters.get("from"), parameters.get("to"));
		List<StudentClassResponse> classes = schedule.listOfStudent(UUID.fromString(principal.getName()), range)
				.stream()
				.map(StudentClassResponse::from)
				.toList();
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(classes);
	}
}
