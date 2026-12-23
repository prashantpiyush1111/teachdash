package com.teachdash.llm.api.dto;

import java.time.LocalDate;

public record LlmUsageResponse(
		LocalDate day,
		long usedTokens,
		Long limitTokens) {
}
