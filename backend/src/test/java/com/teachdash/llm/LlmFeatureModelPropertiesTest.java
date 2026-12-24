package com.teachdash.llm;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.env.StandardEnvironment;

/** llm R7-S5: the feature models through the application's configuration file and its environment variables. */
class LlmFeatureModelPropertiesTest {

	/** The real environment variables are removed, so a developer's own values do not change a result. */
	private final ApplicationContextRunner runner = new ApplicationContextRunner()
			.withInitializer(context -> context.getEnvironment()
					.getPropertySources()
					.remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME))
			.withInitializer(new ConfigDataApplicationContextInitializer())
			.withUserConfiguration(LlmConfig.class);

	@Test
	@DisplayName("[llm/R7-S5] The environment variables set the feature models")
	void theEnvironmentVariablesSetTheFeatureModels() {
		// given the application's configuration with the two variables set, and unset
		// when it is started
		List<String> set = resolvedModels("LLM_MODEL=text-model", "LLM_MODEL_TRANSLATION=fast-model",
				"LLM_MODEL_IMPORT=vision-model");
		List<String> unset = resolvedModels("LLM_MODEL=text-model");

		// then the models of translation and import
		assertAll(
				() -> assertEquals(List.of("fast-model", "vision-model"), set),
				() -> assertEquals(List.of("text-model", "text-model"), unset));
	}

	private List<String> resolvedModels(String... variables) {
		AtomicReference<List<String>> models = new AtomicReference<>();
		runner.withPropertyValues(variables).run(context -> {
			LlmProperties properties = context.getBean(LlmProperties.class);
			models.set(List.of(properties.modelFor("translation"), properties.modelFor("import")));
		});
		return models.get();
	}
}
