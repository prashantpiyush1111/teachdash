package com.teachdash.translation.api.dto;

import com.teachdash.translation.domain.Translation;

public record TranslationResponse(
		String translation,
		String sourceLanguage,
		String targetLanguage) {

	public static TranslationResponse from(Translation translation) {
		return new TranslationResponse(
				translation.translation(), translation.sourceLanguage(), translation.targetLanguage());
	}

	/** No text: it must not reach a log. */
	@Override
	public String toString() {
		return "TranslationResponse[" + sourceLanguage + " to " + targetLanguage + "]";
	}
}
