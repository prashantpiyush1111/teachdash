package com.teachdash.llm;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Predicate;

/** The validator is optional (null accepts every answer); false, or an exception thrown by it, is a rejection. */
public record LlmRequest(
		String systemText,
		String userText,
		List<LlmImage> images,
		int maxOutputTokens,
		String feature,
		UUID userId,
		Predicate<String> validator) {

	public LlmRequest {
		Objects.requireNonNull(systemText, "systemText");
		Objects.requireNonNull(userText, "userText");
		images = images == null ? List.of() : List.copyOf(images);
	}
}
