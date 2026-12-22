package com.teachdash.vocabulary.api.dto;

import java.util.List;

// STUB: pass 1; pass 2 fills it
public record WordlistAddResponse(
		List<VocabularyEntryResponse> added,
		List<Skipped> skipped) {

	public record Skipped(
			String word,
			String reason) {
	}
}
