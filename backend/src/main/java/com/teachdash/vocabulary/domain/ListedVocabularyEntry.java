package com.teachdash.vocabulary.domain;

import java.time.Instant;

/** An entry on a dictionary list with its learning state; {@code practice} is null when never practised. */
public record ListedVocabularyEntry(
		VocabularyEntry entry,
		Practice practice) {

	public record Practice(
			int streak,
			boolean learned,
			Instant lastPractisedAt) {
	}

	@Override
	public String toString() {
		return "ListedVocabularyEntry[id=" + entry.id() + "]";
	}
}
