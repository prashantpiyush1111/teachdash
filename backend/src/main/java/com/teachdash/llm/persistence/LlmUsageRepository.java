package com.teachdash.llm.persistence;

import java.time.Instant;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Repository;

import com.teachdash.common.ApiException;

/** The llm_usage table. STUB: not implemented. */
@Repository
public class LlmUsageRepository {

	public void insert(
			UUID id,
			UUID userId,
			String feature,
			String model,
			long inputTokens,
			long outputTokens,
			Instant createdAt) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	public long sumForUser(UUID userId, Instant from, Instant to) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	public long sumAll(Instant from, Instant to) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	public int deleteCreatedBefore(Instant cutoff) {
		// STUB
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
