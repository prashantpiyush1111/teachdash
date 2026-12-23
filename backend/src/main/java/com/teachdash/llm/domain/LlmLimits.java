package com.teachdash.llm.domain;

import java.util.OptionalLong;

import org.springframework.stereotype.Component;

import com.teachdash.accounts.domain.User;

/** The daily token limit of a user, empty for none. */
@Component
public class LlmLimits {

	private final LlmLimitProperties properties;

	public LlmLimits(LlmLimitProperties properties) {
		this.properties = properties;
	}

	public OptionalLong dailyTokens(User user) {
		return switch (user.getRole()) {
			case ADMIN -> OptionalLong.empty();
			case TEACHER -> OptionalLong.of(properties.dailyTokens().teacher());
			case STUDENT -> OptionalLong.of(properties.dailyTokens().student());
		};
	}
}
