package com.teachdash.schedule.domain;

import java.time.Instant;
import java.util.UUID;

/** A class as its student sees it: no comment, no original start. */
public record StudentScheduledClass(
		UUID id,
		String teacherName,
		Instant startsAt,
		int durationMinutes,
		String meetingUrl,
		String whiteboardUrl,
		StudentClassStatus status,
		boolean rescheduled) {
}
