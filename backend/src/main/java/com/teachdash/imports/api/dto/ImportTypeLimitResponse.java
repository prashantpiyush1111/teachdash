package com.teachdash.imports.api.dto;

public record ImportTypeLimitResponse(
		String contentType,
		long maxBytes) {
}
