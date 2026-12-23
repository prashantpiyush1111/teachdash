package com.teachdash.schedule.api.dto;

import com.teachdash.common.validation.HttpUrl;
import com.teachdash.items.domain.AnswerText;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A blank URL or comment is no value; any other is kept as sent. */
public record CreateClassRequest(
		@NotNull String studentId,
		@NotBlank @ClassStart String startsAt,
		@NotNull @Min(5) @Max(480) Integer durationMinutes,
		@HttpUrl @Size(max = 2000) String meetingUrl,
		@HttpUrl @Size(max = 2000) String whiteboardUrl,
		@Size(max = 2000) String comment) {

	public CreateClassRequest {
		meetingUrl = nullIfBlank(meetingUrl);
		whiteboardUrl = nullIfBlank(whiteboardUrl);
		comment = nullIfBlank(comment);
	}

	private static String nullIfBlank(String text) {
		return text == null || AnswerText.isBlank(text) ? null : text;
	}
}
