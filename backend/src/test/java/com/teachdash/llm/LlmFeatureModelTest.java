package com.teachdash.llm;

import static com.teachdash.llm.support.LlmTestData.properties;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;

import com.teachdash.llm.support.LlmLogCapture;
import com.teachdash.llm.support.LlmTestData.Attempt;
import com.teachdash.llm.support.StubLlmServer;
import com.teachdash.llm.support.StubLlmServer.Recorded;
import com.teachdash.llm.support.StubLlmServer.Reply;

import ch.qos.logback.classic.Level;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import tools.jackson.databind.JsonNode;

/** llm R3-S5 to S7 and R7-S1, S3: which model each feature calls, against a provider stand-in. */
class LlmFeatureModelTest {

	private static final String UNAVAILABLE = "503 LLM_UNAVAILABLE";

	@Test
	@DisplayName("[llm/R3-S5] With LLM_MODEL blank and one feature model set, only that feature works")
	void onlyTheFeatureWithItsOwnModelWorks() {
		try (StubLlmServer importStub = new StubLlmServer(); StubLlmServer translationStub = new StubLlmServer()) {
			// given
			importStub.reply(Reply.completion("Hello", 1, 1));
			translationStub.reply(Reply.completion("Hello", 1, 1));
			HttpLlmClient importOnly = adapter(
					properties(url(importStub), "", "test-key", "max_tokens", "", "vision-model"));
			HttpLlmClient translationOnly = adapter(
					properties(url(translationStub), "", "test-key", "max_tokens", "fast-model", ""));

			// when
			List<String> importOutcomes = outcomes(importOnly, "translation", "import", null);
			List<String> translationOutcomes = outcomes(translationOnly, "translation", "import", null);

			// then
			assertAll(
					() -> assertEquals(List.of(UNAVAILABLE, "Hello", UNAVAILABLE), importOutcomes),
					() -> assertEquals(List.of("vision-model"), models(importStub)),
					() -> assertEquals(List.of("Hello", UNAVAILABLE, UNAVAILABLE), translationOutcomes),
					() -> assertEquals(List.of("fast-model"), models(translationStub)));
		}
	}

	@Test
	@DisplayName("[llm/R3-S6] With LLM_MODEL blank and both feature models set, both features work without a WARN")
	void bothFeatureModelsNeedNoDefaultModel() {
		try (StubLlmServer stub = new StubLlmServer(); LlmLogCapture logs = new LlmLogCapture()) {
			// given
			stub.reply(Reply.completion("Hello", 1, 1));
			LlmProperties properties = properties(url(stub), "", "test-key", "max_tokens", "fast-model",
					"vision-model");

			// when
			new LlmConfig(properties).checkConfigured();
			List<String> outcomes = outcomes(adapter(properties), "translation", "import");

			// then
			assertAll(
					() -> assertEquals(List.of("Hello", "Hello"), outcomes),
					() -> assertEquals(List.of("fast-model", "vision-model"), models(stub)),
					() -> assertEquals(List.of(), logs.messages(Level.WARN, "LlmConfig")));
		}
	}

	@Test
	@DisplayName("[llm/R3-S7] A blank base URL or key leaves no feature configured, even with both feature models set")
	void aBlankBaseUrlOrKeyLeavesNoFeatureConfigured() {
		try (StubLlmServer stub = new StubLlmServer(); LlmLogCapture logs = new LlmLogCapture()) {
			// given
			stub.reply(Reply.completion("Hello", 1, 1));
			List<LlmProperties> configurations = List.of(
					properties(url(stub), "", "", "max_tokens", "fast-model", "vision-model"),
					properties("", "", "test-key", "max_tokens", "fast-model", "vision-model"));

			// when
			List<List<String>> warns = new ArrayList<>();
			List<List<String>> outcomes = new ArrayList<>();
			for (LlmProperties properties : configurations) {
				int before = logs.messages(Level.WARN, "LlmConfig").size();
				new LlmConfig(properties).checkConfigured();
				List<String> all = logs.messages(Level.WARN, "LlmConfig");
				warns.add(all.subList(before, all.size()));
				outcomes.add(outcomes(adapter(properties), "translation", "import"));
			}

			// then
			for (int i = 0; i < configurations.size(); i++) {
				assertEquals(List.of(UNAVAILABLE, UNAVAILABLE), outcomes.get(i));
				assertEquals(1, warns.get(i).size());
				String warn = warns.get(i).get(0);
				assertTrue(warn.contains("translation"), warn);
				assertTrue(warn.contains("import"), warn);
			}
			assertEquals(List.of(), stub.requests());
		}
	}

