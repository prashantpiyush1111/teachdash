package com.teachdash.schedule.domain;

import java.time.Instant;

/** A validated class to create. The student id stays text: a malformed one is a 404, not a 400. */
public record NewClass(
		String studentId,
		Instant startsAt,
		int durationMinutes,
		String meetingUrl,
		String whiteboardUrl,
		String comment) {
}
