package com.teachdash.vocabulary.api.dto;

/** Validated by the service after the entry is found, so an unknown id is 404 before a bad body is 400. */
public record UpdateVocabularyRequest(
		String text,
		String translation,
		String context) {

	@Override
	public String toString() {
		return "UpdateVocabularyRequest[]";
	}
}
