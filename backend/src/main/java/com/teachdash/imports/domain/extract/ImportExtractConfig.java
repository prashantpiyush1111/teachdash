package com.teachdash.imports.domain.extract;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import com.teachdash.languages.domain.Language;
import com.teachdash.languages.domain.LanguageCatalog;

/** Stops the start on a bad setting, so that it does not surface at the first request. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(ImportExtractProperties.class)
public class ImportExtractConfig {

	ImportExtractConfig(ImportExtractProperties properties, LanguageCatalog catalog) {
		require(properties.extractMaxConcurrent() >= 1,
				"teachdash.import.extract-max-concurrent must be at least 1");
		require(properties.extractMaxOutputTokens() >= 1,
				"teachdash.import.extract-max-output-tokens must be at least 1");
		for (Language language : catalog.all()) {
			if (!language.content()) {
				continue;
			}
			ImportExtractProperties.Language configured = properties.languages().get(language.code());
			require(configured != null && configured.name() != null && !configured.name().isBlank(),
					"teachdash.import.languages." + language.code() + ".name must be set");
		}
	}

	private static void require(boolean valid, String message) {
		if (!valid) {
			throw new IllegalStateException(message);
		}
	}
}
