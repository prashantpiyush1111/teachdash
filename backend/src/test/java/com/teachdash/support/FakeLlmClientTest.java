package com.teachdash.support;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.teachdash.common.ApiException;
import com.teachdash.llm.LlmBadAnswerException;
import com.teachdash.llm.LlmRequest;
import com.teachdash.llm.LlmResponse;

/** The fake plays scripted answers and errors, records requests and applies the validator like the adapter. */
class FakeLlmClientTest {

	private final FakeLlmClient fake = new FakeLlmClient();

	@Test
	@DisplayName("[llm-fake/helper] A scripted answer is returned with its counts and the request is recorded")
	void aScriptedAnswerIsReturned() {
		fake.willAnswer("hello", 11, 3);
		LlmRequest request = request(null);

		LlmResponse response = fake.complete(request);

		assertEquals(new LlmResponse("hello", 11, 3), response);
		assertEquals(List.of(request), fake.requests());
	}

	@Test
	@DisplayName("[llm-fake/helper] A scripted error is thrown as it is")
	void aScriptedErrorIsThrown() {
		ApiException error = new ApiException(HttpStatus.GATEWAY_TIMEOUT, "LLM_TIMEOUT");
		fake.willFail(error);

		ApiException thrown = assertThrows(ApiException.class, () -> fake.complete(request(null)));

		assertSame(error, thrown);
		assertEquals(1, fake.requests().size());
	}

	@Test
	@DisplayName("[llm-fake/helper] A rejected answer is retried once and the counts of both attempts are summed")
	void aRejectionIsRetriedOnce() {
		fake.willAnswer("bad", 10, 2);
		fake.willAnswer("good", 20, 5);

		LlmResponse response = fake.complete(request("good"::equals));

		assertEquals(new LlmResponse("good", 30, 7), response);
		assertEquals(2, fake.requests().size());
	}

	@Test
	@DisplayName("[llm-fake/helper] Two rejections are LLM_BAD_ANSWER with the summed counts")
	void twoRejectionsAreABadAnswer() {
		fake.willAnswer("bad", 10, 2);
		fake.willAnswer("worse", 20, 5);
		fake.willAnswer("never used", 1, 1);

		LlmBadAnswerException thrown = assertThrows(LlmBadAnswerException.class,
				() -> fake.complete(request("good"::equals)));

		assertEquals(HttpStatus.BAD_GATEWAY, thrown.status());
		assertEquals("LLM_BAD_ANSWER", thrown.code());
		assertEquals(30, thrown.inputTokens());
		assertEquals(7, thrown.outputTokens());
		assertEquals(2, fake.requests().size());
	}

	@Test
	@DisplayName("[llm-fake/helper] A validator that throws is a rejection: retried once, then the summed counts")
	void aThrowingValidatorIsARejection() {
		java.util.function.Predicate<String> throwing = answer -> {
			if (!"good".equals(answer)) {
				throw new IllegalStateException("parse failed near " + answer);
			}
			return true;
		};
		fake.willAnswer("bad", 10, 2);
		fake.willAnswer("good", 20, 5);
		fake.willAnswer("bad", 1, 1);
		fake.willAnswer("worse", 2, 3);

		LlmResponse recovered = fake.complete(request(throwing));
		LlmBadAnswerException thrown = assertThrows(LlmBadAnswerException.class,
				() -> fake.complete(request(throwing)));

		assertEquals(new LlmResponse("good", 30, 7), recovered);
		assertEquals("LLM_BAD_ANSWER", thrown.code());
		assertEquals(3, thrown.inputTokens());
		assertEquals(4, thrown.outputTokens());
		assertEquals(null, thrown.getCause());
		assertEquals(4, fake.requests().size());
	}

	@Test
	@DisplayName("[llm-fake/helper] A blank answer is LLM_PROVIDER_ERROR without a retry")
	void aBlankAnswerIsAProviderError() {
		fake.willAnswer("  ", 10, 2);
		fake.willAnswer("good", 20, 5);

		ApiException thrown = assertThrows(ApiException.class, () -> fake.complete(request(null)));

		assertEquals(HttpStatus.BAD_GATEWAY, thrown.status());
		assertEquals("LLM_PROVIDER_ERROR", thrown.code());
		assertEquals(1, fake.requests().size());
	}

	@Test
	@DisplayName("[llm-fake/helper] A negative token count is LLM_PROVIDER_ERROR without a retry")
	void aNegativeCountIsAProviderError() {
		fake.willAnswer("good", -1, 2);
		fake.willAnswer("good", 20, -5);

		ApiException first = assertThrows(ApiException.class, () -> fake.complete(request(null)));
		ApiException second = assertThrows(ApiException.class, () -> fake.complete(request(null)));

		assertEquals("LLM_PROVIDER_ERROR", first.code());
		assertEquals("LLM_PROVIDER_ERROR", second.code());
		assertEquals(2, fake.requests().size());
	}

	@Test
	@DisplayName("[llm-fake/helper] An error on the retry replaces the rejection")
	void anErrorOnTheRetryPropagates() {
		fake.willAnswer("bad", 10, 2);
		fake.willFail(new ApiException(HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR"));

		ApiException thrown = assertThrows(ApiException.class, () -> fake.complete(request("good"::equals)));

		assertEquals("LLM_PROVIDER_ERROR", thrown.code());
		assertEquals(2, fake.requests().size());
	}

	@Test
	@DisplayName("[llm-fake/helper] An empty script fails loudly and reset clears script and requests")
	void anEmptyScriptFailsAndResetClears() {
		assertThrows(IllegalStateException.class, () -> fake.complete(request(null)));
		fake.willAnswer("left over", 1, 1);

		fake.reset();

		assertEquals(0, fake.requests().size());
		assertThrows(IllegalStateException.class, () -> fake.complete(request(null)));
	}

	private static LlmRequest request(java.util.function.Predicate<String> validator) {
		return new LlmRequest("system", "user", List.of(), 100, "test", null, validator);
	}
}
