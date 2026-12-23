package com.teachdash.llm.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.teachdash.accounts.domain.User;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.llm.persistence.LlmUsageRepository;

/** Limit checks, usage records and the usage of today. STUB: not implemented. */
@Service
public class LlmUsageService {

	public record UsageToday(
			LocalDate day,
			long usedTokens,
			Long limitTokens) {
	}

	public LlmUsageService(
			LlmUsageRepository usage,
			UserRepository users,
			LlmLimits limits,
			LlmLimitProperties properties,
			Clock clock) {
	}

	public User check(UUID userId) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	public void record(UUID userId, String feature, String model, int inputTokens, int outputTokens) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	public UsageToday today(UUID userId) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
