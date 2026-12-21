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
		@DefaultValue("max_tokens") String maxTokensField) {

	public boolean configured() {
		return !baseUrl.isBlank() && !model.isBlank() && !apiKey.isBlank();
	}
}
