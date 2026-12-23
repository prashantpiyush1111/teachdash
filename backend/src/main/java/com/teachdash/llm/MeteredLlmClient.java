package com.teachdash.llm;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.teachdash.common.ApiException;
import com.teachdash.llm.domain.LlmUsageService;

/** The way for feature code to call the model. STUB: not implemented. */
@Component
public class MeteredLlmClient {

	public MeteredLlmClient(LlmClient client, LlmProperties properties, LlmUsageService usage) {
	}

	public LlmResponse complete(LlmRequest request) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
