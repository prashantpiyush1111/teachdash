package com.teachdash.llm;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The provider's base URL, model and key; blank values mean not configured. maxTokensField is max_tokens or max_completion_tokens. */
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

	public boolean configured() {
		return !baseUrl.isBlank() && !model.isBlank() && !apiKey.isBlank();
	}

	// STUB
	public String modelFor(String feature) {
		return model;
	}

	// STUB
	public boolean configured(String feature) {
		return configured();
	}
}
