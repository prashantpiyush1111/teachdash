package com.teachdash.plans.api.dto;

public record PlanResponse(
		String code,
		int rank,
		boolean isDefault,
		int maxStudents,
		long mediaQuotaBytes,
		long llmDailyTokens) {
}
