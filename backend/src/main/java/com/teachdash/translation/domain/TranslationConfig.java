package com.teachdash.translation.domain;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import com.teachdash.languages.domain.Language;
import com.teachdash.languages.domain.LanguageCatalog;

/** Stops the start on a bad setting, so that it does not surface at the first request. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(TranslationProperties.class)
public class TranslationConfig {

	TranslationConfig(TranslationProperties properties, LanguageCatalog catalog) {
		require(properties.dailyLimit() >= 0, "teachdash.translation.daily-limit must not be negative");
		require(properties.cacheTtl().isPositive(), "teachdash.translation.cache-ttl must be positive");
		require(properties.maxOutputTokens() >= 1, "teachdash.translation.max-output-tokens must be at least 1");
		require(properties.maxConcurrentCalls() >= 1,
				"teachdash.translation.max-concurrent-calls must be at least 1");
		for (Language language : catalog.all()) {
			TranslationProperties.Language configured = properties.languages().get(language.code());
			require(configured != null && configured.name() != null && !configured.name().isBlank(),
					"teachdash.translation.languages." + language.code() + ".name must be set");
		}
	}

	private static void require(boolean valid, String message) {
		if (!valid) {
			throw new IllegalStateException(message);
		}
	}
}
