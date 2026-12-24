package com.teachdash.llm;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import com.teachdash.llm.support.LlmLogCapture;

import ch.qos.logback.classic.Level;

/** llm R1-S4 (field name binding) and R3-S2 (start-up warning). */
class LlmConfigTest {

	private final ApplicationContextRunner runner = new ApplicationContextRunner()
			.withUserConfiguration(LlmConfig.class);

	@Test
	@DisplayName("[llm/R1-S4] A field name other than the two supported ones stops start-up")
	void unsupportedFieldNameStopsStartUp() {
		// given

		// when
		Throwable maxTokens = startupFailure("max_tokens");
		Throwable maxCompletionTokens = startupFailure("max_completion_tokens");
		Throwable limit = startupFailure("limit");

		// then
		assertNull(maxTokens);
		assertNull(maxCompletionTokens);
		assertNotNull(limit);
	}

	@Test
	@DisplayName("[llm/R3-S2] Start-up logs one WARN when not configured and none when configured")
	void startUpWarnsOnlyWhenNotConfigured() {
		try (LlmLogCapture logs = new LlmLogCapture()) {
			// given
			String url = "https://llm.example.com/v1";
			LlmConfig nothingSet = new LlmConfig(properties("", "", ""));
			LlmConfig importOnly = new LlmConfig(properties(url, "", "key-secret-3", "", "vision-model"));
			LlmConfig configured = new LlmConfig(properties(url, "test-model", "key-secret-3"));

			// when
			nothingSet.checkConfigured();
			List<String> afterFirst = logs.messages(Level.WARN, "LlmConfig");
			importOnly.checkConfigured();
			List<String> afterSecond = logs.messages(Level.WARN, "LlmConfig");
			configured.checkConfigured();
			List<String> afterThird = logs.messages(Level.WARN, "LlmConfig");

			// then
			assertEquals(1, afterFirst.size());
			assertEquals(2, afterSecond.size());
			assertEquals(afterSecond, afterThird);
			String first = afterFirst.get(0);
			String second = afterSecond.get(1);
			assertAll(
					() -> assertTrue(first.contains("translation"), first),
					() -> assertTrue(first.contains("import"), first),
					() -> assertTrue(second.contains("translation"), second),
					() -> assertFalse(second.contains("import"), second));
			for (String warn : afterThird) {
				assertFalse(warn.contains("http"), warn);
				assertFalse(warn.contains("key-secret-3"), warn);
			}
		}
	}

	private Throwable startupFailure(String field) {
		AtomicReference<Throwable> failure = new AtomicReference<>();
		runner.withPropertyValues("teachdash.llm.max-tokens-field=" + field)
				.run(context -> failure.set(context.getStartupFailure()));
		return failure.get();
	}

	private static LlmProperties properties(String baseUrl, String model, String apiKey) {
		return properties(baseUrl, model, apiKey, "", "");
	}

	private static LlmProperties properties(String baseUrl, String model, String apiKey, String modelTranslation,
			String modelImport) {
		return new LlmProperties(baseUrl, model, apiKey, java.time.Duration.ofSeconds(5),
				java.time.Duration.ofSeconds(60), "max_tokens", modelTranslation, modelImport);
	}
}
