package com.teachdash.vocabulary.api.dto;

/** STUB: pass 2 adds the validation; `lessonId` and `itemId` are not part of it, so they are ignored. */
public record TeacherCreateVocabularyRequest(
		String courseId,
		String text,
		String translation,
		String context) {

	@Override
	public String toString() {
		return "TeacherCreateVocabularyRequest[courseId=" + courseId + "]";
	}
}
