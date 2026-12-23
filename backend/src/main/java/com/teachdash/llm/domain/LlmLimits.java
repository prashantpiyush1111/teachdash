package com.teachdash.llm.domain;

import java.util.OptionalLong;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import com.teachdash.accounts.domain.User;
import com.teachdash.common.ApiException;

/** The daily token limit of a user, empty for none. STUB: not implemented. */
@Component
public class LlmLimits {

	public LlmLimits(LlmLimitProperties properties) {
	}

	public OptionalLong dailyTokens(User user) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
