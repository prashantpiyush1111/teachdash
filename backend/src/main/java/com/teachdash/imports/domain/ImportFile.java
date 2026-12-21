package com.teachdash.imports.domain;

import java.time.Instant;
import java.util.UUID;

public record ImportFile(
		UUID id,
		UUID teacherId,
		String contentType,
		long sizeBytes,
		String sha256,
		String storageKey,
		Instant createdAt) {
}
