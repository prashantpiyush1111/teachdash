package com.teachdash.imports.api.dto;

import java.util.List;

public record ImportLimitsResponse(
		List<ImportTypeLimitResponse> types,
		long quotaBytes,
		long usedBytes,
		long maxImports,
		long usedImports,
		long retentionDays) {
}
