package com.teachdash.translation.domain;

import java.time.Duration;
import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;

// STUB: translate-selection, no defaults, no check and not enabled yet
@ConfigurationProperties(prefix = "teachdash.translation")
public record TranslationProperties(
		Integer dailyLimit,
		Duration cacheTtl,
		Integer maxOutputTokens,
		Map<String, Language> languages) {

	public record Language(
			String name) {
	}
}
