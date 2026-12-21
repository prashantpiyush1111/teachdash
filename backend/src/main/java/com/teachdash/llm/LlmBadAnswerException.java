package com.teachdash.llm;

import org.springframework.http.HttpStatus;

import com.teachdash.common.ApiException;

/** The validator rejected the answer twice; carries the token counts summed over both attempts. */
public class LlmBadAnswerException extends ApiException {

	private final int inputTokens;
	private final int outputTokens;

	public LlmBadAnswerException(int inputTokens, int outputTokens) {
		super(HttpStatus.BAD_GATEWAY, "LLM_BAD_ANSWER");
		this.inputTokens = inputTokens;
		this.outputTokens = outputTokens;
	}

	public int inputTokens() {
		return inputTokens;
	}

	public int outputTokens() {
		return outputTokens;
	}
}
