package com.teachdash.schedule.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.teachdash.schedule.domain.ClassStatus;
import com.teachdash.schedule.domain.ScheduledClass;

/** {@code seriesId} is null until classes repeat. */
public record TeacherClassResponse(
		UUID id,
		UUID studentId,
		String studentName,
		Instant startsAt,
		int durationMinutes,
		String meetingUrl,
		String whiteboardUrl,
		String comment,
		ClassStatus status,
		boolean rescheduled,
		Instant originalStartsAt,
		UUID seriesId) {

	public static TeacherClassResponse from(ScheduledClass scheduled) {
		return new TeacherClassResponse(
				scheduled.id(),
				scheduled.studentId(),
				scheduled.studentName(),
				scheduled.startsAt(),
				scheduled.durationMinutes(),
				scheduled.meetingUrl(),
				scheduled.whiteboardUrl(),
				scheduled.comment(),
				scheduled.status(),
				scheduled.rescheduled(),
				scheduled.originalStartsAt(),
				null);
	}
}
