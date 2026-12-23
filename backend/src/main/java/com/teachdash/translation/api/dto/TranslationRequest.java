package com.teachdash.translation.api.dto;

public record TranslationRequest(
		String selection,
		String context) {

	/** No text: it must not reach a log. */
	@Override
	public String toString() {
		return "TranslationRequest[]";
	}
}
