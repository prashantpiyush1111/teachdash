package com.teachdash.plans.domain;

public record Plan(
		String code,
		int rank,
		boolean isDefault,
		int maxStudents,
		long mediaQuotaBytes,
		long llmDailyTokens) {
}
