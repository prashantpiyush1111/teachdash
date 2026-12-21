package com.teachdash.llm;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.teachdash.common.ApiException;

import io.micrometer.core.instrument.MeterRegistry;

/** STUB: pass 2 implements the OpenAI-compatible chat completions call. */
@Component
public class HttpLlmClient implements LlmClient {

	public HttpLlmClient(LlmProperties properties, MeterRegistry meters) {
	}

	@Override
	public LlmResponse complete(LlmRequest request) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
