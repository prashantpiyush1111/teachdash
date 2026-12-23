package com.teachdash.translation.domain;

import java.time.Duration;
import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The limits of translation and the English name of each language for the prompt. */
@ConfigurationProperties(prefix = "teachdash.translation")
public record TranslationProperties(
		@DefaultValue("200") Integer dailyLimit,
		@DefaultValue("30d") Duration cacheTtl,
		@DefaultValue("600") Integer maxOutputTokens,
		@DefaultValue("20") Integer maxConcurrentCalls,
		@DefaultValue Map<String, Language> languages) {

	public record Language(
			String name) {
	}
}
