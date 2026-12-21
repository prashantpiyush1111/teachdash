package com.teachdash.support;

import java.util.ArrayList;
import java.util.List;

import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpStatus;

import com.teachdash.common.ApiException;
import com.teachdash.llm.LlmBadAnswerException;
import com.teachdash.llm.LlmClient;
import com.teachdash.llm.LlmRequest;
import com.teachdash.llm.LlmResponse;

/**
 * Test support: opt in with @Import; then it is the LlmClient of the context. Each attempt takes the next scripted
 * outcome; the validator (one that throws is a rejection), the one retry, the summed token counts and the provider error for a blank answer or
 * negative counts (no retry) work as in HttpLlmClient.
 */
@TestComponent
@Primary
public class FakeLlmClient implements LlmClient {

	private final List<Outcome> script = new ArrayList<>();
	private final List<LlmRequest> requests = new ArrayList<>();

	public synchronized void willAnswer(String answer, int inputTokens, int outputTokens) {
		script.add(new Outcome(new LlmResponse(answer, inputTokens, outputTokens), null));
	}

	public synchronized void willFail(ApiException error) {
		script.add(new Outcome(null, error));
	}

	public synchronized List<LlmRequest> requests() {
		return List.copyOf(requests);
	}

	public synchronized void reset() {
		script.clear();
		requests.clear();
	}

	@Override
	public LlmResponse complete(LlmRequest request) {
		LlmResponse first = attempt(request);
		if (accepted(request, first)) {
			return first;
		}
		LlmResponse second = attempt(request);
		int input = first.inputTokens() + second.inputTokens();
		int output = first.outputTokens() + second.outputTokens();
		if (accepted(request, second)) {
			return new LlmResponse(second.answer(), input, output);
		}
		throw new LlmBadAnswerException(input, output);
	}

	private synchronized LlmResponse attempt(LlmRequest request) {
		requests.add(request);
		if (script.isEmpty()) {
			throw new IllegalStateException("FakeLlmClient has no scripted outcome left");
		}
		Outcome outcome = script.remove(0);
		if (outcome.error() != null) {
			throw outcome.error();
		}
		LlmResponse response = outcome.response();
		if (response.answer() == null
				|| response.answer().isBlank()
				|| response.inputTokens() < 0
				|| response.outputTokens() < 0) {
			throw new ApiException(HttpStatus.BAD_GATEWAY, "LLM_PROVIDER_ERROR");
		}
		return response;
	}

	private static boolean accepted(LlmRequest request, LlmResponse response) {
		if (request.validator() == null) {
			return true;
		}
		try {
			return request.validator().test(response.answer());
		}
		catch (RuntimeException e) {
			return false;
		}
	}

	private record Outcome(
			LlmResponse response,
			ApiException error) {
	}
}
