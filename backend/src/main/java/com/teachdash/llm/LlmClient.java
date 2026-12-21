package com.teachdash.llm;

public interface LlmClient {

	LlmResponse complete(LlmRequest request);
}
