package com.teachdash.imports.api.dto;

import java.util.Map;

public record ExtractResponse(
		String type,
		Map<String, Object> payload,
		String answerSource) {

	/** Without the payload, which is page content. */
	@Override
	public String toString() {
		return "ExtractResponse[type=" + type + ", answerSource=" + answerSource + "]";
	}
}
