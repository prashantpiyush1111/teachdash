package com.teachdash.vocabulary.api.dto;

import com.teachdash.common.validation.CanonicalUuid;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** `lessonId` and `itemId` are not part of it, so they are ignored. */
public record TeacherCreateVocabularyRequest(
		@NotBlank @CanonicalUuid String courseId,
		@NotBlank @Size(max = 200) String text,
		@NotBlank @Size(max = 500) String translation,
		@Size(max = 1000) String context) {

	@Override
	public String toString() {
		return "TeacherCreateVocabularyRequest[courseId=" + courseId + "]";
	}
}
