package com.teachdash.llm;

import org.springframework.http.HttpStatus;

import com.teachdash.common.ApiException;

/** The call failed after at least one provider answer (a 200 with valid token counts). */
public class LlmAnsweredException extends ApiException {

	private final int inputTokens;
	private final int outputTokens;

	public LlmAnsweredException(HttpStatus status, String code, int inputTokens, int outputTokens) {
		super(status, code);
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
