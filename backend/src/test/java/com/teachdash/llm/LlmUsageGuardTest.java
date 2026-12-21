package com.teachdash.llm;

import static com.teachdash.llm.support.LlmTestData.FEATURE;
import static com.teachdash.llm.support.LlmTestData.count;
import static com.teachdash.llm.support.LlmTestData.properties;
import static com.teachdash.llm.support.LlmTestData.request;
import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;
import org.springframework.http.HttpStatus;

import com.teachdash.llm.support.LlmTestData.Attempt;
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
	@DisplayName("[llm/helper] A blank max-tokens field binds to max_tokens")
	void blankMaxTokensFieldMeansMaxTokens() {
		// given
		MapConfigurationPropertySource source = new MapConfigurationPropertySource();
		source.put("teachdash.llm.max-tokens-field", "  ");

		// when
		LlmProperties bound = new Binder(source).bind("teachdash.llm", Bindable.of(LlmProperties.class)).get();
		LlmProperties empty = new LlmProperties("", "", "", java.time.Duration.ofSeconds(5),
				java.time.Duration.ofSeconds(60), "");

		// then
		assertEquals("max_tokens", bound.maxTokensField());
		assertEquals("max_tokens", empty.maxTokensField());
	}
}
