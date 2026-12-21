package com.teachdash.imports.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ImportDetailResponse(
		UUID id,
		String status,
		int pageCount,
		List<ImportPageResponse> pages,
		Instant createdAt,
		Instant expiresAt) {
}
