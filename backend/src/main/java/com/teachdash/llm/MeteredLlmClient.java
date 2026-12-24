package com.teachdash.llm;

import org.springframework.stereotype.Component;

import com.teachdash.llm.domain.LlmUsageService;

/**
 * The only way for feature code to call the model: checks the daily token limits of {@link LlmRequest#userId()},
 * then records every call that got a provider answer. It must not be called inside a transaction, because a call
 * can take a minute and must not hold a database connection.
 *
 * <p>It does not check whether the user is active: metering is not access control. A signed-in request of a
 * deactivated user is refused before it gets here, so a background caller (a queued job) checks the user itself
 * before it calls.
 */
@Component
public class MeteredLlmClient {

	private final LlmClient client;
	private final LlmProperties properties;
	private final LlmUsageService usage;

	public MeteredLlmClient(LlmClient client, LlmProperties properties, LlmUsageService usage) {
		this.client = client;
		this.properties = properties;
		this.usage = usage;
	}

	public LlmResponse complete(LlmRequest request) {
		usage.check(request.userId());
		try {
			LlmResponse response = client.complete(request);
			record(request, response.inputTokens(), response.outputTokens());
			return response;
		}
		catch (LlmAnsweredException e) {
			record(request, e.inputTokens(), e.outputTokens());
			throw e;
		}
	}

	private void record(LlmRequest request, int inputTokens, int outputTokens) {
		String feature = request.feature() == null ? "unknown" : request.feature();
		usage.record(request.userId(), feature, properties.modelFor(request.feature()), inputTokens, outputTokens);
	}
}
