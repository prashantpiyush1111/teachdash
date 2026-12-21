package com.teachdash.vocabulary.api.dto;

public record UpdateVocabularyRequest(
		String text,
		String translation,
		String context) {

	@Override
	public String toString() {
		return "UpdateVocabularyRequest[]";
	}
}
