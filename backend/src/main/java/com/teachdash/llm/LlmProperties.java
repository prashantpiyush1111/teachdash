package com.teachdash.llm;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The provider's base URL, models and key. A feature is configured when the base URL, the key and its model
 * ({@link #modelFor}) are not blank. maxTokensField is max_tokens or max_completion_tokens.
 */
@ConfigurationProperties("teachdash.llm")
public record LlmProperties(
		@DefaultValue("") String baseUrl,
		@DefaultValue("") String model,
		@DefaultValue("") String apiKey,
		@DefaultValue("5s") Duration connectTimeout,
		@DefaultValue("60s") Duration readTimeout,
		@DefaultValue("max_tokens") String maxTokensField,
		@DefaultValue("") String modelTranslation,
		@DefaultValue("") String modelImport) {

	public LlmProperties {
		if (maxTokensField == null || maxTokensField.isBlank()) {
			maxTokensField = "max_tokens";
		}
		maxTokensField = maxTokensField.strip();
		if (!maxTokensField.equals("max_tokens") && !maxTokensField.equals("max_completion_tokens")) {
			throw new IllegalArgumentException(
					"teachdash.llm.max-tokens-field must be max_tokens or max_completion_tokens");
		}
	}

	/** The feature's own model if not blank, else model; values are not trimmed, they are part of cache keys. */
	public String modelFor(String feature) {
		String own = "";
		if (LlmFeatures.TRANSLATION.equals(feature)) {
			own = modelTranslation;
		}
		else if (LlmFeatures.IMPORT.equals(feature)) {
			own = modelImport;
		}
		return own.isBlank() ? model : own;
	}

	public boolean configured(String feature) {
		return !baseUrl.isBlank() && !modelFor(feature).isBlank() && !apiKey.isBlank();
	}
}
