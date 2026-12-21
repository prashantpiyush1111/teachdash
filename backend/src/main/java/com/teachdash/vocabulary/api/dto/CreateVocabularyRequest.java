package com.teachdash.vocabulary.api.dto;

import com.teachdash.common.validation.CanonicalUuid;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateVocabularyRequest(
		@NotBlank @CanonicalUuid String courseId,
		@NotBlank @Size(max = 200) String text,
		@NotBlank @Size(max = 500) String translation,
		@Size(max = 1000) String context,
		@CanonicalUuid String lessonId,
		@CanonicalUuid String itemId) {

	@Override
	public String toString() {
		return "CreateVocabularyRequest[courseId=" + courseId + ", lessonId=" + lessonId + ", itemId=" + itemId + "]";
	}
}
