package com.teachdash.vocabulary.api.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.teachdash.vocabulary.domain.ListedVocabularyEntry;
import com.teachdash.vocabulary.domain.ListedVocabularyEntry.Practice;

/** A list item: the properties of {@link VocabularyEntryResponse} and {@code practice}. */
public record VocabularyListItemResponse(
		@JsonUnwrapped VocabularyEntryResponse entry,
		Practice practice) {

	public static VocabularyListItemResponse from(ListedVocabularyEntry listed) {
		return new VocabularyListItemResponse(VocabularyEntryResponse.from(listed.entry()), listed.practice());
	}

	@Override
	public String toString() {
		return "VocabularyListItemResponse[id=" + entry.id() + "]";
	}
}
