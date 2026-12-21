package com.teachdash.imports.domain;

import java.util.UUID;

public record ImportPage(
		UUID importId,
		int n,
		int width,
		int height,
		String storageKey,
		long sizeBytes) {
}
