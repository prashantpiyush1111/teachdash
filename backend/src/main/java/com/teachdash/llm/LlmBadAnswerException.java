package com.teachdash.llm;

import org.springframework.http.HttpStatus;

/** The validator rejected the answer twice; carries the token counts summed over both attempts. */
public class LlmBadAnswerException extends LlmAnsweredException {

	public LlmBadAnswerException(int inputTokens, int outputTokens) {
		super(HttpStatus.BAD_GATEWAY, "LLM_BAD_ANSWER", inputTokens, outputTokens);
	}
}
