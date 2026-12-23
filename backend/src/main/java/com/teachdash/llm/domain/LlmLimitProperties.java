package com.teachdash.llm.domain;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** The daily token limits. STUB: no defaults and no check of negative values. */
@ConfigurationProperties("teachdash.llm")
public record LlmLimitProperties(
		DailyTokens dailyTokens,
		Long globalDailyTokens) {

	public record DailyTokens(
			Long teacher,
			Long student) {
	}
}
