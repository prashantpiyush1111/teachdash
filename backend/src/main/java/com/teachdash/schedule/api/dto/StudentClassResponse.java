package com.teachdash.schedule.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.teachdash.schedule.domain.StudentClassStatus;
import com.teachdash.schedule.domain.StudentScheduledClass;

public record StudentClassResponse(
		UUID id,
		String teacherName,
		Instant startsAt,
		int durationMinutes,
		String meetingUrl,
		String whiteboardUrl,
		StudentClassStatus status,
		boolean rescheduled) {

	public static StudentClassResponse from(StudentScheduledClass scheduled) {
		return new StudentClassResponse(
				scheduled.id(),
				scheduled.teacherName(),
				scheduled.startsAt(),
				scheduled.durationMinutes(),
				scheduled.meetingUrl(),
				scheduled.whiteboardUrl(),
				scheduled.status(),
				scheduled.rescheduled());
	}
}
