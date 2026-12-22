package com.teachdash.vocabulary.api.dto;

import java.util.List;

public record WordlistAddResponse(
		List<VocabularyEntryResponse> added,
		List<Skipped> skipped) {

	public record Skipped(
			String word,
			String reason) {

		@Override
		public String toString() {
			return "Skipped[reason=" + reason + "]";
		}
	}

	@Override
	public String toString() {
		return "WordlistAddResponse[added=" + added.size() + ", skipped=" + skipped.size() + "]";
	}
}
