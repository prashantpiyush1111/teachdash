package com.teachdash.schedule.domain;

import java.time.Instant;
import java.util.UUID;

/** A class as its teacher sees it. */
public record ScheduledClass(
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
		Instant originalStartsAt) {
}
