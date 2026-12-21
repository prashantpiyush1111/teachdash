package com.teachdash.vocabulary.domain;

import java.time.Instant;
import java.util.UUID;

/** An entry as shown to its student; the course and lesson are null when deleted or not assigned now. */
public record VocabularyEntry(
		UUID id,
		String text,
		String translation,
		String context,
		String sourceLanguage,
		String translationLanguage,
		UUID courseId,
		String courseTitle,
		UUID lessonId,
		String lessonTitle,
		UUID itemId,
		String addedBy,
		Instant createdAt,
		Instant updatedAt) {

	@Override
	public String toString() {
		return "VocabularyEntry[id=" + id + "]";
	}
}
