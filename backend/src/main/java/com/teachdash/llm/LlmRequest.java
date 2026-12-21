package com.teachdash.llm;

import java.util.List;
import java.util.UUID;
import java.util.function.Predicate;

/** The validator is optional (null accepts every answer); false is a rejection. */
public record LlmRequest(
		String systemText,
		String userText,
		List<LlmImage> images,
		int maxOutputTokens,
		String feature,
		UUID userId,
		Predicate<String> validator) {
}
