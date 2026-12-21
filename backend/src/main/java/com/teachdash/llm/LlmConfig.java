package com.teachdash.llm;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import jakarta.annotation.PostConstruct;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(LlmProperties.class)
public class LlmConfig {

	private static final Logger log = LoggerFactory.getLogger(LlmConfig.class);

	private final LlmProperties properties;

	public LlmConfig(LlmProperties properties) {
		this.properties = properties;
	}

	@PostConstruct
	public void checkConfigured() {
		if (!properties.configured()) {
			log.warn(
					"LLM is not configured: set LLM_BASE_URL, LLM_MODEL and LLM_API_KEY; LLM calls answer LLM_UNAVAILABLE");
		}
	}
}
