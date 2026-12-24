package com.teachdash.llm;

import java.util.List;
import java.util.stream.Stream;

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
		List<String> missing = Stream.of(LlmFeatures.TRANSLATION, LlmFeatures.IMPORT)
				.filter(feature -> !properties.configured(feature))
				.toList();
		if (!missing.isEmpty()) {
			log.warn(
					"LLM is not configured for {}: set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL or the feature's own"
							+ " LLM_MODEL_TRANSLATION / LLM_MODEL_IMPORT; their calls answer LLM_UNAVAILABLE",
					String.join(", ", missing));
		}
	}
}
