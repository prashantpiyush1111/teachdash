package com.teachdash.support;

import org.springframework.boot.test.context.TestComponent;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpStatus;

import com.teachdash.common.ApiException;
import com.teachdash.llm.LlmClient;
import com.teachdash.llm.LlmRequest;
import com.teachdash.llm.LlmResponse;

/** Test support: opt in with @Import; then it is the LlmClient of the context. */
@TestComponent
@Primary
public class FakeLlmClient implements LlmClient {

	@Override
	public LlmResponse complete(LlmRequest request) {
		// STUB: pass 2 plays scripted answers and errors and records the requests
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