	@Test
	@DisplayName("[llm/R7-S1] The request body carries the model of the call's feature")
	void theRequestCarriesTheModelOfItsFeature() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(Reply.completion("Hello", 1, 1));
			HttpLlmClient client = adapter(properties(url(stub), "test-model", "test-key", "max_completion_tokens",
					"fast-model", "vision-model"));

			// when
			List<String> outcomes = outcomes(client, "translation", "import", "grading", null);

			// then
			assertEquals(List.of("Hello", "Hello", "Hello", "Hello"), outcomes);
			assertEquals(List.of("fast-model", "vision-model", "test-model", "test-model"), models(stub));
			for (Recorded request : stub.requests()) {
				JsonNode body = request.json();
				assertEquals(300, body.path("max_completion_tokens").asInt(), request.body());
				assertTrue(body.path("max_tokens").isMissingNode(), request.body());
			}
		}
	}

	@Test
	@DisplayName("[llm/R7-S3] An unset, empty or blank feature model falls back to LLM_MODEL")
	void anUnsetEmptyOrBlankFeatureModelFallsBack() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given the two feature models of each adapter; null is unset
			stub.reply(Reply.completion("Hello", 1, 1));
			List<String[]> featureModels = Arrays.asList(
					new String[] { null, "vision-model" },
					new String[] { "", "vision-model" },
					new String[] { "  ", "vision-model" },
					new String[] { "fast-model", null },
					new String[] { "fast-model", "" },
					new String[] { "fast-model", "  " },
					new String[] { " fast-model ", null });
			List<HttpLlmClient> clients = featureModels.stream()
					.map(models -> adapter(bound(url(stub), models[0], models[1])))
					.toList();

			// when
			List<List<String>> outcomes = clients.stream()
					.map(client -> outcomes(client, "translation", "import"))
					.toList();

			// then
			for (List<String> outcome : outcomes) {
				assertEquals(List.of("Hello", "Hello"), outcome);
			}
			assertEquals(List.of(
					"test-model", "vision-model",
					"test-model", "vision-model",
					"test-model", "vision-model",
					"fast-model", "test-model",
					"fast-model", "test-model",
					"fast-model", "test-model",
					" fast-model ", "test-model"), models(stub));
		}
	}

	/** Bound as the application binds them, so that an unset feature model is a missing property. */
	private static LlmProperties bound(String baseUrl, String modelTranslation, String modelImport) {
		Map<String, String> values = new LinkedHashMap<>();
		values.put("teachdash.llm.base-url", baseUrl);
		values.put("teachdash.llm.model", "test-model");
		values.put("teachdash.llm.api-key", "test-key");
		if (modelTranslation != null) {
			values.put("teachdash.llm.model-translation", modelTranslation);
		}
		if (modelImport != null) {
			values.put("teachdash.llm.model-import", modelImport);
		}
		return new Binder(new MapConfigurationPropertySource(values))
				.bind("teachdash.llm", Bindable.of(LlmProperties.class))
				.get();
	}

	private static String url(StubLlmServer stub) {
		return stub.baseUrl() + "/v1";
	}

	private static HttpLlmClient adapter(LlmProperties properties) {
		return new HttpLlmClient(properties, new SimpleMeterRegistry());
	}

	/** One call per feature (null is no feature): the answer, or the status and code of the error. */
	private static List<String> outcomes(HttpLlmClient client, String... features) {
		List<String> outcomes = new ArrayList<>();
		for (String feature : features) {
			Attempt attempt = Attempt.of(client, new LlmRequest("You grade homework.", "Grade this.", List.of(), 300,
					feature, UUID.randomUUID(), null));
			outcomes.add(attempt.error() == null
					? attempt.response().answer()
					: attempt.error().status().value() + " " + attempt.error().code());
		}
		return outcomes;
	}

	private static List<String> models(StubLlmServer stub) {
		return stub.requests().stream().map(request -> request.json().path("model").asString()).toList();
	}
}
