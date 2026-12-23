package com.teachdash.translation.domain;

public record Translation(
		String translation,
		String sourceLanguage,
		String targetLanguage) {

	/** No text: it must not reach a log. */
	@Override
	public String toString() {
		return "Translation[" + sourceLanguage + " to " + targetLanguage + "]";
	}
}
