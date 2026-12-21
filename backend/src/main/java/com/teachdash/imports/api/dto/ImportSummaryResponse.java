package com.teachdash.imports.api.dto;

import java.time.Instant;
import java.util.UUID;

public record ImportSummaryResponse(
		UUID id,
		String contentType,
		long sizeBytes,
		String status,
		int pageCount,
		Instant createdAt,
		Instant expiresAt) {
}
