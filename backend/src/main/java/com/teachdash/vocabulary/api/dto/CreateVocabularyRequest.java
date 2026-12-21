package com.teachdash.vocabulary.api.dto;

public record CreateVocabularyRequest(
		String courseId,
		String text,
		String translation,
		String context,
		String lessonId,
		String itemId) {

	@Override
	public String toString() {
		return "CreateVocabularyRequest[courseId=" + courseId + ", lessonId=" + lessonId + ", itemId=" + itemId + "]";
	}
}
