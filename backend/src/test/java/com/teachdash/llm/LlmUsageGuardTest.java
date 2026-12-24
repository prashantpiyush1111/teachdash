package com.teachdash.llm;

import static com.teachdash.llm.support.LlmTestData.FEATURE;
import static com.teachdash.llm.support.LlmTestData.count;
import static com.teachdash.llm.support.LlmTestData.properties;
import static com.teachdash.llm.support.LlmTestData.request;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;
import org.springframework.http.HttpStatus;

import com.teachdash.llm.support.LlmTestData.Attempt;
import com.teachdash.llm.support.LlmLogCapture;
import com.teachdash.llm.support.StubLlmServer;
import com.teachdash.llm.support.StubLlmServer.Reply;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;

/** Helper tests for the usage count guard and the blank max-tokens field; not spec scenarios. */
class LlmUsageGuardTest {

	private static Reply withUsage(String usage) {
		return Reply.json(200, """
				{"choices":[{"message":{"role":"assistant","content":"Hello"}}],"usage":%s}""".formatted(usage));
	}

	@Test
	@DisplayName("[llm/helper] Negative or overflowing usage counts are 502 LLM_PROVIDER_ERROR and count no tokens")
	void invalidUsageCountsAreProviderError() {
		try (StubLlmServer stub = new StubLlmServer()) {
			// given
			stub.reply(
					withUsage("{\"prompt_tokens\":-5,\"completion_tokens\":3}"),
					withUsage("{\"prompt_tokens\":3,\"completion_tokens\":-1}"),
					withUsage("{\"prompt_tokens\":3000000000,\"completion_tokens\":3}"),
					withUsage("{\"prompt_tokens\":4294967297,\"completion_tokens\":3}"));
			SimpleMeterRegistry registry = new SimpleMeterRegistry();
			HttpLlmClient client = new HttpLlmClient(properties(stub.baseUrl() + "/v1"), registry);

			// when
			Attempt negativePrompt = Attempt.of(client, request());
			Attempt negativeCompletion = Attempt.of(client, request());
			Attempt overflowingPrompt = Attempt.of(client, request());
			Attempt wrappingPrompt = Attempt.of(client, request());

			// then
			negativePrompt.expectError(HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR");
			negativeCompletion.expectError(HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR");
			overflowingPrompt.expectError(HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR");
			wrappingPrompt.expectError(HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR");
			assertEquals(0, count(registry, "llm.tokens", "feature", FEATURE, "kind", "input"));
			assertEquals(0, count(registry, "llm.tokens", "feature", FEATURE, "kind", "output"));
		}
	}

	@Test
	@DisplayName("[llm/helper] A validator that throws is a rejection: retried once, then LLM_BAD_ANSWER, no message logged")
	void aThrowingValidatorIsARejection() {
		try (StubLlmServer stub = new StubLlmServer(); LlmLogCapture logs = new LlmLogCapture()) {
			// given
			stub.reply(
					Reply.completion("bad", 10, 2),
					Reply.completion("good", 20, 5),
					Reply.completion("bad", 1, 1),
					Reply.completion("worse", 2, 3));
			HttpLlmClient client = new HttpLlmClient(properties(stub.baseUrl() + "/v1"), new SimpleMeterRegistry());
			java.util.function.Predicate<String> throwing = answer -> {
				if (!"good".equals(answer)) {
					throw new IllegalStateException("leaky parse message " + answer);
				}
				return true;
			};

			// when
			Attempt recovered = Attempt.of(client, request(throwing));
			Attempt rejected = Attempt.of(client, request(throwing));

			// then
			assertEquals(new com.teachdash.llm.LlmResponse("good", 30, 7), recovered.response());
			rejected.expectError(HttpStatus.BAD_GATEWAY, "LLM_BAD_ANSWER");
			LlmBadAnswerException bad = (LlmBadAnswerException) rejected.error();
			assertEquals(3, bad.inputTokens());
			assertEquals(4, bad.outputTokens());
			assertEquals(4, stub.requests().size());
			assertTrue(logs.allMessages().stream().anyMatch(line -> line.contains("LLM_BAD_ANSWER")
					|| line.contains("bad_answer")));
			for (String line : logs.allMessages()) {
				assertFalse(line.contains("leaky parse message"), line);
			}
		}
	}

	@Test
	@DisplayName("[llm/helper] A blank max-tokens field binds to max_tokens")
	void blankMaxTokensFieldMeansMaxTokens() {
		// given
		MapConfigurationPropertySource source = new MapConfigurationPropertySource();
		source.put("teachdash.llm.max-tokens-field", "  ");

		// when
		LlmProperties bound = new Binder(source).bind("teachdash.llm", Bindable.of(LlmProperties.class)).get();
		LlmProperties empty = new LlmProperties("", "", "", java.time.Duration.ofSeconds(5),
				java.time.Duration.ofSeconds(60), "", "", "");

		// then
		assertEquals("max_tokens", bound.maxTokensField());
		assertEquals("max_tokens", empty.maxTokensField());
	}

	@Test
	@DisplayName("[llm/helper] A request with a null system text or a null user text is rejected on construction")
	void nullTextsAreRejected() {
		// given
		java.util.function.Predicate<String> any = answer -> true;

		// when
		NullPointerException nullSystem = assertThrows(NullPointerException.class,
				() -> new LlmRequest(null, "user", java.util.List.of(), 100, FEATURE, null, any));
		NullPointerException nullUser = assertThrows(NullPointerException.class,
				() -> new LlmRequest("system", null, java.util.List.of(), 100, FEATURE, null, any));

		// then
		assertEquals("systemText", nullSystem.getMessage());
		assertEquals("userText", nullUser.getMessage());
	}

	@Test
	@DisplayName("[llm/helper] An image with null bytes or a null media type is rejected on construction")
	void nullImageFieldsAreRejected() {
		// given
		byte[] bytes = { 1, 2, 3 };

		// when
		NullPointerException nullBytes = assertThrows(NullPointerException.class,
				() -> new LlmImage(null, "image/png"));
		NullPointerException nullMediaType = assertThrows(NullPointerException.class,
				() -> new LlmImage(bytes, null));

		// then
		assertEquals("bytes", nullBytes.getMessage());
		assertEquals("mediaType", nullMediaType.getMessage());
	}

	@Test
	@DisplayName("[llm/helper] A request whose images list holds a null element is rejected on construction")
	void nullImageElementIsRejected() {
		// given
		java.util.List<LlmImage> images = java.util.Arrays.asList(new LlmImage(new byte[] { 1 }, "image/png"), null);

		// when / then
		assertThrows(NullPointerException.class,
				() -> new LlmRequest("system", "user", images, 100, FEATURE, null, null));
	}

	@Test
	@DisplayName("[llm/helper] A request with a null images list has no images")
	void nullImagesListIsEmpty() {
		// given / when
		LlmRequest request = new LlmRequest("system", "user", null, 100, FEATURE, null, null);

		// then
		assertTrue(request.images().isEmpty());
	}
}
