package com.teachdash.llm;

public record LlmResponse(
		String answer,
		int inputTokens,
		int outputTokens) {
}
